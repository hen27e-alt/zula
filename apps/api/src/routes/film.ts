import type { FastifyInstance } from 'fastify';
import {
  createFilmProject, listFilmProjects, getFilmProject, updateFilmProject, deleteFilmProject,
  createCharacter, listCharacters, getCharacter, updateCharacter, deleteCharacter,
  createScene, listScenes, getScene, updateScene, deleteScene,
  createStoryboardFrame, listStoryboardFrames, getStoryboardFrame, updateStoryboardFrame, deleteStoryboardFrame,
} from '../db/store.js';
import type {
  CreateFilmProjectRequest, CreateCharacterRequest,
  CreateSceneRequest, CreateStoryboardFrameRequest,
} from '@zula/contracts';

export async function filmRouter(app: FastifyInstance): Promise<void> {

  // ---- Film Projects -----------------------------------------------

  app.get('/projects', async () => ({ projects: listFilmProjects() }));

  app.post<{ Body: CreateFilmProjectRequest }>('/projects', async (req, reply) => {
    const { title, genre, logline } = req.body ?? {};
    if (!title || !genre || !logline) return reply.code(400).send({ error: 'title, genre, logline required' });
    return reply.code(201).send(createFilmProject(req.body));
  });

  app.get<{ Params: { id: string } }>('/projects/:id', async (req, reply) => {
    const p = getFilmProject(req.params.id);
    return p ? p : reply.code(404).send({ error: 'Project not found' });
  });

  app.patch<{ Params: { id: string }; Body: Record<string, unknown> }>('/projects/:id', async (req, reply) => {
    const p = updateFilmProject(req.params.id, req.body as Parameters<typeof updateFilmProject>[1]);
    return p ? p : reply.code(404).send({ error: 'Project not found' });
  });

  app.delete<{ Params: { id: string } }>('/projects/:id', async (req, reply) => {
    return deleteFilmProject(req.params.id) ? reply.code(204).send() : reply.code(404).send({ error: 'Project not found' });
  });

  // Project summary (all data in one call)
  app.get<{ Params: { id: string } }>('/projects/:id/summary', async (req, reply) => {
    const project = getFilmProject(req.params.id);
    if (!project) return reply.code(404).send({ error: 'Project not found' });
    const characters = listCharacters(req.params.id);
    const scenes = listScenes(req.params.id);
    const storyboard = listStoryboardFrames(req.params.id);
    return { project, characters, scenes, storyboard };
  });

  // ---- Characters --------------------------------------------------

  app.get<{ Params: { id: string } }>('/projects/:id/characters', async (req, reply) => {
    if (!getFilmProject(req.params.id)) return reply.code(404).send({ error: 'Project not found' });
    return { characters: listCharacters(req.params.id) };
  });

  app.post<{ Params: { id: string }; Body: Omit<CreateCharacterRequest, 'project_id'> }>('/projects/:id/characters', async (req, reply) => {
    if (!getFilmProject(req.params.id)) return reply.code(404).send({ error: 'Project not found' });
    const { name, description, appearance, personality } = req.body ?? {};
    if (!name || !description || !appearance || !personality) {
      return reply.code(400).send({ error: 'name, description, appearance, personality required' });
    }
    return reply.code(201).send(createCharacter({ ...req.body, project_id: req.params.id }));
  });

  app.get<{ Params: { id: string } }>('/characters/:id', async (req, reply) => {
    const c = getCharacter(req.params.id);
    return c ? c : reply.code(404).send({ error: 'Character not found' });
  });

  app.patch<{ Params: { id: string }; Body: Record<string, unknown> }>('/characters/:id', async (req, reply) => {
    const c = updateCharacter(req.params.id, req.body as Parameters<typeof updateCharacter>[1]);
    return c ? c : reply.code(404).send({ error: 'Character not found' });
  });

  app.delete<{ Params: { id: string } }>('/characters/:id', async (req, reply) => {
    return deleteCharacter(req.params.id) ? reply.code(204).send() : reply.code(404).send({ error: 'Character not found' });
  });

  // ---- Screenplay Scenes -------------------------------------------

  app.get<{ Params: { id: string } }>('/projects/:id/scenes', async (req, reply) => {
    if (!getFilmProject(req.params.id)) return reply.code(404).send({ error: 'Project not found' });
    return { scenes: listScenes(req.params.id) };
  });

  app.post<{ Params: { id: string }; Body: Omit<CreateSceneRequest, 'project_id'> }>('/projects/:id/scenes', async (req, reply) => {
    if (!getFilmProject(req.params.id)) return reply.code(404).send({ error: 'Project not found' });
    const { act_number, scene_number, location, action } = req.body ?? {};
    if (!act_number || !scene_number || !location || !action) {
      return reply.code(400).send({ error: 'act_number, scene_number, location, action required' });
    }
    return reply.code(201).send(createScene({ ...req.body, project_id: req.params.id }));
  });

  app.get<{ Params: { id: string } }>('/scenes/:id', async (req, reply) => {
    const s = getScene(req.params.id);
    return s ? s : reply.code(404).send({ error: 'Scene not found' });
  });

  app.patch<{ Params: { id: string }; Body: Record<string, unknown> }>('/scenes/:id', async (req, reply) => {
    const s = updateScene(req.params.id, req.body as Parameters<typeof updateScene>[1]);
    return s ? s : reply.code(404).send({ error: 'Scene not found' });
  });

  app.delete<{ Params: { id: string } }>('/scenes/:id', async (req, reply) => {
    return deleteScene(req.params.id) ? reply.code(204).send() : reply.code(404).send({ error: 'Scene not found' });
  });

  // ---- Storyboard Frames -------------------------------------------

  app.get<{ Params: { id: string }; Querystring: { scene_id?: string } }>('/projects/:id/storyboard', async (req, reply) => {
    if (!getFilmProject(req.params.id)) return reply.code(404).send({ error: 'Project not found' });
    return { frames: listStoryboardFrames(req.params.id, req.query.scene_id) };
  });

  app.post<{ Params: { id: string }; Body: Omit<CreateStoryboardFrameRequest, 'project_id'> }>('/projects/:id/storyboard', async (req, reply) => {
    if (!getFilmProject(req.params.id)) return reply.code(404).send({ error: 'Project not found' });
    const { scene_id, shot_number, description, action } = req.body ?? {};
    if (!scene_id || !shot_number || !description || !action) {
      return reply.code(400).send({ error: 'scene_id, shot_number, description, action required' });
    }
    return reply.code(201).send(createStoryboardFrame({ ...req.body, project_id: req.params.id }));
  });

  app.get<{ Params: { id: string } }>('/frames/:id', async (req, reply) => {
    const f = getStoryboardFrame(req.params.id);
    return f ? f : reply.code(404).send({ error: 'Frame not found' });
  });

  app.patch<{ Params: { id: string }; Body: Record<string, unknown> }>('/frames/:id', async (req, reply) => {
    const f = updateStoryboardFrame(req.params.id, req.body as Parameters<typeof updateStoryboardFrame>[1]);
    return f ? f : reply.code(404).send({ error: 'Frame not found' });
  });

  app.delete<{ Params: { id: string } }>('/frames/:id', async (req, reply) => {
    return deleteStoryboardFrame(req.params.id) ? reply.code(204).send() : reply.code(404).send({ error: 'Frame not found' });
  });
}
