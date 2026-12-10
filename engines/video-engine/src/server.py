"""ZULA ENGINE — FastAPI wrapper over the ComfyUI adapter."""
from __future__ import annotations

import os
import time
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel

from zula_comfyui import ComfyUIAdapter
from zula_comfyui.client import ComfyClient

ENGINE_ID = "video"
HOST = os.environ.get("ENGINE_HOST", "127.0.0.1")
PORT = int(os.environ.get("VIDEO_ENGINE_PORT", "8002"))
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188")
INPUT_ROOT = Path(os.environ.get("ZULA_INPUT_DIR", "./data/inputs")).resolve()
INPUT_ROOT.mkdir(parents=True, exist_ok=True)

_adapter: ComfyUIAdapter | None = None
START = time.monotonic()


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _adapter
    _adapter = ComfyUIAdapter(client=ComfyClient(url=COMFY_URL))
    yield


app = FastAPI(title=f"ZOULA {ENGINE_ID.title()} Engine", version="0.1.0", lifespan=lifespan)


def adapter_or_raise() -> ComfyUIAdapter:
    if _adapter is None:
        raise HTTPException(503, "Engine not ready")
    return _adapter


@app.get("/health")
def health():
    result = adapter_or_raise().health(ENGINE_ID)
    from fastapi.responses import JSONResponse
    return JSONResponse(content=result, status_code=200 if result["status"] in ("ok", "degraded") else 503)


@app.get("/capabilities")
@app.get("/v1/capabilities")
def capabilities():
    return adapter_or_raise().capabilities(ENGINE_ID)


class ProcessRequest(BaseModel):
    engine: str = ENGINE_ID
    input: dict[str, Any]
    priority: str = "normal"


def _validated_images(images: dict[str, str]) -> dict[str, str]:
    safe: dict[str, str] = {}
    for name, raw_path in images.items():
        path = Path(raw_path).resolve(strict=True)
        if INPUT_ROOT not in path.parents or not path.is_file():
            raise HTTPException(400, f"Image '{name}' must be a file under the configured ZULA_INPUT_DIR.")
        safe[name] = str(path)
    return safe


@app.post("/process", status_code=202)
def process(req: ProcessRequest):
    if req.engine != ENGINE_ID:
        raise HTTPException(400, "Engine id mismatch")
    values = dict(req.input)
    task = values.pop("task", "text_to_video")
    images = values.pop("images", {})
    quality = values.pop("quality", None)
    context = values.pop("context", {})
    params = values.pop("params", None)
    if params is None:
        params = values
    elif values:
        params = {**values, **params}
    if not isinstance(task, str) or not isinstance(params, dict) or not isinstance(images, dict):
        raise HTTPException(400, "task, params and images have invalid types")
    try:
        return adapter_or_raise().submit(
            task,
            params=params,
            images=_validated_images(images),
            quality=quality,
            context=context,
        )
    except (ValueError, FileNotFoundError) as exc:
        raise HTTPException(400, str(exc)) from exc


@app.get("/jobs/{job_id}")
def job_status(job_id: str):
    try:
        return adapter_or_raise().status(job_id)
    except Exception as exc:
        raise HTTPException(502, "Unable to read ComfyUI job status") from exc


@app.get("/jobs/{job_id}/result")
def job_result(job_id: str):
    try:
        result = adapter_or_raise().result(job_id)
        if result.get("status") != "done":
            raise HTTPException(409, "Job is not complete")
        return result
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(502, "Unable to collect ComfyUI job result") from exc


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host=HOST, port=PORT, log_level="info")
