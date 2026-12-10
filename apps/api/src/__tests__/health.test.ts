import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';

vi.mock('../db/store.js', () => {
  const store = new Map<string, unknown>();
  return {
    createJob: vi.fn((data: Record<string, unknown>) => {
      const job = { id: `test-${Date.now()}`, status: 'pending', ...data, createdAt: new Date().toISOString() };
      store.set(job.id as string, job);
      return job;
    }),
    getJob: vi.fn((id: string) => store.get(id) ?? null),
    listJobs: vi.fn(() => [...store.values()]),
    updateJobStatus: vi.fn((id: string, status: string, result?: unknown) => {
      const job = store.get(id) as Record<string, unknown> | undefined;
      if (!job) return null;
      const updated = { ...job, status, ...(result !== undefined ? { result } : {}), updatedAt: new Date().toISOString() };
      store.set(id, updated);
      return updated;
    }),
    deleteJob: vi.fn((id: string) => store.delete(id)),
    closeDb: vi.fn(),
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

describe('GET /health', () => {
  it('returns 200 with status ok', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ status: string; service: string; version: string }>();
    expect(body.status).toBe('ok');
    expect(body.service).toBe('zula-api');
    expect(body.version).toBe('0.1.0');
  });

  it('does not require auth', async () => {
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).not.toBe(401);
  });
});
