import { Worker, Queue } from 'bullmq';
import type { EngineId } from '@zula/contracts';

const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
const API_URL = process.env['ZULA_API_URL'] ?? 'http://127.0.0.1:4100';
const connection = { url: REDIS_URL };

export const QUEUE_NAME = 'zula-jobs';

export const jobQueue = new Queue(QUEUE_NAME, { connection });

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
    await fetch(`${API_URL}/api/v1/jobs/${jobId}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ status, ...(result !== undefined ? { result } : {}) }),
      signal: AbortSignal.timeout(3000),
    });
  } catch {
    // best-effort — API may be down
  }
}

async function dispatchEngine(engine: EngineId, input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const url = ENGINE_URLS[engine];
  if (!url) throw new Error(`No URL configured for engine: ${engine}`);
  const res = await fetch(`${url}/process`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ engine, input }),
    signal: AbortSignal.timeout(60_000),
  });
  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`Engine ${engine} returned ${res.status}: ${text.slice(0, 200)}`);
  }
  return res.json() as Promise<Record<string, unknown>>;
}

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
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
  { connection, concurrency: 4 }
);

worker.on('completed', (job) => console.log(`[worker] job ${job.id} completed`));
worker.on('failed', (job, err) => console.error(`[worker] job ${job?.id} failed:`, err.message));

console.log(`[zula-worker] started queue=${QUEUE_NAME} redis=${REDIS_URL}`);
