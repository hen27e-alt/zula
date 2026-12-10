import type { FastifyInstance } from 'fastify';
import type { Job, JobStatus, CreateJobRequest, JobListResponse } from '@zula/contracts';
import { createJob, getJob, listJobs, deleteJob, updateJobStatus } from '../db/store.js';
import { emitJobEvent } from './events.js';

const VALID_STATUSES = new Set<string>(['pending', 'running', 'done', 'failed']);

export async function jobsRouter(app: FastifyInstance): Promise<void> {
  app.get<{ Reply: JobListResponse }>('/', async () => listJobs());

  app.get<{ Params: { id: string }; Reply: Job | { error: string } }>('/:id', async (req, reply) => {
    const job = getJob(req.params.id);
    if (!job) return reply.code(404).send({ error: 'Job not found' });
    return job;
  });

  app.post<{ Body: CreateJobRequest; Reply: Job }>('/', async (req, reply) => {
    const job = createJob(req.body);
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
      const output = result !== undefined && result !== null
        ? (result as Record<string, unknown>)
        : undefined;
      const updated = updateJobStatus(req.params.id, status as JobStatus, output);
      if (!updated) return reply.code(404).send({ error: 'Job not found' });
      emitJobEvent(updated.id, status, updated);
      return reply.code(200).send(updated);
    }
  );

  app.delete<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const deleted = deleteJob(req.params.id);
    if (!deleted) return reply.code(404).send({ error: 'Job not found' });
    return reply.code(204).send();
  });
}
