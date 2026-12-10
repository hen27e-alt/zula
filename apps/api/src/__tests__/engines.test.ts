import { describe, it, expect, beforeAll, afterAll } from 'vitest';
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
  it('returns list of engine ids', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/engines' });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ engines: string[] }>();
    expect(body.engines).toContain('story');
    expect(body.engines).toContain('image');
    expect(body.engines).toHaveLength(7);
  });
});

describe('GET /api/v1/engines/:id/capabilities', () => {
  it('returns capabilities for story engine', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/engines/story/capabilities' });
    expect(res.statusCode).toBe(200);
    const body = res.json<{ engine: string; features: string[] }>();
    expect(body.engine).toBe('story');
    expect(body.features).toContain('generate-script');
  });

  it('returns 404 for unknown engine', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/engines/unknown/capabilities' });
    expect(res.statusCode).toBe(404);
  });
});
