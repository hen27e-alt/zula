import type { FastifyPluginAsync } from 'fastify';
import {
  createProject, listProjects, getProject, updateProject, deleteProject,
  createCharacter, listCharacters, getCharacter, updateCharacter, deleteCharacter,
  createScene, listScenes, getScene, updateScene, deleteScene,
  createScript, listScripts, getScript, approveScript,
  createEpisode, listEpisodes, getEpisode,
} from '../db/store.js';

export const projectsRouter: FastifyPluginAsync = async (app) => {

  // ---- Projects ----
  app.post('/projects', async (req, reply) => {
    const body = req.body as Record<string, unknown>;
    if (!body['title'] || !body['type']) return reply.code(400).send({ error: 'title and type are required' });
    return reply.code(201).send(createProject(body as unknown as Parameters<typeof createProject>[0]));
  });

  app.get('/projects', async () => listProjects());

  app.get('/projects/:id', async (req, reply) => {
    const p = getProject((req.params as { id: string }).id);
    return p ? p : reply.code(404).send({ error: 'not found' });
  });

  app.patch('/projects/:id', async (req, reply) => {
    const p = updateProject((req.params as { id: string }).id, req.body as Parameters<typeof updateProject>[1]);
    return p ? p : reply.code(404).send({ error: 'not found' });
  });

  app.delete('/projects/:id', async (req, reply) => {
    const ok = deleteProject((req.params as { id: string }).id);
    return ok ? reply.code(204).send() : reply.code(404).send({ error: 'not found' });
  });

  // ---- Characters ----
  app.post('/projects/:project_id/characters', async (req, reply) => {
    const body = req.body as Record<string, unknown>;
    if (!body['name']) return reply.code(400).send({ error: 'name is required' });
    return reply.code(201).send(createCharacter({ ...body, project_id: (req.params as { project_id: string }).project_id } as Parameters<typeof createCharacter>[0]));
  });

  app.get('/projects/:project_id/characters', async (req) =>
    listCharacters((req.params as { project_id: string }).project_id));

  app.get('/characters/:id', async (req, reply) => {
    const c = getCharacter((req.params as { id: string }).id);
    return c ? c : reply.code(404).send({ error: 'not found' });
  });

  app.patch('/characters/:id', async (req, reply) => {
    const c = updateCharacter((req.params as { id: string }).id, req.body as Parameters<typeof updateCharacter>[1]);
    return c ? c : reply.code(404).send({ error: 'not found' });
  });

  app.delete('/characters/:id', async (req, reply) => {
    const ok = deleteCharacter((req.params as { id: string }).id);
    return ok ? reply.code(204).send() : reply.code(404).send({ error: 'not found' });
  });

  // ---- Scenes ----
  app.post('/projects/:project_id/scenes', async (req, reply) => {
    const body = req.body as Record<string, unknown>;
    if (body['scene_number'] == null) return reply.code(400).send({ error: 'scene_number is required' });
    return reply.code(201).send(createScene({ ...body, project_id: (req.params as { project_id: string }).project_id } as Parameters<typeof createScene>[0]));
  });

  app.get('/projects/:project_id/scenes', async (req) => {
    const { project_id } = req.params as { project_id: string };
    const { episode_id } = req.query as { episode_id?: string };
    return listScenes(project_id, episode_id);
  });

  app.get('/scenes/:id', async (req, reply) => {
    const s = getScene((req.params as { id: string }).id);
    return s ? s : reply.code(404).send({ error: 'not found' });
  });

  app.patch('/scenes/:id', async (req, reply) => {
    const s = updateScene((req.params as { id: string }).id, req.body as Parameters<typeof updateScene>[1]);
    return s ? s : reply.code(404).send({ error: 'not found' });
  });

  // ---- Scripts ----
  app.post('/projects/:project_id/scripts', async (req, reply) => {
    const body = req.body as Record<string, unknown>;
    if (!body['content']) return reply.code(400).send({ error: 'content is required' });
    return reply.code(201).send(createScript({ ...body, project_id: (req.params as { project_id: string }).project_id } as Parameters<typeof createScript>[0]));
  });

  app.get('/projects/:project_id/scripts', async (req) => {
    const { project_id } = req.params as { project_id: string };
    const { scene_id } = req.query as { scene_id?: string };
    return listScripts(project_id, scene_id);
  });

  app.get('/scripts/:id', async (req, reply) => {
    const s = getScript((req.params as { id: string }).id);
    return s ? s : reply.code(404).send({ error: 'not found' });
  });

  app.post('/scripts/:id/approve', async (req, reply) => {
    const s = approveScript((req.params as { id: string }).id);
    return s ? s : reply.code(404).send({ error: 'not found' });
  });

  // ---- Episodes ----
  app.post('/projects/:project_id/episodes', async (req, reply) => {
    const body = req.body as Record<string, unknown>;
    if (!body['title'] || body['episode_number'] == null) return reply.code(400).send({ error: 'title and episode_number are required' });
    return reply.code(201).send(createEpisode({ ...body, project_id: (req.params as { project_id: string }).project_id } as Parameters<typeof createEpisode>[0]));
  });

  app.get('/projects/:project_id/episodes', async (req) =>
    listEpisodes((req.params as { project_id: string }).project_id));

  app.get('/episodes/:id', async (req, reply) => {
    const e = getEpisode((req.params as { id: string }).id);
    return e ? e : reply.code(404).send({ error: 'not found' });
  });
};
