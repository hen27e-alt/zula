import type { FastifyInstance } from 'fastify';
import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const WORKFLOW_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  '../../../../packages/comfyui-adapter/src/zula_comfyui/workflows'
);

interface WorkflowMeta {
  id: string;
  task: string;
  tasks?: string[];
  engine: string;
  title: string;
  output: 'image' | 'video';
  quality?: string;
  models?: [string, string][];
}

interface WorkflowParam {
  node: string;
  input: string;
  type: string;
  min?: number;
  max?: number;
  optional?: boolean;
}

interface WorkflowSummary {
  id: string;
  title: string;
  task: string;
  engine: string;
  output: 'image' | 'video';
  models: [string, string][];
  params: Record<string, WorkflowParam>;
}

function loadWorkflows(): WorkflowSummary[] {
  try {
    return readdirSync(WORKFLOW_DIR)
      .filter(f => f.endsWith('.json'))
      .map(f => {
        const raw = JSON.parse(readFileSync(join(WORKFLOW_DIR, f), 'utf8')) as Record<string, unknown>;
        const meta = raw['_meta'] as WorkflowMeta;
        const params = (raw['_params'] ?? {}) as Record<string, WorkflowParam>;
        if (!meta?.id) return null;
        return {
          id: meta.id,
          title: meta.title ?? meta.id,
          task: meta.task,
          engine: meta.engine,
          output: meta.output,
          models: meta.models ?? [],
          params,
        } satisfies WorkflowSummary;
      })
      .filter(Boolean) as WorkflowSummary[];
  } catch {
    return [];
  }
}

export async function workflowsRouter(app: FastifyInstance): Promise<void> {
  app.get('/', async () => ({ workflows: loadWorkflows() }));

  app.get<{ Params: { id: string } }>('/:id', async (req, reply) => {
    const all = loadWorkflows();
    const wf = all.find(w => w.id === req.params.id);
    if (!wf) return reply.code(404).send({ error: 'Workflow not found' });
    return wf;
  });

  app.get<{ Params: { task: string } }>('/by-task/:task', async (req) => {
    const all = loadWorkflows();
    return { workflows: all.filter(w => w.task === req.params.task || w.id.includes(req.params.task)) };
  });
}
