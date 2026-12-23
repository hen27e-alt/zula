import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dir = dirname(fileURLToPath(import.meta.url));
const WORKFLOWS_DIR = join(__dir, '../../../packages/comfyui-adapter/src/zula_comfyui/workflows');

const COMFY_URL = process.env.COMFY_URL ?? 'http://127.0.0.1:8188';

// Prompt node IDs per workflow
const WORKFLOW_META: Record<string, { pos: string; neg: string; type: 'image' | 'video' }> = {
  'txt2img_sdxl':              { pos: '2',  neg: '3',  type: 'image' },
  'txt2img_sd15':              { pos: '2',  neg: '3',  type: 'image' },
  'i2v_wan22_14b':             { pos: '9',  neg: '10', type: 'video' },
  'video_wan22_5b':            { pos: '5',  neg: '6',  type: 'video' },
  'char_consistency_ipadapter':{ pos: '1',  neg: '2',  type: 'image' },
  'face_enhance_impact':       { pos: '3',  neg: '4',  type: 'image' },
  'video_to_video_vhs':        { pos: '3',  neg: '',   type: 'video' },
};

const NEG_DEFAULT = 'blurry, lowres, deformed, watermark, text, cropped, bad anatomy, ugly, duplicate, mutation, poorly drawn';

export function listWorkflows(): string[] {
  return Object.keys(WORKFLOW_META);
}

export function chooseWorkflow(prompt: string): string {
  const p = prompt.toLowerCase();
  if (p.match(/וידאו|video|motion|תנועה|קליפ|clip|אנמציה/)) return 'video_wan22_5b';
  if (p.match(/פורטרט|פנים|character|דמות|עקבית/)) return 'char_consistency_ipadapter';
  if (p.match(/sd15|sd1\.5|stable diffusion 1/)) return 'txt2img_sd15';
  return 'txt2img_sdxl';
}

function loadWorkflow(name: string): Record<string, unknown> {
  const path = join(WORKFLOWS_DIR, `${name}.json`);
  return JSON.parse(readFileSync(path, 'utf8')) as Record<string, unknown>;
}

function injectPrompt(
  workflow: Record<string, unknown>,
  workflowName: string,
  positivePrompt: string,
  negativePrompt = NEG_DEFAULT,
): Record<string, unknown> {
  const meta = WORKFLOW_META[workflowName];
  if (!meta) return workflow;

  const wf = JSON.parse(JSON.stringify(workflow)) as Record<string, Record<string, unknown>>;

  // Inject positive prompt
  if (meta.pos && wf[meta.pos]) {
    const node = wf[meta.pos] as { inputs?: Record<string, unknown> };
    node.inputs = { ...(node.inputs ?? {}), text: positivePrompt };
  }

  // Inject negative prompt
  if (meta.neg && wf[meta.neg]) {
    const node = wf[meta.neg] as { inputs?: Record<string, unknown> };
    node.inputs = { ...(node.inputs ?? {}), text: negativePrompt };
  }

  return wf;
}

export interface ComfySubmitResult {
  prompt_id: string;
  number: number;
}

export async function comfySubmit(
  workflowName: string,
  positivePrompt: string,
  negativePrompt?: string,
): Promise<ComfySubmitResult> {
  const raw = loadWorkflow(workflowName);
  const filled = injectPrompt(raw, workflowName, positivePrompt, negativePrompt);

  const res = await fetch(`${COMFY_URL}/prompt`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    signal: AbortSignal.timeout(10_000),
    body: JSON.stringify({ prompt: filled }),
  });

  if (!res.ok) {
    const text = await res.text().catch(() => '');
    throw new Error(`ComfyUI /prompt ${res.status}: ${text}`);
  }

  return res.json() as Promise<ComfySubmitResult>;
}

export interface ComfyStatus {
  status: 'pending' | 'running' | 'done' | 'error';
  progress: number; // 0-100
  outputs: string[]; // image/video URLs served by ComfyUI
  error?: string;
}

export async function comfyStatus(promptId: string): Promise<ComfyStatus> {
  // Check queue first
  const queueRes = await fetch(`${COMFY_URL}/queue`, { signal: AbortSignal.timeout(5_000) });
  if (queueRes.ok) {
    const queue = await queueRes.json() as {
      queue_running?: Array<[number, string, ...unknown[]]>;
      queue_pending?: Array<[number, string, ...unknown[]]>;
    };
    const running = (queue.queue_running ?? []).some(item => item[1] === promptId);
    const pending = (queue.queue_pending ?? []).some(item => item[1] === promptId);
    if (running) return { status: 'running', progress: 50, outputs: [] };
    if (pending) return { status: 'pending', progress: 5, outputs: [] };
  }

  // Check history
  const histRes = await fetch(`${COMFY_URL}/history/${promptId}`, { signal: AbortSignal.timeout(5_000) });
  if (!histRes.ok) return { status: 'pending', progress: 0, outputs: [] };

  const hist = await histRes.json() as Record<string, {
    status?: { status_str?: string; completed?: boolean };
    outputs?: Record<string, { images?: Array<{ filename: string; subfolder: string; type: string }> }>;
  }>;

  const entry = hist[promptId];
  if (!entry) return { status: 'pending', progress: 10, outputs: [] };

  if (entry.status?.status_str === 'error') {
    return { status: 'error', progress: 0, outputs: [], error: 'ComfyUI execution error' };
  }

  if (!entry.status?.completed) {
    return { status: 'running', progress: 60, outputs: [] };
  }

  // Extract output images/videos
  const outputs: string[] = [];
  for (const nodeOutputs of Object.values(entry.outputs ?? {})) {
    for (const img of nodeOutputs.images ?? []) {
      const url = `${COMFY_URL}/view?filename=${encodeURIComponent(img.filename)}&subfolder=${encodeURIComponent(img.subfolder)}&type=${img.type}`;
      outputs.push(url);
    }
  }

  return { status: 'done', progress: 100, outputs };
}

export async function comfyHealth(): Promise<{ online: boolean; gpu?: string; vram_free?: number }> {
  try {
    const res = await fetch(`${COMFY_URL}/system_stats`, { signal: AbortSignal.timeout(3_000) });
    if (!res.ok) return { online: false };
    const data = await res.json() as {
      system?: { os?: string };
      devices?: Array<{ name?: string; vram_free?: number }>;
    };
    const gpu = data.devices?.[0];
    return { online: true, gpu: gpu?.name, vram_free: gpu?.vram_free };
  } catch {
    return { online: false };
  }
}
