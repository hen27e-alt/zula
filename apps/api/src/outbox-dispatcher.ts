import { enqueueProductionDispatch } from './queue.js';
import {
  listPendingProductionOutbox,
  markProductionOutboxDispatched,
  markProductionOutboxFailed,
  recoverExpiredProductionJobLeases,
} from './db/store.js';

let timer: NodeJS.Timeout | undefined;
let draining = false;

export async function drainProductionOutbox(): Promise<void> {
  if (draining) return;
  draining = true;
  try {
    recoverExpiredProductionJobLeases(3);
    const events = listPendingProductionOutbox(50);
    for (const event of events) {
      const id = event['id'] as string;
      try {
        const payload = JSON.parse(event['payload_json'] as string) as {
          jobId: string;
          engine: 'story' | 'image' | 'video' | 'voice' | 'lipsync' | 'editing' | 'quality';
          operation: string;
          input: Record<string, unknown>;
          correlationId: string;
        };
        await enqueueProductionDispatch(payload, id);
        markProductionOutboxDispatched(id);
      } catch (error) {
        const attempts = Number(event['dispatch_attempts'] ?? 0) + 1;
        const delayMs = Math.min(60_000, 1000 * (2 ** Math.min(attempts, 6)));
        const retryAt = new Date(Date.now() + delayMs).toISOString();
        const message = error instanceof Error ? error.message : String(error);
        markProductionOutboxFailed(id, message, retryAt);
      }
    }
  } finally {
    draining = false;
  }
}

export function startProductionOutboxDispatcher(): void {
  if (timer) return;
  void drainProductionOutbox().catch((error) => console.error('[zoula-outbox] initial drain failed:', error));
  timer = setInterval(() => {
    void drainProductionOutbox().catch((error) => console.error('[zoula-outbox] drain failed:', error));
  }, 2000);
}

export function stopProductionOutboxDispatcher(): void {
  if (timer) clearInterval(timer);
  timer = undefined;
}
