import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  store: new Map<string, any>(),
  enqueueJob: vi.fn(async (..._args: unknown[]) => {}),
  cancelQueuedJob: vi.fn(async (..._args: unknown[]) => true),
  closeQueue: vi.fn(async () => {}),
}));

vi.mock('../db/store.js', () => ({
  createJob: (request: { engine: string; input: Record<string, unknown> }) => {
    const now = new Date().toISOString();
    const job = {
      id: `zula-test-${mocks.store.size + 1}`,
      engine: request.engine,
      status: 'pending',
      input: request.input,
      created_at: now,
      updated_at: now,
    };
    mocks.store.set(job.id, job);
    return job;
  },
  getJob: (id: string) => mocks.store.get(id) ?? null,
  closeDb: vi.fn(),
  updateJobStatus: (id: string, status: string, output?: Record<string, unknown>, error?: string) => {
    const job = mocks.store.get(id);
    if (!job) return null;
    const updated = { ...job, status, ...(output ? { output } : {}), ...(error ? { error } : {}), updated_at: new Date().toISOString() };
    mocks.store.set(id, updated);
    return updated;
  },
}));

vi.mock('../queue.js', () => ({
  enqueueJob: (...args: unknown[]) => mocks.enqueueJob(...args),
  cancelQueuedJob: (...args: unknown[]) => mocks.cancelQueuedJob(...args),
  closeQueue: () => mocks.closeQueue(),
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

describe('NEXUS engine adapter contract', () => {
  it('accepts a creative story job and returns a queued reference', async () => {
    const response = await app.inject({
      method: 'POST',
      url: '/jobs',
      headers: { 'x-nexus-api-version': '1.0' },
      payload: {
        jobType: 'creative.story',
        nexusJobId: 'nexus-job-01',
        payload: { brief: 'סיפור על עיר שנעלמה', language: 'Hebrew' },
      },
    });
    expect(response.statusCode).toBe(202);
    const body = response.json<{ engineJobId: string; status: string; nexusJobId: string }>();
    expect(body.status).toBe('queued');
    expect(body.nexusJobId).toBe('nexus-job-01');
    expect(mocks.enqueueJob).toHaveBeenCalledTimes(1);

    const status = await app.inject({ method: 'GET', url: `/jobs/${body.engineJobId}`, headers: { 'x-nexus-api-version': '1.0' } });
    expect(status.statusCode).toBe(200);
    expect(status.json().status).toBe('queued');
  });

  it('rejects unsupported job types and malformed briefs', async () => {
    const unsupported = await app.inject({
      method: 'POST', url: '/jobs',
      headers: { 'x-nexus-api-version': '1.0' },
      payload: { jobType: 'image.render', nexusJobId: 'nexus-2', payload: { brief: 'valid brief' } },
    });
    expect(unsupported.statusCode).toBe(400);

    const invalid = await app.inject({
      method: 'POST', url: '/jobs',
      headers: { 'x-nexus-api-version': '1.0' },
      payload: { jobType: 'creative.story', nexusJobId: 'nexus-3', payload: { brief: 'x' } },
    });
    expect(invalid.statusCode).toBe(400);
  });

  it('cancels a queued job and exposes its terminal state', async () => {
    const created = await app.inject({
      method: 'POST', url: '/jobs',
      headers: { 'x-nexus-api-version': '1.0' },
      payload: { jobType: 'creative.scene', nexusJobId: 'nexus-4', payload: { brief: 'סצנה בתחנת רכבת' } },
    });
    const id = created.json<{ engineJobId: string }>().engineJobId;
    const cancelled = await app.inject({ method: 'DELETE', url: `/jobs/${id}`, headers: { 'x-nexus-api-version': '1.0' } });
    expect(cancelled.statusCode).toBe(200);
    const status = await app.inject({ method: 'GET', url: `/jobs/${id}`, headers: { 'x-nexus-api-version': '1.0' } });
    expect(status.json().status).toBe('cancelled');
  });
});
