# zula-comfyui-adapter

Runs ZULA image and video jobs on a local ComfyUI server. Built for `engines/image-engine` and
`engines/video-engine` to import. Standard library only. Design and boundaries:
[docs/DECISIONS/0001-comfyui-adapter.md](../../docs/DECISIONS/0001-comfyui-adapter.md).

## Use

```python
from zula_comfyui import ComfyUIAdapter

a = ComfyUIAdapter(output_dir="data/renders")
a.client.ensure_running()                 # starts ComfyUI if down (cold start ~100 s)

a.health("image")                         # HealthResponse: ok | degraded | down, + per-workflow details
a.capabilities("video")                   # EngineCapabilities: features = tasks runnable right now

job = a.submit("image_edit",
               params={"prompt": "put a red scarf on the fox"},
               images={"image": "refs/fox.png"},
               context={"project_id": "p1", "scene_id": "s4", "character_id": "fox"})
a.status(job["id"])                       # Job: pending | running | done | failed
done = a.result(a.wait(job["id"])["id"])  # downloads files, writes job.json beside them
```

`a.run(task, ...)` does submit, wait and result in one call. `a.cancel(id)` removes a queued job or
interrupts the running one. Invalid parameters raise `WorkflowError` before anything is uploaded.

## Workflows

| id | engine | tasks | quality | measured on RTX 3060 12 GB, 2026-12-10 |
|---|---|---|---|---|
| `txt2img_sd15` | image | text_to_image | draft | 512×512: 31 s (first run, incl. model load) |
| `txt2img_sdxl` | image | text_to_image | high | 1024×1024, 25 steps: 73 s (first run) |
| `image_edit_qwen` | image | image_edit, character_consistency | high | ~1 MP: 304 s first run, 188 s with 2 reference images after |
| `video_wan22_5b` | video | text_to_video, image_to_video | standard | 640×352, 25 frames: 159 s |
| `i2v_wan22_14b` | video | image_to_video | high | 480×480, 33 frames: 308 s |

`character_consistency` passes the character as `image` and up to two more references as `ref2`
and `ref3` (for example a location); the prompt refers to them as "image 1", "image 2".
List parameters and ranges with `python -m zula_comfyui capabilities image`.

To add a workflow: build it in ComfyUI, export it with **Workflow → Export (API)**, add `_meta` and
`_params` (see `workflows.py` for the format), and drop it in `src/zula_comfyui/workflows/`.

## Command line

```powershell
$env:PYTHONPATH = "src"
python -m zula_comfyui health
python -m zula_comfyui workflows
python -m zula_comfyui run text_to_image prompt="a lighthouse at dusk" seed=7 --out renders
python -m zula_comfyui run image_edit image=@refs/fox.png prompt="add a scarf"
```

## Tests

```powershell
pip install -e ".[dev]"
pytest                          # 40 tests against a fake ComfyUI; no GPU needed
$env:ZULA_COMFY_LIVE = "1"; pytest tests/test_live.py   # real ComfyUI and GPU
```

## Configuration

See `.env.example`: `COMFY_URL`, `COMFY_ROOT`, `ZULA_COMFY_OUTPUT_DIR`. No secrets are needed.
ComfyUI has no authentication, so keep it on `127.0.0.1`.

## Known limits

- One GPU runs one job at a time; other jobs wait in ComfyUI's queue.
- Prompts should be English. Translate Hebrew upstream.
- No IPAdapter or upscale models are installed, so there are no workflows for them yet.
- Voice, dubbing and lip sync are not covered by this package.
