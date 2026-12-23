import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import type { Job } from '@zula/contracts';

// Mock store before importing app
vi.mock('../db/store.js', () => {
  const store = new Map<string, Job>();
  return {
    createJob: (req: { engine: Job['engine']; input: Record<string, unknown> }): Job => {
      const now = new Date().toISOString();
      const job: Job = {
        id: `test-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        engine: req.engine,
        status: 'pending',
        input: req.input,
        created_at: now,
        updated_at: now,
      };
      store.set(job.id, job);
      return job;
    },
    getJob: (id: string) => store.get(id) ?? null,
    listJobs: () => ({ jobs: Array.from(store.values()), total: store.size }),
    deleteJob: (id: string) => store.delete(id),
    updateJobStatus: (id: string, status: Job['status']) => {
      const job = store.get(id);
      if (!job) return null;
      const updated = { ...job, status, updated_at: new Date().toISOString() };
      store.set(id, updated);
      return updated;
    },
    closeDb: () => {},
  };
});

vi.mock('../queue.js', () => ({
  enqueueJob: vi.fn(async () => {}),
  cancelQueuedJob: vi.fn(async () => true),
  closeQueue: vi.fn(async () => {}),
}));

import { buildApp } from '../app.js';
import type { FastifyInstance } from 'fastify';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe('Jobs CRUD', () => {
  it('GET /api/v1/jobs returns list', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/jobs' });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ jobs: Job[]; total: number }>();
    expect(Array.isArray(body.jobs)).toBe(true);
    expect(typeof body.total).toBe('number');
  });

  it('POST /api/v1/jobs creates a job', async () => {
    const res = await app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      payload: { engine: 'story', input: { brief: 'סיפור על מלך' } },
    });
    expect(res.statusCode).toBe(202);
    const job = res.json<Job>();
    expect(job.id).toBeTruthy();
    expect(job.engine).toBe('story');
    expect(job.status).toBe('pending');
  });

  it('rejects unknown engines and malformed input before enqueueing', async () => {
    const unknownEngine = await app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      payload: { engine: 'unknown', input: { prompt: 'test' } },
    });
    expect(unknownEngine.statusCode).toBe(400);

    const arrayInput = await app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      payload: { engine: 'story', input: ['not', 'an', 'object'] },
    });
    expect(arrayInput.statusCode).toBe(400);
  });

  it('rejects invalid job status updates at the API boundary', async () => {
    const response = await app.inject({
      method: 'PATCH',
      url: '/api/v1/jobs/nonexistent/status',
      payload: { status: 'completed' },
    });
    expect(response.statusCode).toBe(400);
  });

  it('GET /api/v1/jobs/:id returns the created job', async () => {
    const createRes = await app.inject({
      method: 'POST',
      url: '/api/v1/jobs',
      payload: { engine: 'image', input: { prompt: 'sunset' } },
    });
    const job = createRes.json<Job>();

    const getRes = await app.inject({ method: 'GET', url: `/api/v1/jobs/${job.id}` });
    expect(getRes.statusCode).toBe(200);
    expect(getRes.json<Job>().id).toBe(job.id);
  });

  it('GET /api/v1/jobs/:id returns 404 for unknown id', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/jobs/nonexistent-id' });
    expect(res.statusCode).toBe(404);
  });

  it('DELETE /api/v1/jobs/:id deletes a job', async () => {
    const createRes = await app.inject({
      method: 'POST', url: '/api/v1/jobs',
      payload: { engine: 'voice', input: { text: 'שלום עולם' } },
    });
    const job = createRes.json<Job>();
    const delRes = await app.inject({ method: 'DELETE', url: `/api/v1/jobs/${job.id}` });
    expect(delRes.statusCode).toBe(204);
    const getRes = await app.inject({ method: 'GET', url: `/api/v1/jobs/${job.id}` });
    expect(getRes.statusCode).toBe(404);
  });
});
