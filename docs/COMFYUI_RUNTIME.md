# ComfyUI — Runtime State & Working Configuration
_Last updated by the setup session (Dec 2026). Read this before writing any ComfyUI integration code._

## Location & Start
```
Path : D:\ComfyUI_windows_portable_nvidia\ComfyUI_windows_portable\
Start: run_nvidia_gpu.bat
URL  : http://localhost:8188   (127.0.0.1 only — no auth)
```

## API Endpoints Used
```
POST /api/prompt              Submit workflow  → returns {prompt_id}
GET  /api/queue               Queue state      → {queue_running, queue_pending}
GET  /api/history/{id}        Job result       → {status, outputs}
GET  /api/models/{type}       List models      → array of filenames
GET  /api/object_info/{node}  Node schema      → inputs/outputs types
POST /api/interrupt           Cancel running job
POST /api/upload/image        Upload image to input folder
```

## GPU & Hardware
| Item | Value |
|------|-------|
| GPU  | RTX 3060, **12 GB VRAM** |
| RAM  | 32 GB |
| Disk | D: 5.5 TB |
| OS   | Windows 11 Pro |
| PyTorch | 2.10.0+cu130 |
| ComfyUI | v0.18.2 |

## Models Installed

### Wan 2.2 — Image to Video
| File | Folder |
|------|--------|
| `wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors` | `models/diffusion_models/` |
| `wan2.2_i2v_low_noise_14B_fp8_scaled.safetensors` | `models/diffusion_models/` |
| `wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors` | `models/loras/` |
| `wan2.2_i2v_lightx2v_4steps_lora_v1_low_noise.safetensors` | `models/loras/` |
| `wan2.2_vae.safetensors` | `models/vae/` |
| `umt5_xxl_fp8_e4m3fn_scaled.safetensors` | `models/text_encoders/` |
| `model.safetensors` | `models/clip_vision/` |

### Image Generation
| File | Folder |
|------|--------|
| `z_image_turbo_bf16.safetensors` | `models/checkpoints/` |

## Custom Nodes Installed
- `ComfyUI-WanVideoWrapper` — Wan 2.2 nodes
- `ComfyUI-VideoHelperSuite` (VHS) — `VHS_VideoCombine`
- `ComfyUI-KJNodes`
- `ComfyUI-Manager`

## Verified Working Wan 2.2 I2V Workflow

```python
import requests, time

COMFY = "http://localhost:8188"

def upload_image(image_path: str) -> str:
    with open(image_path, "rb") as f:
        r = requests.post(f"{COMFY}/api/upload/image", files={"image": f}, timeout=30)
    r.raise_for_status()
    return r.json()["name"]

def run_i2v(image_name: str, output_prefix: str = "nexus/output", seed: int = 42) -> dict:
    workflow = {
      "1": {"class_type": "LoadImage", "inputs": {"image": image_name, "upload": "image"}},
      "2": {"class_type": "WanVideoModelLoader", "inputs": {
          "model": "wan2.2_i2v_high_noise_14B_fp8_scaled.safetensors",
          "base_precision": "bf16", "quantization": "fp8_e4m3fn_scaled_fast",
          "load_device": "offload_device"
      }},
      "3": {"class_type": "WanVideoVAELoader", "inputs": {
          "model_name": "wan2.2_vae.safetensors", "precision": "bf16"
      }},
      "4": {"class_type": "CLIPVisionLoader", "inputs": {"clip_name": "model.safetensors"}},
      "5": {"class_type": "WanVideoImageClipEncode", "inputs": {
          "clip_vision": ["4", 0], "image": ["1", 0], "vae": ["3", 0],
          "generation_width": 832, "generation_height": 480, "num_frames": 81,
          "force_offload": True, "noise_aug_strength": 0.0, "latent_strength": 1.0
      }},
      "6": {"class_type": "WanVideoLoraSelect", "inputs": {
          "lora": "wan2.2_i2v_lightx2v_4steps_lora_v1_high_noise.safetensors", "strength": 1.0
      }},
      "7": {"class_type": "WanVideoSetLoRAs", "inputs": {"model": ["2", 0], "lora": ["6", 0]}},
      "8": {"class_type": "WanVideoSampler", "inputs": {
          "model": ["7", 0], "image_embeds": ["5", 0],
          "steps": 4, "cfg": 1.0, "shift": 8.0, "seed": seed,
          "force_offload": True, "scheduler": "unipc", "riflex_freq_index": 0
      }},
      "9": {"class_type": "WanVideoDecode", "inputs": {
          "vae": ["3", 0], "samples": ["8", 0], "enable_vae_tiling": True,
          "tile_x": 80, "tile_y": 80, "tile_stride_x": 64, "tile_stride_y": 64
      }},
      "10": {"class_type": "VHS_VideoCombine", "inputs": {
          "images": ["9", 0], "frame_rate": 16, "loop_count": 0,
          "filename_prefix": output_prefix, "format": "video/h264-mp4",
          "pingpong": False, "save_output": True
      }}
    }
    r = requests.post(f"{COMFY}/api/prompt", json={"prompt": workflow}, timeout=10)
    r.raise_for_status()
    prompt_id = r.json()["prompt_id"]

    for _ in range(120):
        time.sleep(5)
        h = requests.get(f"{COMFY}/api/history/{prompt_id}", timeout=5).json()
        job = h.get(prompt_id, {})
        status = job.get("status", {}).get("status_str", "running")
        if status == "success":
            for nid, out in job.get("outputs", {}).items():
                for v in out.get("gifs", []) + out.get("videos", []):
                    return {"file": f"{v['subfolder']}/{v['filename']}", "prompt_id": prompt_id}
        elif status == "error":
            raise RuntimeError(str(job.get("status", {}).get("messages", [])))
    raise TimeoutError("Job timed out after 10 minutes")
```

**Key parameters:**
- `generation_width/height`: `832×480` (16:9) | `480×832` (9:16) | `480×480` (1:1)
- `num_frames`: 81 = ~5 sec at 16 fps
- `seed`: change for different motion

## Known Errors & Fixes

| Error | Cause | Fix |
|-------|-------|-----|
| `WANVIDLORA vs WANVIDEOMODEL type mismatch` | Direct LoRA→Sampler | Use `WanVideoSetLoRAs` between |
| `WanVideoVAELoader missing precision` | Missing arg | Add `"precision": "bf16"` |
| `fp8 scaled is not supported` in T5 loader | Scaled model unsupported | Omit `text_embeds` — optional |
| `Sizes of tensors must match` in CLIP | Wrong CLIP encode node | Use `WanVideoImageClipEncode` not `WanVideoImageToVideoEncode` |

## Generation Time (RTX 3060, 12 GB)
| Task | Time |
|------|------|
| Wan 2.2 I2V — 81 frames, 4 steps | 10–20 min |
| z_image_turbo text-to-image | 5–15 sec |

## Output Paths
```
ComfyUI output : D:\ComfyUI_...\ComfyUI\output\{prefix}\*.mp4
NEXUS renders  : D:\NEXUS_Studio\YouTube\
```
