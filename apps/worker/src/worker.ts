import { Worker } from 'bullmq';
import type { EngineId } from '@zula/contracts';

const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
const API_URL = process.env['ZULA_API_URL'] ?? 'http://127.0.0.1:4100';
const redis = new URL(REDIS_URL);
const connection = {
  host: redis.hostname || '127.0.0.1',
  port: Number(redis.port || 6379),
  ...(redis.username ? { username: decodeURIComponent(redis.username) } : {}),
  ...(redis.password ? { password: decodeURIComponent(redis.password) } : {}),
  ...(redis.pathname.length > 1 ? { db: Number(redis.pathname.slice(1)) } : {}),
  ...(redis.protocol === 'rediss:' ? { tls: {} } : {}),
  maxRetriesPerRequest: null,
};

export const QUEUE_NAME = 'zula-jobs';

const ENGINE_URLS: Record<EngineId, string> = {
  story:   process.env['STORY_ENGINE_URL']   ?? 'http://127.0.0.1:8000',
  image:   process.env['IMAGE_ENGINE_URL']   ?? 'http://127.0.0.1:8001',
  video:   process.env['VIDEO_ENGINE_URL']   ?? 'http://127.0.0.1:8002',
  voice:   process.env['VOICE_ENGINE_URL']   ?? 'http://127.0.0.1:8003',
  lipsync: process.env['LIPSYNC_ENGINE_URL'] ?? 'http://127.0.0.1:8004',
  editing: process.env['EDITING_ENGINE_URL'] ?? 'http://127.0.0.1:8005',
  quality: process.env['QUALITY_ENGINE_URL'] ?? 'http://127.0.0.1:8006',
};

async function notifyApi(jobId: string, status: string, result?: unknown) {
  try {
    const response = await fetch(`${API_URL}/api/v1/jobs/${jobId}/status`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        ...(process.env['ZULA_WORKER_SECRET'] ? { Authorization: `Bearer ${process.env['ZULA_WORKER_SECRET']}` } : {}),
      },
      body: JSON.stringify({ status, ...(result !== undefined ? { result } : {}) }),
      signal: AbortSignal.timeout(3000),
    });
    if (!response.ok) throw new Error(`API status update failed: HTTP ${response.status}`);
  } catch (error) {
    console.error('[worker] unable to update API job state:', error);
  }
}

async function requestEngine(url: string, path: string, init?: RequestInit, timeoutMs = 60_000): Promise<Response> {
  return fetch(`${url}${path}`, { ...init, signal: AbortSignal.timeout(timeoutMs) });
}

async function dispatchEngine(engine: EngineId, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const url = ENGINE_URLS[engine];
  if (!url) throw new Error(`No URL configured for engine: ${engine}`);

  if (engine === 'story') {
    const res = await requestEngine(url, '/v1/generations', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...input, task: typeof input['task'] === 'string' ? input['task'] : 'story' }),
    }, 5 * 60_000);
    if (!res.ok) {
      const text = await res.text().catch(() => '');
      throw new Error(`Story engine returned ${res.status}: ${text.slice(0, 200)}`);
    }
    return res.json() as Promise<Record<string, unknown>>;
  }

  const res = await requestEngine(url, '/process', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ engine, input }),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Engine ${engine} returned ${res.status}: ${text.slice(0, 200)}`);
  }
  const submitted = await res.json() as { id?: string; job_id?: string; status?: string };
  const engineJobId = submitted.id ?? submitted.job_id;
  if (!engineJobId) throw new Error(`Engine ${engine} did not return a job id`);

  // ComfyUI-backed jobs are asynchronous and can take several minutes.
  const deadline = Date.now() + 60 * 60 * 1000;
  while (Date.now() < deadline) {
    let statusRes: Response;
    try {
      statusRes = await requestEngine(url, `/jobs/${encodeURIComponent(engineJobId)}`);
    } catch {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      continue;
    }
    if ([502, 503, 504].includes(statusRes.status)) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
      continue;
    }
    if (!statusRes.ok) throw new Error(`Engine ${engine} status check failed: HTTP ${statusRes.status}`);
    const status = await statusRes.json() as { status: string; error?: string };
    if (status.status === 'failed') throw new Error(status.error ?? `Engine ${engine} job failed`);
    if (status.status === 'done') {
      const resultRes = await requestEngine(url, `/jobs/${encodeURIComponent(engineJobId)}/result`, undefined, 10 * 60_000);
      if ([502, 503, 504].includes(resultRes.status)) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        continue;
      }
      if (!resultRes.ok) throw new Error(`Engine ${engine} result download failed: HTTP ${resultRes.status}`);
      return resultRes.json() as Promise<Record<string, unknown>>;
    }
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
  throw new Error(`Engine ${engine} job timed out after 60 minutes`);
}


const WORKER_ID = process.env['ZOULA_WORKER_ID'] ?? `zoula-worker-${process.pid}`;
const WORKER_SECRET = process.env['ZULA_WORKER_SECRET'] ?? '';

async function productionApiRequest(path: string, method: string, body?: Record<string, unknown>): Promise<Response> {
  return fetch(`${API_URL}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      ...(WORKER_SECRET ? { Authorization: `Bearer ${WORKER_SECRET}` } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
    signal: AbortSignal.timeout(15_000),
  });
}

async function processProductionDispatch(data: {
  jobId: string;
  engine: EngineId;
  operation: string;
  input: Record<string, unknown>;
  correlationId: string;
}): Promise<Record<string, unknown> | null> {
  const claimResponse = await productionApiRequest(
    `/api/v1/production-jobs/${encodeURIComponent(data.jobId)}/claim`,
    'POST',
    { worker_id: WORKER_ID, lease_duration_ms: 60_000 },
  );
  if (claimResponse.status === 409) return null;
  if (!claimResponse.ok) throw new Error(`Production job claim failed: HTTP ${claimResponse.status}`);
  const claim = await claimResponse.json() as {
    attempt: { id: string; lease_epoch: number };
    lease_token: string;
  };
  const attemptId = claim.attempt.id;
  const leaseToken = claim.lease_token;
  const leaseEpoch = claim.attempt.lease_epoch;
  const basePath = `/api/v1/production-jobs/${encodeURIComponent(data.jobId)}/attempts/${encodeURIComponent(attemptId)}`;

  const startResponse = await productionApiRequest(`${basePath}/start`, 'POST', {
    lease_token: leaseToken,
    lease_epoch: leaseEpoch,
  });
  if (!startResponse.ok) throw new Error(`Production attempt start failed: HTTP ${startResponse.status}`);

  let leaseLost = false;
  const heartbeat = setInterval(() => {
    void productionApiRequest(`${basePath}/heartbeat`, 'POST', {
      lease_token: leaseToken,
      lease_epoch: leaseEpoch,
      lease_duration_ms: 60_000,
    }).then(response => {
      if (response.status === 409) leaseLost = true;
      else if (!response.ok) console.warn('[worker] transient lease heartbeat response:', response.status);
    }).catch(error => {
      console.warn('[worker] lease heartbeat request failed; next heartbeat will retry:', error);
    });
  }, 15_000);

  try {
    const result = await dispatchEngine(data.engine, data.input);
    if (leaseLost) throw new Error('WORKER_LEASE_LOST');
    const completeResponse = await productionApiRequest(`${basePath}/complete`, 'POST', {
      lease_token: leaseToken,
      lease_epoch: leaseEpoch,
      artifact_ids: [],
      result,
    });
    if (!completeResponse.ok) throw new Error(`Production completion rejected: HTTP ${completeResponse.status}`);
    return result;
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    await productionApiRequest(`${basePath}/fail`, 'POST', {
      lease_token: leaseToken,
      lease_epoch: leaseEpoch,
      failure_class: message.includes('timed out') ? 'timeout' : 'provider',
      error_code: message.includes('WORKER_LEASE_LOST') ? 'WORKER_LEASE_LOST' : 'ENGINE_DISPATCH_FAILED',
      safe_error_message: message.slice(0, 500),
      // Provider submission may have succeeded even if its response was lost.
      // Do not retry ambiguously billed work automatically.
      retryable: false,
    }).catch(() => undefined);
    throw error;
  } finally {
    clearInterval(heartbeat);
  }
}

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    if (job.name === 'production-dispatch') {
      const data = job.data as {
        jobId: string;
        engine: EngineId;
        operation: string;
        input: Record<string, unknown>;
        correlationId: string;
      };
      console.log(`[worker] production job ${data.jobId} engine=${data.engine} correlation=${data.correlationId}`);
      return processProductionDispatch(data);
    }

    const { jobId, engine, input } = job.data as { jobId: string; engine: EngineId; input: Record<string, unknown> };
    console.log(`[worker] processing job ${job.id} dbId=${jobId} engine=${engine}`);

    await notifyApi(jobId, 'running');

    try {
      const result = await dispatchEngine(engine, input);
      await notifyApi(jobId, 'done', result);
      return result;
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      await notifyApi(jobId, 'failed', { error: message });
      throw err;
    }
  },
  { connection, concurrency: 1 }
);

worker.on('completed', (job) => console.log(`[worker] job ${job.id} completed`));
worker.on('failed', (job, err) => console.error(`[worker] job ${job?.id} failed:`, err.message));

console.log(`[zula-worker] started queue=${QUEUE_NAME} redis=${redis.hostname}:${redis.port || 6379}`);

const shutdown = async () => {
  await worker.close();
  process.exit(0);
};
process.once('SIGTERM', shutdown);
process.once('SIGINT', shutdown);
