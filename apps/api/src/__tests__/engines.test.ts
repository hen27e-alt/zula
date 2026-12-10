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

describe('GET /api/v1/engines', () => {
  it('returns list of 7 engine ids', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/engines' });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ engines: string[] }>();
    expect(body.engines).toContain('story');
    expect(body.engines).toHaveLength(7);
  });
});

describe('GET /api/v1/engines/:id/capabilities', () => {
  it('returns capabilities for story engine', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/engines/story/capabilities' });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ engine: string; features: string[] }>();
    expect(body.engine).toBe('story');
    expect(body.features).toContain('creative.story');
    expect(body.features).toContain('creative.scene');
  });

  it('returns 404 for unknown engine', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/engines/unknown/capabilities' });
    expect(res.statusCode).toBe(404);
  });
});

describe('GET /api/v1/engines/status', () => {
  it('returns status for all engines', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/engines/status' });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ engines: Array<{ id: string; online: boolean }> }>();
    expect(body.engines).toHaveLength(7);
    expect(body.engines.every((e) => typeof e.online === 'boolean')).toBe(true);
  });
});
