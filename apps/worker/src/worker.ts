import { Worker, Queue } from 'bullmq';
import type { EngineId } from '@zula/contracts';

const REDIS_URL = process.env['REDIS_URL'] ?? 'redis://127.0.0.1:6379';
const connection = { url: REDIS_URL };

export const QUEUE_NAME = 'zula-jobs';

export const jobQueue = new Queue(QUEUE_NAME, { connection });

const worker = new Worker(
  QUEUE_NAME,
  async (job) => {
    const { engine, input } = job.data as { engine: EngineId; input: Record<string, unknown> };
    console.log(`[worker] processing job ${job.id} engine=${engine}`);

    // Engine dispatch — stubs return placeholders until engines are live
    switch (engine) {
      case 'story':
        return await runStoryEngine(input);
      default:
        throw new Error(`Engine ${engine} not yet implemented`);
    }
  },
  { connection, concurrency: 2 }
);

worker.on('completed', (job) => console.log(`[worker] job ${job.id} completed`));
worker.on('failed', (job, err) => console.error(`[worker] job ${job?.id} failed:`, err.message));

console.log(`[zula-worker] started, queue=${QUEUE_NAME}`);

async function runStoryEngine(input: Record<string, unknown>): Promise<Record<string, unknown>> {
  const storyUrl = process.env['STORY_ENGINE_URL'] ?? 'http://127.0.0.1:8000';
  const res = await fetch(`${storyUrl}/generate`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(input),
  });
  if (!res.ok) throw new Error(`Story engine returned ${res.status}`);
  return res.json() as Promise<Record<string, unknown>>;
}
