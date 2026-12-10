import type { FastifyInstance } from 'fastify';
import type { CreateJobRequest, Job } from '@zula/contracts';
import { createJob, getJob, updateJobStatus } from '../db/store.js';
import { enqueueJob, cancelQueuedJob } from '../queue.js';

const TASK_BY_JOB_TYPE: Record<string, string> = {
  'creative.story': 'story',
  'creative.scene': 'scene',
  'creative.character': 'character',
  'creative.dialogue': 'dialogue',
  story: 'story',
  scene: 'scene',
  character: 'character',
  dialogue: 'dialogue',
};

function toNexusStatus(job: Job): 'queued' | 'running' | 'completed' | 'failed' | 'cancelled' {
  if (job.status === 'pending') return 'queued';
  if (job.status === 'done') return 'completed';
  if (job.status === 'failed') return 'failed';
  if (job.status === 'cancelled') return 'cancelled';
  return 'running';
}

export async function nexusAdapterRouter(app: FastifyInstance): Promise<void> {
  app.addHook('preHandler', async (req, reply) => {
    if (req.headers['x-nexus-api-version'] !== '1.0') {
      return reply.code(400).send({ error: 'UNSUPPORTED_API_VERSION', message: 'X-Nexus-API-Version 1.0 is required.' });
    }
  });
  app.get('/capabilities', async () => {
    const storyUrl = process.env['STORY_ENGINE_URL'] ?? 'http://127.0.0.1:8000';
    let availability: Record<string, boolean> = {};
    try {
      const response = await fetch(`${storyUrl}/v1/capabilities`, { signal: AbortSignal.timeout(3000) });
      if (response.ok) {
        const body = await response.json() as { capabilities?: Record<string, { available?: boolean }> };
        availability = Object.fromEntries(
          Object.entries(body.capabilities ?? {}).map(([id, value]) => [id, value.available === true])
        );
      }
    } catch {
      // Keep all creative capabilities unavailable when the story provider cannot be reached.
    }
    return {
      engineId: 'zoula',
      version: '0.1.0',
      capabilities: [
        { id: 'creative.story', name: 'Story Development', displayName: 'Story Development', supported: availability['creative.story'] === true, description: 'Generate a complete story in Hebrew or English.' },
        { id: 'creative.scene', name: 'Dramatic Scene Writing', displayName: 'Dramatic Scene Writing', supported: availability['creative.scene'] === true, description: 'Write a playable scene with action and dialogue.' },
        { id: 'creative.character', name: 'Character Development', displayName: 'Character Development', supported: availability['creative.character'] === true, description: 'Develop layered characters, motivations and voice.' },
        { id: 'creative.dialogue', name: 'Dialogue Writing', displayName: 'Dialogue Writing', supported: availability['creative.dialogue'] === true, description: 'Write natural dialogue that advances the story.' },
      ],
      batchSupported: false,
      maxConcurrentJobs: 1,
    };
  });

  app.post<{ Body: { jobType: string; nexusJobId?: string; correlationId?: string; payload: Record<string, unknown>; priority?: 'low' | 'normal' | 'high' } }>(
    '/jobs',
    async (req, reply) => {
      const { jobType, nexusJobId, correlationId, payload, priority = 'normal' } = req.body ?? {};
      const task = TASK_BY_JOB_TYPE[jobType];
      if (!task) return reply.code(400).send({ error: 'UNSUPPORTED_JOB_TYPE', message: 'Unsupported ZOULA job type.' });
      if (!payload || typeof payload !== 'object' ||
          typeof payload['brief'] !== 'string' || payload['brief'].trim().length < 3) {
        return reply.code(400).send({ error: 'INVALID_PAYLOAD', message: 'payload.brief with at least 3 characters is required.' });
      }

      const input = {
        ...payload,
        task,
        ...(nexusJobId ? { _nexusJobId: nexusJobId } : {}),
        ...(correlationId ? { _nexusCorrelationId: correlationId } : {}),
      };
      const request: CreateJobRequest = { engine: 'story', input };
      const job = createJob(request);
      try {
        await enqueueJob(job, priority);
      } catch (error) {
        updateJobStatus(job.id, 'failed', undefined, 'QUEUE_UNAVAILABLE');
        req.log.error({ err: error, jobId: job.id }, 'Failed to enqueue NEXUS job');
        return reply.code(503).send({ error: 'ENGINE_NOT_READY', message: 'ZOULA queue is unavailable.' });
      }

      return reply.code(202).send({ engineJobId: job.id, status: 'queued', ...(nexusJobId ? { nexusJobId } : {}), ...(correlationId ? { correlationId } : {}) });
    }
  );

  app.get<{ Params: { id: string } }>('/jobs/:id', async (req, reply) => {
    const job = getJob(req.params.id);
    if (!job) return reply.code(404).send({ error: 'JOB_NOT_FOUND', message: 'ZOULA job not found.' });
    const status = toNexusStatus(job);
    const nexusJobId = String(job.input['_nexusJobId'] ?? job.input['_nexusCorrelationId'] ?? job.id);
    const terminal = status === 'completed' || status === 'failed' || status === 'cancelled';
    return {
      jobId: nexusJobId,
      engineJobId: job.id,
      status,
      progress: terminal ? 100 : status === 'running' ? 50 : 0,
      progressMessage: status === 'queued' ? 'Waiting for a ZOULA worker' : status === 'running' ? 'Generating creative content' : null,
      resultRef: status === 'completed' ? `zoula://jobs/${job.id}` : null,
      resultMetadata: status === 'completed' ? (job.output ?? null) : null,
      errorCode: status === 'failed' ? 'GENERATION_FAILED' : null,
      errorMessage: status === 'failed' ? (job.error ?? 'Generation failed') : null,
      startedAt: status === 'running' ? job.updated_at : null,
      completedAt: terminal ? job.updated_at : null,
    };
  });

  app.get<{ Params: { id: string } }>('/jobs/:id/result', async (req, reply) => {
    const job = getJob(req.params.id);
    if (!job) return reply.code(404).send({ error: 'JOB_NOT_FOUND', message: 'ZOULA job not found.' });
    if (job.status !== 'done') return reply.code(409).send({ error: 'JOB_NOT_COMPLETE', message: 'ZOULA job has not completed.' });
    return { engineJobId: job.id, output: job.output ?? null };
  });

  app.delete<{ Params: { id: string } }>('/jobs/:id', async (req, reply) => {
    const job = getJob(req.params.id);
    if (!job) return reply.code(404).send({ error: 'JOB_NOT_FOUND', message: 'ZOULA job not found.' });
    if (job.status !== 'pending') {
      return reply.code(409).send({ error: 'JOB_NOT_QUEUED', message: 'Only queued ZOULA jobs can be cancelled.' });
    }
    const removed = await cancelQueuedJob(job.id);
    if (!removed) return reply.code(409).send({ error: 'JOB_ALREADY_CLAIMED', message: 'The worker has already claimed this job.' });
    updateJobStatus(job.id, 'cancelled');
    return reply.send({ success: true, message: 'Queued ZOULA job cancelled.' });
  });
}
