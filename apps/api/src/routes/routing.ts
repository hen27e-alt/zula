/**
 * ZULA Smart Routing API
 * GET  /api/v1/routing          — routing table (which engine handles which task)
 * POST /api/v1/routing/resolve  — given a task + input, return which engine to use
 */
import type { FastifyInstance } from 'fastify';

const STORY_TASKS = new Set(['story', 'scene', 'dialogue', 'character', 'script', 'text',
  'translate', 'summarize', 'describe', 'caption', 'subtitle']);

const IMAGE_TASKS = new Set(['text_to_image', 'image_edit', 'upscale', 'inpaint',
  'style_transfer', 'character_consistency']);

const VIDEO_TASKS = new Set(['text_to_video', 'image_to_video', 'image_animation',
  'frame_interpolation', 'video_enhancement', 'video_upscale']);

const PRODUCTION_TASKS = new Set(['production', 'commercial', 'music_video',
  'social_media', 'cinematic']);

function resolveEngine(task: string): { engine: string; reason: string } {
  const t = task.toLowerCase().trim();
  if (STORY_TASKS.has(t))      return { engine: 'story',  reason: 'Text generation → Groq (free)' };
  if (IMAGE_TASKS.has(t))      return { engine: 'image',  reason: 'Image generation → ComfyUI' };
  if (VIDEO_TASKS.has(t))      return { engine: 'video',  reason: 'Video generation → ComfyUI' };
  if (PRODUCTION_TASKS.has(t)) return { engine: 'production', reason: 'Full pipeline → story → image → video' };
  // heuristics
  if (/video|animat|motion|film|interpolat/.test(t)) return { engine: 'video',  reason: 'Heuristic: video keyword' };
  if (/image|photo|picture|draw|paint|render/.test(t)) return { engine: 'image', reason: 'Heuristic: image keyword' };
  return { engine: 'story', reason: 'Default: text generation' };
}

export async function routingRouter(app: FastifyInstance): Promise<void> {
  app.get('/', async () => ({
    description: 'ZULA smart routing table',
    routing: {
      story: {
        tasks: [...STORY_TASKS],
        engine: 'story-engine',
        port: 8000,
        provider: 'Groq (free) — llama-3.3-70b-versatile',
        note: 'Set GROQ_API_KEY in engines/story-engine/.env',
      },
      image: {
        tasks: [...IMAGE_TASKS],
        engine: 'image-engine',
        port: 8001,
        provider: 'ComfyUI',
        note: 'ComfyUI must run on port 8188',
      },
      video: {
        tasks: [...VIDEO_TASKS],
        engine: 'video-engine',
        port: 8002,
        provider: 'ComfyUI (WanVideo / AnimateDiff / LTX Video)',
        note: 'ComfyUI must run on port 8188 with video custom nodes installed',
      },
      production: {
        tasks: [...PRODUCTION_TASKS],
        engine: 'pipeline',
        note: 'Multi-step: story → image → video (all engines needed)',
      },
    },
    custom_nodes: [
      { id: 'VideoHelperSuite',    repo: 'Kosinkadink/ComfyUI-VideoHelperSuite', license: 'GPL-3.0',   status: 'recommended' },
      { id: 'WanVideoWrapper',     repo: 'kijai/ComfyUI-WanVideoWrapper',         license: 'Apache-2.0', status: 'recommended' },
      { id: 'AnimateDiff-Evolved', repo: 'Kosinkadink/ComfyUI-AnimateDiff-Evolved', license: 'Apache-2.0', status: 'recommended' },
      { id: 'LTXVideo',            repo: 'Lightricks/ComfyUI-LTXVideo',           license: 'see repo',  status: 'optional (32GB+ VRAM)' },
      { id: 'Frame-Interpolation', repo: 'Fannovel16/ComfyUI-Frame-Interpolation', license: 'MIT',      status: 'recommended' },
      { id: 'Video-Nodes',         repo: 'TensorVizion/ComfyUI-Video-Nodes',      license: 'MIT',       status: 'optional' },
    ],
    install_script: 'C:\\nexus\\install-comfyui-video-nodes.ps1',
  }));

  app.post<{ Body: { task: string; input?: Record<string, unknown> } }>(
    '/resolve',
    async (req) => {
      const { task, input } = req.body ?? {};
      if (!task) return { error: 'task is required' };
      const result = resolveEngine(task);
      return {
        task,
        ...result,
        input_keys: input ? Object.keys(input) : [],
      };
    }
  );
}
