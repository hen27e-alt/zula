import type { FastifyInstance } from 'fastify';
import type { Job, CreateJobRequest, JobListResponse } from '@zula/contracts';
import { v4 as uuidv4 } from 'uuid';

// In-memory store (replace with DB / Redis in production)
const store = new Map<string, Job>();

export async function jobsRouter(app: FastifyInstance): Promise<void> {
  app.get<{ Reply: JobListResponse }>('/', async () => {
    const jobs = Array.from(store.values()).sort(
      (a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime()
    );
    return { jobs, total: jobs.length };
  });

  app.get<{ Params: { id: string }; Reply: Job | { error: string } }>('/:id', async (req, reply) => {
    const job = store.get(req.params.id);
    if (!job) return reply.code(404).send({ error: 'Job not found' });
    return job;
  });

  app.post<{ Body: CreateJobRequest; Reply: Job }>('/', async (req, reply) => {
    const { engine, input, priority = 'normal' } = req.body;
    const now = new Date().toISOString();
    const job: Job = {
      id: uuidv4(),
      engine,
      status: 'pending',
      input,
      created_at: now,
      updated_at: now,
    };
    store.set(job.id, job);
    return reply.code(202).send(job);
  });

  app.delete<{ Params: { id: string } }>('/:id', async (req, reply) => {
    if (!store.has(req.params.id)) return reply.code(404).send({ error: 'Job not found' });
    store.delete(req.params.id);
    return reply.code(204).send();
  });
}
