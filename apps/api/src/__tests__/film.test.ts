import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import type { FilmProject, FilmCharacter, ScreenplayScene, StoryboardFrame } from '@zula/contracts';

// Mock store before importing app — avoids node:sqlite in vite
vi.mock('../db/store.js', () => {
  let projects: FilmProject[] = [];
  let characters: FilmCharacter[] = [];
  let scenes: ScreenplayScene[] = [];
  let frames: StoryboardFrame[] = [];
  let counter = 0;
  const id = () => `test-${++counter}`;
  const now = () => new Date().toISOString();

  return {
    // ---- existing stubs (keep other routes happy) ----
    createJob: vi.fn(() => ({ id: id(), engine: 'story', status: 'pending', input: {}, created_at: now(), updated_at: now() })),
    getJob: vi.fn(() => null),
    listJobs: vi.fn(() => ({ jobs: [], total: 0 })),
    updateJobStatus: vi.fn(() => null),
    deleteJob: vi.fn(() => false),
    listMembers: vi.fn(() => []),
    getMember: vi.fn(() => null),
    createMember: vi.fn(() => null),
    deleteMember: vi.fn(() => false),
    listCampaigns: vi.fn(() => []),
    getCampaign: vi.fn(() => null),
    createCampaign: vi.fn(() => null),
    updateCampaignStatus: vi.fn(() => null),
    deleteCampaign: vi.fn(() => false),
    listTasksByCampaign: vi.fn(() => []),
    createTask: vi.fn(() => null),
    updateTaskStatus: vi.fn(() => null),
    deleteTask: vi.fn(() => false),
    listAssets: vi.fn(() => []),
    createAsset: vi.fn(() => null),
    deleteAsset: vi.fn(() => false),
    closeDb: vi.fn(),

    // ---- film projects ----
    createFilmProject: vi.fn((req) => {
      const p: FilmProject = { id: id(), status: 'concept', language: 'he', created_at: now(), updated_at: now(), ...req };
      projects.push(p); return p;
    }),
    listFilmProjects: vi.fn(() => [...projects]),
    getFilmProject: vi.fn((pid: string) => projects.find(p => p.id === pid) ?? null),
    updateFilmProject: vi.fn((pid: string, patch) => {
      const idx = projects.findIndex(p => p.id === pid);
      if (idx < 0) return null;
      projects[idx] = { ...projects[idx], ...patch, updated_at: now() };
      return projects[idx];
    }),
    deleteFilmProject: vi.fn((pid: string) => { const before = projects.length; projects = projects.filter(p => p.id !== pid); return projects.length < before; }),

    // ---- characters ----
    createCharacter: vi.fn((req) => {
      const c: FilmCharacter = { id: id(), reference_images: [], created_at: now(), updated_at: now(), ...req };
      characters.push(c); return c;
    }),
    listCharacters: vi.fn((pid: string) => characters.filter(c => c.project_id === pid)),
    getCharacter: vi.fn((cid: string) => characters.find(c => c.id === cid) ?? null),
    updateCharacter: vi.fn(() => null),
    deleteCharacter: vi.fn(() => false),

    // ---- scenes ----
    createScene: vi.fn((req) => {
      const s: ScreenplayScene = { id: id(), interior_exterior: 'INT', time_of_day: 'morning', dialogue: [], characters_present: [], created_at: now(), updated_at: now(), ...req };
      scenes.push(s); return s;
    }),
    listScenes: vi.fn((pid: string) => scenes.filter(s => s.project_id === pid)),
    getScene: vi.fn((sid: string) => scenes.find(s => s.id === sid) ?? null),
    updateScene: vi.fn(() => null),
    deleteScene: vi.fn(() => false),

    // ---- storyboard frames ----
    createStoryboardFrame: vi.fn((req) => {
      const f: StoryboardFrame = { id: id(), shot_type: 'action', camera_angle: 'medium', camera_movement: 'static', created_at: now(), ...req };
      frames.push(f); return f;
    }),
    listStoryboardFrames: vi.fn((pid: string, sid?: string) =>
      frames.filter(f => f.project_id === pid && (!sid || f.scene_id === sid))),
    getStoryboardFrame: vi.fn((fid: string) => frames.find(f => f.id === fid) ?? null),
    updateStoryboardFrame: vi.fn(() => null),
    deleteStoryboardFrame: vi.fn(() => false),
  };
});

import { buildApp } from '../app.js';

process.env['ZULA_API_SECRET'] = 'test-secret';

describe('Film Production API', () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  const auth = { authorization: 'Bearer test-secret' };

  beforeEach(async () => { app = await buildApp(); });
  afterEach(async () => { await app.close(); });

  it('POST /film/projects creates a project', async () => {
    const res = await app.inject({ method: 'POST', url: '/api/v1/film/projects', headers: auth,
      payload: { title: 'הלילה האחרון', genre: 'thriller', logline: 'בלש מבוגר חוקר רצח' } });
    expect(res.statusCode).toBe(201);
    const p = JSON.parse(res.body);
    expect(p.title).toBe('הלילה האחרון');
    expect(p.status).toBe('concept');
  });

  it('GET /film/projects lists projects', async () => {
    await app.inject({ method: 'POST', url: '/api/v1/film/projects', headers: auth,
      payload: { title: 'פ', genre: 'drama', logline: 'ל' } });
    const res = await app.inject({ method: 'GET', url: '/api/v1/film/projects', headers: auth });
    expect(res.statusCode).toBe(200);
    const data = JSON.parse(res.body);
    expect(Array.isArray(data.projects)).toBe(true);
  });

  it('POST /film/projects/:id/characters creates character', async () => {
    const proj = await app.inject({ method: 'POST', url: '/api/v1/film/projects', headers: auth,
      payload: { title: 'פ', genre: 'drama', logline: 'ל' } });
    const { id: pid } = JSON.parse(proj.body);
    const res = await app.inject({ method: 'POST', url: `/api/v1/film/projects/${pid}/characters`, headers: auth,
      payload: { name: 'דוד', role: 'protagonist', description: 'בלש ותיק', appearance: 'גבר בן 55', personality: 'ישר' } });
    expect(res.statusCode).toBe(201);
    expect(JSON.parse(res.body).name).toBe('דוד');
  });

  it('POST /film/projects/:id/scenes creates scene', async () => {
    const proj = await app.inject({ method: 'POST', url: '/api/v1/film/projects', headers: auth,
      payload: { title: 'פ', genre: 'drama', logline: 'ל' } });
    const { id: pid } = JSON.parse(proj.body);
    const res = await app.inject({ method: 'POST', url: `/api/v1/film/projects/${pid}/scenes`, headers: auth,
      payload: { act_number: 1, scene_number: 1, location: 'תחנת משטרה', action: 'דוד מעיין בתיק' } });
    expect(res.statusCode).toBe(201);
    expect(JSON.parse(res.body).scene_number).toBe(1);
  });

  it('POST /film/projects/:id/storyboard creates frame', async () => {
    const proj = await app.inject({ method: 'POST', url: '/api/v1/film/projects', headers: auth,
      payload: { title: 'פ', genre: 'drama', logline: 'ל' } });
    const { id: pid } = JSON.parse(proj.body);
    const scene = await app.inject({ method: 'POST', url: `/api/v1/film/projects/${pid}/scenes`, headers: auth,
      payload: { act_number: 1, scene_number: 1, location: 'רחוב', action: 'מרדף' } });
    const { id: sid } = JSON.parse(scene.body);
    const res = await app.inject({ method: 'POST', url: `/api/v1/film/projects/${pid}/storyboard`, headers: auth,
      payload: { scene_id: sid, shot_number: 1, description: 'שוט פתיחה', action: 'מצלמה מתקרבת' } });
    expect(res.statusCode).toBe(201);
    expect(JSON.parse(res.body).shot_number).toBe(1);
  });

  it('GET /film/projects/:id/summary returns full data', async () => {
    const proj = await app.inject({ method: 'POST', url: '/api/v1/film/projects', headers: auth,
      payload: { title: 'פ', genre: 'drama', logline: 'ל' } });
    const { id: pid } = JSON.parse(proj.body);
    const res = await app.inject({ method: 'GET', url: `/api/v1/film/projects/${pid}/summary`, headers: auth });
    expect(res.statusCode).toBe(200);
    const data = JSON.parse(res.body);
    expect(data).toHaveProperty('project');
    expect(data).toHaveProperty('characters');
    expect(data).toHaveProperty('scenes');
    expect(data).toHaveProperty('storyboard');
  });

  it('GET /agents/status returns agent list', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/agents/status', headers: auth });
    expect(res.statusCode).toBe(200);
    expect(JSON.parse(res.body).agents).toHaveLength(4);
  });
});
