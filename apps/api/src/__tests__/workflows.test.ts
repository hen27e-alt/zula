import { describe, it, expect, vi } from 'vitest';

vi.mock('../db/store.js', () => ({
  createJob: vi.fn(), getJob: vi.fn(), listJobs: vi.fn(() => ({ total: 0, items: [] })),
  deleteJob: vi.fn(), updateJobStatus: vi.fn(), closeDb: vi.fn(),
  createProject: vi.fn(), getProject: vi.fn(), listProjects: vi.fn(() => []),
  updateProject: vi.fn(), deleteProject: vi.fn(),
  createCharacter: vi.fn(), listCharacters: vi.fn(() => []), getCharacter: vi.fn(), updateCharacter: vi.fn(), deleteCharacter: vi.fn(),
  createScene: vi.fn(), listScenes: vi.fn(() => []), getScene: vi.fn(), updateScene: vi.fn(), deleteScene: vi.fn(),
  createScript: vi.fn(), listScripts: vi.fn(() => []), getScript: vi.fn(), updateScript: vi.fn(), deleteScript: vi.fn(),
  createEpisode: vi.fn(), listEpisodes: vi.fn(() => []), getEpisode: vi.fn(), updateEpisode: vi.fn(), deleteEpisode: vi.fn(),
  createShot: vi.fn(), listShots: vi.fn(() => []), getShot: vi.fn(), updateShot: vi.fn(), deleteShot: vi.fn(),
}));

vi.mock('../queue.js', () => ({
  enqueueJob: vi.fn(), cancelQueuedJob: vi.fn(() => false), closeQueue: vi.fn(),
}));

import { buildApp } from '../app.js';

describe('GET /api/v1/workflows', () => {
  it('returns workflow list', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/workflows' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { workflows: unknown[] };
    expect(body).toHaveProperty('workflows');
    expect(Array.isArray(body.workflows)).toBe(true);
  });

  it('returns at least 5 built-in workflows', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/workflows' });
    const body = JSON.parse(res.body) as { workflows: Array<{ id: string; output: string; task: string }> };
    expect(body.workflows.length).toBeGreaterThanOrEqual(5);
  });

  it('each workflow has id, title, task, engine, output', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/workflows' });
    const body = JSON.parse(res.body) as { workflows: Array<Record<string, unknown>> };
    for (const wf of body.workflows) {
      expect(wf).toHaveProperty('id');
      expect(wf).toHaveProperty('title');
      expect(wf).toHaveProperty('task');
      expect(wf).toHaveProperty('engine');
      expect(wf).toHaveProperty('output');
    }
  });
});

describe('GET /api/v1/workflows/:id', () => {
  it('returns 404 for unknown workflow', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/workflows/no-such-workflow' });
    expect(res.statusCode).toBe(404);
  });

  it('returns workflow by id', async () => {
    const app = await buildApp();
    const listRes = await app.inject({ method: 'GET', url: '/api/v1/workflows' });
    const list = JSON.parse(listRes.body) as { workflows: Array<{ id: string }> };
    if (list.workflows.length === 0) return;
    const id = list.workflows[0]!.id;
    const res = await app.inject({ method: 'GET', url: `/api/v1/workflows/${id}` });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { id: string };
    expect(body.id).toBe(id);
  });
});

describe('GET /api/v1/workflows/by-task/:task', () => {
  it('returns empty list for unknown task', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/workflows/by-task/no_such_task' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { workflows: unknown[] };
    expect(body.workflows).toHaveLength(0);
  });

  it('filters by task=text_to_image', async () => {
    const app = await buildApp();
    const res = await app.inject({ method: 'GET', url: '/api/v1/workflows/by-task/text_to_image' });
    expect(res.statusCode).toBe(200);
    const body = JSON.parse(res.body) as { workflows: Array<{ task: string }> };
    expect(body.workflows.length).toBeGreaterThan(0);
  });
});
