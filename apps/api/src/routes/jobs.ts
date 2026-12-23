import type { FastifyInstance } from 'fastify';
import type { Job, JobStatus, CreateJobRequest, JobListResponse } from '@zula/contracts';
import { createJob, getJob, listJobs, deleteJob, updateJobStatus, createScript } from '../db/store.js';
import { cancelQueuedJob } from '../queue.js';
import { emitJobEvent } from './events.js';
import { enqueueJob } from '../queue.js';

const VALID_STATUSES = new Set<string>(['pending', 'running', 'done', 'failed', 'cancelled']);

export async function jobsRouter(app: FastifyInstance): Promise<void> {
  app.get<{ Reply: JobListResponse }>('/', async () => listJobs());

  app.get<{ Params: { id: string }; Reply: Job | { error: string } }>('/:id', async (req, reply) => {
    const job = getJob(req.params.id);
    if (!job) return reply.code(404).send({ error: 'Job not found' });
    return job;
  });

  app.post<{ Body: CreateJobRequest; Reply: Job | { error: string } }>('/', async (req, reply) => {
    const body = req.body;
    if (!body || !body.engine || !body.input || typeof body.input !== 'object' || Array.isArray(body.input)) {
      return reply.code(400).send({ error: 'engine and object input are required' });
    }
    const job = createJob(body);
    try {
      await enqueueJob(job, body.priority ?? 'normal');
    } catch (error) {
      updateJobStatus(job.id, 'failed', undefined, 'QUEUE_UNAVAILABLE');
      req.log.error({ err: error, jobId: job.id }, 'Failed to enqueue ZULA job');
      return reply.code(503).send({ error: 'Job queue is unavailable' });
    }
    emitJobEvent(job.id, 'created', job);
    return reply.code(202).send(job);
  });

  app.patch<{ Params: { id: string }; Body: { status: string; result?: unknown } }>(
    '/:id/status',
    async (req, reply) => {
      const { status, result } = req.body;
      if (!VALID_STATUSES.has(status)) {
        return reply.code(400).send({ error: `Invalid status: ${status}` });
      }
      const output = result !== undefined && result !== null && status !== 'failed'
        ? (result as Record<string, unknown>)
        : undefined;
      const error = status === 'failed' && result && typeof result === 'object'
        ? String((result as Record<string, unknown>)['error'] ?? 'Generation failed')
        : undefined;
      const updated = updateJobStatus(req.params.id, status as JobStatus, output, error);
      if (!updated) return reply.code(404).send({ error: 'Job not found' });
      emitJobEvent(updated.id, status, updated);

      // Phase 3: auto-save story output as Script when job has _project_id metadata
      if (status === 'done' && output && updated.engine === 'story') {
        const inp = updated.input as Record<string, unknown> | undefined;
        const proj_id = typeof inp?.['_project_id'] === 'string' ? inp['_project_id'] : null;
        const content = typeof output['content'] === 'string' ? output['content']
          : typeof output['text'] === 'string' ? output['text'] : null;
        if (proj_id && content) {
          try {
            createScript({
              project_id: proj_id,
              ...(typeof inp?.['_scene_id'] === 'string' ? { scene_id: inp['_scene_id'] } : {}),
              content,
              notes: `Auto-saved from job ${updated.id} · ${String(output['provider'] ?? '')} ${String(output['model'] ?? '')}`.trim(),
            });
          } catch { /* non-fatal */ }
        }
      }

      return reply.code(200).send(updated);
    }
  );

  app.delete<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const job = getJob(req.params.id);
    if (!job) return reply.code(404).send({ error: 'Job not found' });
    if (job.status === 'running') return reply.code(409).send({ error: 'Running jobs cannot be deleted' });
    if (job.status === 'pending') {
      const removed = await cancelQueuedJob(job.id);
      if (!removed) return reply.code(409).send({ error: 'Job has already been claimed by a worker' });
      updateJobStatus(job.id, 'cancelled');
    }
    const deleted = deleteJob(req.params.id);
    if (!deleted) return reply.code(404).send({ error: 'Job not found' });
    return reply.code(204).send();
  });
}
