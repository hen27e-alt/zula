import { describe, it, expect, beforeAll, afterAll } from 'vitest';
import { buildApp } from '../app.js';
import type { FastifyInstance } from 'fastify';
import type { Job } from '@zula/contracts';

let app: FastifyInstance;

beforeAll(async () => {
  app = await buildApp();
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe('Jobs CRUD', () => {
  it('GET /api/v1/jobs returns empty list initially', async () => {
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
      method: 'POST',
      url: '/api/v1/jobs',
      payload: { engine: 'voice', input: { text: 'שלום עולם' } },
    });
    const job = createRes.json<Job>();

    const delRes = await app.inject({ method: 'DELETE', url: `/api/v1/jobs/${job.id}` });
    expect(delRes.statusCode).toBe(204);

    const getRes = await app.inject({ method: 'GET', url: `/api/v1/jobs/${job.id}` });
    expect(getRes.statusCode).toBe(404);
  });
});
