import type { FastifyInstance } from 'fastify';
import { createJob, getJob, updateJobStatus } from '../db/store.js';
import { chooseWorkflow, comfySubmit, comfyStatus, comfyHealth, listWorkflows } from '../comfyui.js';

interface ProduceBody {
  prompt: string;
  workflow?: string;
  negative_prompt?: string;
}

export async function produceRoutes(app: FastifyInstance) {

  // GET /api/v1/comfyui/health
  app.get('/api/v1/comfyui/health', async () => comfyHealth());

  // GET /api/v1/comfyui/workflows
  app.get('/api/v1/comfyui/workflows', async () => ({ workflows: listWorkflows() }));

  // POST /api/v1/produce — submit a creative job to ComfyUI
  app.post<{ Body: ProduceBody }>('/api/v1/produce', {
    schema: {
      body: {
        type: 'object',
        required: ['prompt'],
        properties: {
          prompt:          { type: 'string', minLength: 3, maxLength: 2000 },
          workflow:        { type: 'string' },
          negative_prompt: { type: 'string', maxLength: 500 },
        },
      },
    },
  }, async (req, reply) => {
    const { prompt, workflow, negative_prompt } = req.body;
    const workflowName = workflow ?? chooseWorkflow(prompt);

    // Check ComfyUI
    const health = await comfyHealth();
    if (!health.online) {
      return reply.status(503).send({
        error: 'ComfyUI offline',
        message: 'ComfyUI לא רץ. הפעל אותו ב-localhost:8188.',
        comfy_url: 'http://127.0.0.1:8188',
      });
    }

    // Determine engine type
    const isVideo = workflowName.includes('video') || workflowName.includes('i2v');
    const engineId = isVideo ? 'video' : 'image';

    // Submit to ComfyUI
    let comfyResult: { prompt_id: string };
    try {
      comfyResult = await comfySubmit(workflowName, prompt, negative_prompt);
    } catch (err) {
      return reply.status(502).send({ error: 'ComfyUI submit failed', message: String(err) });
    }

    // Store in DB using existing createJob
    const job = createJob({
      engine: engineId,
      input: { prompt, workflow: workflowName, negative_prompt, comfy_prompt_id: comfyResult.prompt_id },
    });

    return {
      job_id: job.id,
      comfy_prompt_id: comfyResult.prompt_id,
      workflow_used: workflowName,
      status: 'pending',
    };
  });

  // GET /api/v1/produce/:id — poll job status
  app.get<{ Params: { id: string } }>('/api/v1/produce/:id', async (req, reply) => {
    const job = getJob(req.params.id);
    if (!job) return reply.status(404).send({ error: 'Job not found' });

    const comfyPromptId = (job.input as Record<string, unknown>)['comfy_prompt_id'] as string | undefined;
    if (!comfyPromptId) {
      return { job_id: job.id, status: job.status, progress: 0, outputs: [] };
    }

    // Live status from ComfyUI
    const live = await comfyStatus(comfyPromptId).catch(() => null);
    if (live) {
      if (live.status !== job.status || live.outputs.length > 0) {
        updateJobStatus(
          job.id,
          live.status as Parameters<typeof updateJobStatus>[1],
          live.outputs.length > 0 ? { outputs: live.outputs } : undefined,
          live.error,
        );
      }
      return {
        job_id: job.id,
        status: live.status,
        progress: live.progress,
        outputs: live.outputs,
        workflow_used: (job.input as Record<string, string>)['workflow'],
        prompt: (job.input as Record<string, string>)['prompt'],
      };
    }

    // Fallback to DB
    const savedOutputs = (job.output as { outputs?: string[] } | undefined)?.outputs ?? [];
    return {
      job_id: job.id,
      status: job.status,
      progress: job.status === 'done' ? 100 : 10,
      outputs: savedOutputs,
      workflow_used: (job.input as Record<string, string>)['workflow'],
      prompt: (job.input as Record<string, string>)['prompt'],
    };
  });

  // GET /api/v1/produce — list recent jobs
  app.get('/api/v1/produce', async () => {
    const { jobs } = await import('../db/store.js').then(m => m.listJobs());
    const comfyJobs = jobs
      .filter(j => j.engine === 'image' || j.engine === 'video')
      .filter(j => (j.input as Record<string, unknown>)['comfy_prompt_id'])
      .slice(0, 20);

    return {
      jobs: comfyJobs.map(j => ({
        job_id: j.id,
        prompt: (j.input as Record<string, string>)['prompt'],
        workflow: (j.input as Record<string, string>)['workflow'],
        status: j.status,
        outputs: (j.output as { outputs?: string[] } | undefined)?.outputs ?? [],
        created_at: j.created_at,
      })),
    };
  });
}
