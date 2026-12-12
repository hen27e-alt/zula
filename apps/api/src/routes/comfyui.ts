import type { FastifyInstance } from 'fastify';

const COMFY_URL = process.env.COMFY_URL ?? 'http://127.0.0.1:8188';

async function comfyFetch(path: string, opts: RequestInit = {}): Promise<any> {
  const r = await fetch(`${COMFY_URL}${path}`, {
    ...opts,
    headers: { 'Content-Type': 'application/json', ...(opts.headers ?? {}) },
  });
  if (!r.ok) throw new Error(`ComfyUI ${r.status} on ${path}`);
  const text = await r.text();
  return text ? JSON.parse(text) : null;
}

export async function comfyRouter(app: FastifyInstance): Promise<void> {

  // ---- Health ----------------------------------------------------------
  app.get('/health', async (_req, reply) => {
    try {
      const stats = await comfyFetch('/system_stats');
      const queue = await comfyFetch('/queue');
      return {
        status: 'online',
        url: COMFY_URL,
        gpu: stats?.system?.gpu ?? null,
        vram_total_mb: stats?.devices?.[0]?.vram_total != null
          ? Math.round(stats.devices[0].vram_total / 1024 / 1024)
          : null,
        vram_free_mb: stats?.devices?.[0]?.vram_free != null
          ? Math.round(stats.devices[0].vram_free / 1024 / 1024)
          : null,
        queue_running: queue?.queue_running?.length ?? 0,
        queue_pending: queue?.queue_pending?.length ?? 0,
      };
    } catch (e: any) {
      return reply.code(503).send({ status: 'offline', url: COMFY_URL, error: e.message });
    }
  });

  // ---- Models ----------------------------------------------------------
  app.get('/models', async (_req, reply) => {
    try {
      const [checkpoints, diffusion, loras, vae, text_encoders, clip_vision] = await Promise.allSettled([
        comfyFetch('/models/checkpoints'),
        comfyFetch('/models/diffusion_models'),
        comfyFetch('/models/loras'),
        comfyFetch('/models/vae'),
        comfyFetch('/models/text_encoders'),
        comfyFetch('/models/clip_vision'),
      ]);
      return {
        checkpoints: checkpoints.status === 'fulfilled' ? checkpoints.value : [],
        diffusion_models: diffusion.status === 'fulfilled' ? diffusion.value : [],
        loras: loras.status === 'fulfilled' ? loras.value : [],
        vae: vae.status === 'fulfilled' ? vae.value : [],
        text_encoders: text_encoders.status === 'fulfilled' ? text_encoders.value : [],
        clip_vision: clip_vision.status === 'fulfilled' ? clip_vision.value : [],
      };
    } catch (e: any) {
      return reply.code(503).send({ error: e.message });
    }
  });

  // ---- Queue status ----------------------------------------------------
  app.get('/queue', async (_req, reply) => {
    try {
      return await comfyFetch('/queue');
    } catch (e: any) {
      return reply.code(503).send({ error: e.message });
    }
  });

  // ---- Job history -----------------------------------------------------
  app.get<{ Params: { id: string } }>('/history/:id', async (req, reply) => {
    try {
      const h = await comfyFetch(`/history/${req.params.id}`);
      const job = h?.[req.params.id];
      if (!job) return reply.code(404).send({ error: 'Job not found' });
      return job;
    } catch (e: any) {
      return reply.code(503).send({ error: e.message });
    }
  });

  // ---- Submit text-to-image (z_image_turbo) ----------------------------
  app.post<{ Body: { prompt: string; width?: number; height?: number; steps?: number; seed?: number } }>(
    '/generate/image', async (req, reply) => {
      const { prompt, width = 832, height = 480, steps = 4, seed = Math.floor(Math.random() * 2 ** 32) } = req.body ?? {};
      if (!prompt) return reply.code(400).send({ error: 'prompt is required' });

      const workflow = {
        "1": {
          "class_type": "CheckpointLoaderSimple",
          "inputs": { "ckpt_name": "z_image_turbo_bf16.safetensors" }
        },
        "2": {
          "class_type": "CLIPTextEncode",
          "inputs": { "clip": ["1", 1], "text": prompt }
        },
        "3": {
          "class_type": "CLIPTextEncode",
          "inputs": { "clip": ["1", 1], "text": "blurry, ugly, low quality" }
        },
        "4": {
          "class_type": "EmptyLatentImage",
          "inputs": { "batch_size": 1, "height": height, "width": width }
        },
        "5": {
          "class_type": "KSampler",
          "inputs": {
            "cfg": 1.0, "denoise": 1.0, "model": ["1", 0],
            "negative": ["3", 0], "positive": ["2", 0],
            "latent_image": ["4", 0],
            "sampler_name": "euler", "scheduler": "karras",
            "seed": seed, "steps": steps
          }
        },
        "6": {
          "class_type": "VAEDecode",
          "inputs": { "samples": ["5", 0], "vae": ["1", 2] }
        },
        "7": {
          "class_type": "SaveImage",
          "inputs": { "filename_prefix": "zula/img", "images": ["6", 0] }
        }
      };

      try {
        const r = await comfyFetch('/prompt', { method: 'POST', body: JSON.stringify({ prompt: workflow }) });
        return reply.code(202).send({ prompt_id: r.prompt_id, seed, status: 'queued' });
      } catch (e: any) {
        return reply.code(503).send({ error: e.message });
      }
    }
  );

  // ---- Submit image-to-video (Wan 2.2 I2V) ----------------------------
  app.post<{ Body: { image_name: string; width?: number; height?: number; frames?: number; seed?: number; noise?: 'high' | 'low' } }>(
    '/generate/video', async (req, reply) => {
      const {
        image_name, width = 832, height = 480, frames = 81,
        seed = Math.floor(Math.random() * 2 ** 32), noise = 'high'
      } = req.body ?? {};
      if (!image_name) return reply.code(400).send({ error: 'image_name is required' });

      const model = `wan2.2_i2v_${noise}_noise_14B_fp8_scaled.safetensors`;
      const lora  = `wan2.2_i2v_lightx2v_4steps_lora_v1_${noise}_noise.safetensors`;

      const workflow = {
        "1": { "class_type": "LoadImage",         "inputs": { "image": image_name, "upload": "image" } },
        "2": { "class_type": "WanVideoModelLoader","inputs": { "model": model, "base_precision": "bf16", "quantization": "fp8_e4m3fn_scaled_fast", "load_device": "offload_device" } },
        "3": { "class_type": "WanVideoVAELoader",  "inputs": { "model_name": "wan2.2_vae.safetensors", "precision": "bf16" } },
        "4": { "class_type": "CLIPVisionLoader",   "inputs": { "clip_name": "model.safetensors" } },
        "5": { "class_type": "WanVideoImageClipEncode", "inputs": { "clip_vision": ["4",0], "image": ["1",0], "vae": ["3",0], "generation_width": width, "generation_height": height, "num_frames": frames, "force_offload": true, "noise_aug_strength": 0.0, "latent_strength": 1.0 } },
        "6": { "class_type": "WanVideoLoraSelect", "inputs": { "lora": lora, "strength": 1.0 } },
        "7": { "class_type": "WanVideoSetLoRAs",   "inputs": { "model": ["2",0], "lora": ["6",0] } },
        "8": { "class_type": "WanVideoSampler",    "inputs": { "model": ["7",0], "image_embeds": ["5",0], "steps": 4, "cfg": 1.0, "shift": 8.0, "seed": seed, "force_offload": true, "scheduler": "unipc", "riflex_freq_index": 0 } },
        "9": { "class_type": "WanVideoDecode",     "inputs": { "vae": ["3",0], "samples": ["8",0], "enable_vae_tiling": true, "tile_x": 80, "tile_y": 80, "tile_stride_x": 64, "tile_stride_y": 64 } },
        "10":{ "class_type": "VHS_VideoCombine",   "inputs": { "images": ["9",0], "frame_rate": 16, "loop_count": 0, "filename_prefix": "zula/video", "format": "video/h264-mp4", "pingpong": false, "save_output": true } }
      };

      try {
        const r = await comfyFetch('/prompt', { method: 'POST', body: JSON.stringify({ prompt: workflow }) });
        return reply.code(202).send({ prompt_id: r.prompt_id, seed, model, status: 'queued', eta_min: '10-20' });
      } catch (e: any) {
        return reply.code(503).send({ error: e.message });
      }
    }
  );

  // ---- Interrupt running job ------------------------------------------
  app.post('/interrupt', async (_req, reply) => {
    try {
      await comfyFetch('/interrupt', { method: 'POST', body: '{}' });
      return { ok: true };
    } catch (e: any) {
      return reply.code(503).send({ error: e.message });
    }
  });
}
