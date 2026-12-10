import type { FastifyInstance } from 'fastify';
import {
  createCampaign, listCampaigns, getCampaign, updateCampaignStatus, deleteCampaign,
  createMember, listMembers, getMember, deleteMember,
  createTask, listTasksByCampaign, updateTaskStatus, deleteTask,
  createAsset, listAssets, deleteAsset,
} from '../db/store.js';
import type { CampaignStatus, CreateCampaignRequest, CreateMemberRequest, CreateTaskRequest } from '@zula/contracts';

export async function studioRouter(app: FastifyInstance): Promise<void> {
  // ---- Campaigns -------------------------------------------------------

  app.get('/campaigns', async () => ({ campaigns: listCampaigns() }));

  app.post<{ Body: CreateCampaignRequest }>('/campaigns', async (req, reply) => {
    const { title, client } = req.body ?? {};
    if (!title || !client) return reply.code(400).send({ error: 'title and client are required' });
    return reply.code(201).send(createCampaign(req.body));
  });

  app.get<{ Params: { id: string } }>('/campaigns/:id', async (req, reply) => {
    const c = getCampaign(req.params.id);
    return c ? c : reply.code(404).send({ error: 'Campaign not found' });
  });

  app.patch<{ Params: { id: string }; Body: { status: CampaignStatus } }>('/campaigns/:id/status', async (req, reply) => {
    const c = updateCampaignStatus(req.params.id, req.body.status);
    return c ? c : reply.code(404).send({ error: 'Campaign not found' });
  });

  app.delete<{ Params: { id: string } }>('/campaigns/:id', async (req, reply) => {
    return deleteCampaign(req.params.id)
      ? reply.code(204).send()
      : reply.code(404).send({ error: 'Campaign not found' });
  });

  // ---- Members ---------------------------------------------------------

  app.get('/members', async () => ({ members: listMembers() }));

  app.post<{ Body: CreateMemberRequest }>('/members', async (req, reply) => {
    const { name, role } = req.body ?? {};
    if (!name || !role) return reply.code(400).send({ error: 'name and role are required' });
    return reply.code(201).send(createMember(req.body));
  });

  app.get<{ Params: { id: string } }>('/members/:id', async (req, reply) => {
    const m = getMember(req.params.id);
    return m ? m : reply.code(404).send({ error: 'Member not found' });
  });

  app.delete<{ Params: { id: string } }>('/members/:id', async (req, reply) => {
    return deleteMember(req.params.id)
      ? reply.code(204).send()
      : reply.code(404).send({ error: 'Member not found' });
  });

  // ---- Tasks -----------------------------------------------------------

  app.get<{ Querystring: { campaign_id?: string } }>('/tasks', async (req, reply) => {
    const { campaign_id } = req.query;
    if (!campaign_id) return reply.code(400).send({ error: 'campaign_id query param required' });
    return { tasks: listTasksByCampaign(campaign_id) };
  });

  app.post<{ Body: CreateTaskRequest }>('/tasks', async (req, reply) => {
    const { campaign_id, title } = req.body ?? {};
    if (!campaign_id || !title) return reply.code(400).send({ error: 'campaign_id and title are required' });
    return reply.code(201).send(createTask(req.body));
  });

  app.patch<{ Params: { id: string }; Body: { status: string } }>('/tasks/:id/status', async (req, reply) => {
    const t = updateTaskStatus(req.params.id, req.body.status as 'todo' | 'in_progress' | 'review' | 'done' | 'blocked');
    return t ? t : reply.code(404).send({ error: 'Task not found' });
  });

  app.delete<{ Params: { id: string } }>('/tasks/:id', async (req, reply) => {
    return deleteTask(req.params.id)
      ? reply.code(204).send()
      : reply.code(404).send({ error: 'Task not found' });
  });

  // ---- Assets ----------------------------------------------------------

  app.get<{ Querystring: { campaign_id?: string } }>('/assets', async (req) => {
    return { assets: listAssets(req.query.campaign_id) };
  });

  app.post('/assets', async (req, reply) => {
    const body = req.body as { kind?: string; name?: string; campaign_id?: string; url?: string; job_id?: string; engine?: string };
    if (!body?.kind || !body?.name) return reply.code(400).send({ error: 'kind and name are required' });
    return reply.code(201).send(createAsset({
      kind: body.kind as 'script' | 'image' | 'video' | 'audio' | 'document' | 'reference',
      name: body.name,
      campaign_id: body.campaign_id,
      url: body.url,
      job_id: body.job_id,
      engine: body.engine,
    }));
  });

  app.delete<{ Params: { id: string } }>('/assets/:id', async (req, reply) => {
    return deleteAsset(req.params.id)
      ? reply.code(204).send()
      : reply.code(404).send({ error: 'Asset not found' });
  });
}
