import type { FastifyPluginAsync } from 'fastify';
import {
  createProject, listProjects, getProject, updateProject, deleteProject,
  createCharacter, listCharacters, getCharacter, updateCharacter, deleteCharacter,
  createScene, listScenes, getScene, updateScene, deleteScene,
  createScript, listScripts, getScript, approveScript,
  createEpisode, listEpisodes, getEpisode,
} from '../db/store.js';
import { createJob, updateJobStatus } from '../db/store.js';
import { enqueueJob } from '../queue.js';
import { emitJobEvent } from './events.js';

const STORY_ENGINE_URL = process.env['STORY_ENGINE_URL'] ?? 'http://127.0.0.1:8000';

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

  // ---- Script export ----
  app.get('/scripts/:id/export', async (req, reply) => {
    const s = getScript((req.params as { id: string }).id);
    if (!s) return reply.code(404).send({ error: 'not found' });
    const lines = [
      `ZOULA Script Export`,
      `Version: ${s.version}  Status: ${s.status}`,
      `Project: ${s.project_id}${s.scene_id ? `  Scene: ${s.scene_id}` : ''}`,
      `Created: ${s.created_at}`,
      s.notes ? `Notes: ${s.notes}` : '',
      '',
      '─'.repeat(60),
      '',
      s.content,
    ].filter((l) => l !== undefined);
    void reply.header('Content-Type', 'text/plain; charset=utf-8');
    return reply.send(lines.join('\n'));
  });

  // ---- Script AI generation (Phase 3) ----
  app.post('/projects/:project_id/generate-script', async (req, reply) => {
    const { project_id } = req.params as { project_id: string };
    const project = getProject(project_id);
    if (!project) return reply.code(404).send({ error: 'Project not found' });

    const body = req.body as Record<string, unknown>;
    if (!body['brief']) return reply.code(400).send({ error: 'brief is required' });

    // Build context from project + optionally scene
    let context = `Project: ${project.title}`;
    if (project.genre) context += ` | Genre: ${project.genre}`;
    if (project.logline) context += ` | Logline: ${project.logline}`;
    const scene_id = typeof body['scene_id'] === 'string' ? body['scene_id'] : undefined;

    // Create a job in DB and queue it; input carries project_id/scene_id so the
    // status callback can auto-save the generated text as a Script.
    const job = createJob({
      engine: 'story',
      input: {
        task: typeof body['task'] === 'string' ? body['task'] : 'script',
        brief: String(body['brief']),
        language: typeof body['language'] === 'string' ? body['language'] : (project.language ?? 'Hebrew'),
        ...(project.genre ? { genre: project.genre } : {}),
        ...(typeof body['tone'] === 'string' ? { tone: body['tone'] } : {}),
        context,
        // Metadata for auto-save (not sent to engine)
        _project_id: project_id,
        ...(scene_id ? { _scene_id: scene_id } : {}),
      },
    });

    try {
      await enqueueJob(job, 'normal');
    } catch {
      updateJobStatus(job.id, 'failed', undefined, 'QUEUE_UNAVAILABLE');
      return reply.code(503).send({ error: 'Job queue unavailable' });
    }

    emitJobEvent(job.id, 'created', job);
    return reply.code(202).send({ job_id: job.id, project_id, ...(scene_id ? { scene_id } : {}) });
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
// shots will be appended below — see shotsRouter import in app.ts
