import { describe, it, expect, beforeAll, vi } from 'vitest';
import type {
  Project, Character, Scene, Script, Episode,
  CreateProjectRequest, CreateCharacterRequest, CreateSceneRequest, CreateScriptRequest, CreateEpisodeRequest,
} from '@zula/contracts';

// Full in-memory mock — no importOriginal, so node:sqlite is never loaded
vi.mock('../db/store.js', () => {
  const projects = new Map<string, Project>();
  const characters = new Map<string, Character>();
  const scenes = new Map<string, Scene>();
  const scripts = new Map<string, Script>();
  const episodes = new Map<string, Episode>();
  const scriptVersions = new Map<string, number>();

  const uuid = () => Math.random().toString(36).slice(2) + Date.now().toString(36);
  const now = () => new Date().toISOString();

  return {
    createJob: vi.fn(), getJob: vi.fn(), listJobs: vi.fn(() => ({ total: 0, items: [] })),
    deleteJob: vi.fn(), updateJobStatus: vi.fn(), closeDb: vi.fn(),
    createProject: (req: CreateProjectRequest): Project => {
      const p: Project = { id: uuid(), status: 'development', language: req.language ?? 'he', created_at: now(), updated_at: now(), ...req };
      projects.set(p.id, p); return p;
    },
    listProjects: () => [...projects.values()],
    getProject: (id: string) => projects.get(id) ?? null,
    updateProject: (id: string, fields: Partial<Project>) => {
      const p = projects.get(id); if (!p) return null;
      const u = { ...p, ...fields, updated_at: now() }; projects.set(id, u); return u;
    },
    deleteProject: (id: string) => {
      const e = projects.has(id); projects.delete(id);
      [...characters.values()].filter(c => c.project_id === id).forEach(c => characters.delete(c.id));
      return e;
    },
    createCharacter: (req: CreateCharacterRequest): Character => {
      const c: Character = { id: uuid(), reference_images: [], created_at: now(), updated_at: now(), ...req };
      characters.set(c.id, c); return c;
    },
    listCharacters: (project_id: string) => [...characters.values()].filter(c => c.project_id === project_id),
    getCharacter: (id: string) => characters.get(id) ?? null,
    updateCharacter: (id: string, fields: Partial<Character>) => {
      const c = characters.get(id); if (!c) return null;
      const u = { ...c, ...fields, updated_at: now() }; characters.set(id, u); return u;
    },
    deleteCharacter: (id: string) => { const e = characters.has(id); characters.delete(id); return e; },
    createScene: (req: CreateSceneRequest): Scene => {
      const s: Scene = { id: uuid(), status: 'outline', character_ids: [], created_at: now(), updated_at: now(), ...req };
      scenes.set(s.id, s); return s;
    },
    listScenes: (project_id: string, episode_id?: string) =>
      [...scenes.values()].filter(s => s.project_id === project_id && (!episode_id || s.episode_id === episode_id)),
    getScene: (id: string) => scenes.get(id) ?? null,
    updateScene: (id: string, fields: Partial<Scene>) => {
      const s = scenes.get(id); if (!s) return null;
      const u = { ...s, ...fields, updated_at: now() }; scenes.set(id, u); return u;
    },
    createScript: (req: CreateScriptRequest): Script => {
      const key = `${req.project_id}:${req.scene_id ?? ''}`;
      const v = (scriptVersions.get(key) ?? 0) + 1; scriptVersions.set(key, v);
      const s: Script = { id: uuid(), version: v, status: 'draft', created_at: now(), updated_at: now(), ...req };
      scripts.set(s.id, s); return s;
    },
    listScripts: (project_id: string, scene_id?: string) =>
      [...scripts.values()].filter(s => s.project_id === project_id && (!scene_id || s.scene_id === scene_id)),
    getScript: (id: string) => scripts.get(id) ?? null,
    approveScript: (id: string) => {
      const s = scripts.get(id); if (!s) return null;
      const u = { ...s, status: 'approved' as const, updated_at: now() }; scripts.set(id, u); return u;
    },
    createEpisode: (req: CreateEpisodeRequest): Episode => {
      const e: Episode = { id: uuid(), status: 'outline', created_at: now(), updated_at: now(), ...req };
      episodes.set(e.id, e); return e;
    },
    listEpisodes: (project_id: string) => [...episodes.values()].filter(e => e.project_id === project_id),
    getEpisode: (id: string) => episodes.get(id) ?? null,
  };
});

import { buildApp } from '../app.js';

process.env['ZULA_API_KEY'] = 'test-key';
let app: Awaited<ReturnType<typeof buildApp>>;
beforeAll(async () => { app = await buildApp(); });

const auth = { Authorization: 'Bearer test-key' };

describe('Projects API', () => {
  let project_id: string;
  let character_id: string;
  let scene_id: string;
  let script_id: string;
  let episode_id: string;

  it('creates a project', async () => {
    const res = await app.inject({
      method: 'POST', url: '/api/v1/projects', headers: auth,
      payload: { title: 'הסדרה הראשונה', type: 'series', language: 'he', genre: 'drama' },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json() as Record<string, unknown>;
    expect(body['title']).toBe('הסדרה הראשונה');
    expect(body['status']).toBe('development');
    project_id = body['id'] as string;
  });

  it('lists projects', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/projects', headers: auth });
    expect(res.statusCode).toBe(200);
    expect((res.json() as unknown[]).length).toBeGreaterThan(0);
  });

  it('gets a project by id', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/v1/projects/${project_id}`, headers: auth });
    expect(res.statusCode).toBe(200);
    expect((res.json() as Record<string, unknown>)['id']).toBe(project_id);
  });

  it('returns 404 for unknown project', async () => {
    const res = await app.inject({ method: 'GET', url: '/api/v1/projects/no-such-id', headers: auth });
    expect(res.statusCode).toBe(404);
  });

  it('updates a project logline', async () => {
    const res = await app.inject({
      method: 'PATCH', url: `/api/v1/projects/${project_id}`, headers: auth,
      payload: { logline: 'סיפור מרגש על משפחה ישראלית' },
    });
    expect(res.statusCode).toBe(200);
    expect((res.json() as Record<string, unknown>)['logline']).toBe('סיפור מרגש על משפחה ישראלית');
  });

  it('creates an episode', async () => {
    const res = await app.inject({
      method: 'POST', url: `/api/v1/projects/${project_id}/episodes`, headers: auth,
      payload: { title: 'פרק ראשון', episode_number: 1, season_number: 1 },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json() as Record<string, unknown>;
    expect(body['episode_number']).toBe(1);
    episode_id = body['id'] as string;
  });

  it('lists episodes', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/v1/projects/${project_id}/episodes`, headers: auth });
    expect(res.statusCode).toBe(200);
    expect((res.json() as unknown[]).length).toBe(1);
  });

  it('creates a character', async () => {
    const res = await app.inject({
      method: 'POST', url: `/api/v1/projects/${project_id}/characters`, headers: auth,
      payload: { name: 'אריה', role: 'protagonist', age: 45, description: 'איש עקשן עם לב זהב', appearance: 'גבוה, שיער שחור' },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json() as Record<string, unknown>;
    expect(body['name']).toBe('אריה');
    expect(body['reference_images']).toEqual([]);
    character_id = body['id'] as string;
  });

  it('lists characters', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/v1/projects/${project_id}/characters`, headers: auth });
    expect(res.statusCode).toBe(200);
    expect((res.json() as unknown[]).length).toBe(1);
  });

  it('updates character voice', async () => {
    const res = await app.inject({
      method: 'PATCH', url: `/api/v1/characters/${character_id}`, headers: auth,
      payload: { voice_description: 'קול עמוק ורגוע' },
    });
    expect(res.statusCode).toBe(200);
    expect((res.json() as Record<string, unknown>)['voice_description']).toBe('קול עמוק ורגוע');
  });

  it('creates a scene', async () => {
    const res = await app.inject({
      method: 'POST', url: `/api/v1/projects/${project_id}/scenes`, headers: auth,
      payload: { scene_number: 1, episode_id, title: 'סצנת פתיחה', location: 'מטבח', time_of_day: 'day', character_ids: [character_id] },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json() as Record<string, unknown>;
    expect(body['scene_number']).toBe(1);
    expect(body['character_ids']).toContain(character_id);
    scene_id = body['id'] as string;
  });

  it('lists scenes', async () => {
    const res = await app.inject({ method: 'GET', url: `/api/v1/projects/${project_id}/scenes`, headers: auth });
    expect(res.statusCode).toBe(200);
    expect((res.json() as unknown[]).length).toBe(1);
  });

  it('updates scene status to draft', async () => {
    const res = await app.inject({
      method: 'PATCH', url: `/api/v1/scenes/${scene_id}`, headers: auth,
      payload: { status: 'draft' },
    });
    expect(res.statusCode).toBe(200);
    expect((res.json() as Record<string, unknown>)['status']).toBe('draft');
  });

  it('creates script v1', async () => {
    const res = await app.inject({
      method: 'POST', url: `/api/v1/projects/${project_id}/scripts`, headers: auth,
      payload: { scene_id, content: 'אריה: בוקר טוב, עולם.' },
    });
    expect(res.statusCode).toBe(201);
    const body = res.json() as Record<string, unknown>;
    expect(body['version']).toBe(1);
    script_id = body['id'] as string;
  });

  it('creates script v2 for same scene', async () => {
    const res = await app.inject({
      method: 'POST', url: `/api/v1/projects/${project_id}/scripts`, headers: auth,
      payload: { scene_id, content: 'אריה: (לוגם לאט) בוקר טוב...' },
    });
    expect(res.statusCode).toBe(201);
    expect((res.json() as Record<string, unknown>)['version']).toBe(2);
  });

  it('approves a script', async () => {
    const res = await app.inject({ method: 'POST', url: `/api/v1/scripts/${script_id}/approve`, headers: auth });
    expect(res.statusCode).toBe(200);
    expect((res.json() as Record<string, unknown>)['status']).toBe('approved');
  });

  it('deletes project and returns 404 after', async () => {
    expect((await app.inject({ method: 'DELETE', url: `/api/v1/projects/${project_id}`, headers: auth })).statusCode).toBe(204);
    expect((await app.inject({ method: 'GET', url: `/api/v1/projects/${project_id}`, headers: auth })).statusCode).toBe(404);
  });
});
