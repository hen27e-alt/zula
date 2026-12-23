import { Queue } from 'bullmq';
import type { EngineId } from '@zula/contracts';
import type { Job as ZulaJob } from '@zula/contracts';

const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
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
export const jobQueue = new Queue(QUEUE_NAME, { connection });

const PRIORITY: Record<NonNullable<ZulaJob['engine']>, number> = {
  story: 3, image: 3, video: 3, voice: 3, lipsync: 3, editing: 3, quality: 3,
};

export async function enqueueJob(job: ZulaJob, priority: 'low' | 'normal' | 'high' = 'normal'): Promise<void> {
  await jobQueue.add('dispatch', {
    jobId: job.id,
    engine: job.engine as EngineId,
    input: job.input,
  }, {
    jobId: job.id,
    priority: priority === 'high' ? 1 : priority === 'low' ? 5 : PRIORITY[job.engine],
    attempts: 1,
    removeOnComplete: 1000,
    removeOnFail: 5000,
  });
}

export async function cancelQueuedJob(jobId: string): Promise<boolean> {
  const queued = await jobQueue.getJob(jobId);
  if (!queued) return false;
  const state = await queued.getState();
  if (!['waiting', 'delayed', 'paused'].includes(state)) return false;
  await queued.remove();
  return true;
}

export async function closeQueue(): Promise<void> {
  await jobQueue.close();
}


export async function enqueueProductionDispatch(payload: {
  jobId: string;
  engine: EngineId;
  operation: string;
  input: Record<string, unknown>;
  correlationId: string;
}, dispatchKey: string): Promise<void> {
  await jobQueue.add('production-dispatch', payload, {
    jobId: `production-${dispatchKey}`,
    attempts: 3,
    backoff: { type: 'exponential', delay: 2000 },
    removeOnComplete: 1000,
    removeOnFail: 5000,
  });
}
