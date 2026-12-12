"""ZULA Image Engine — FastAPI wrapper over zula_comfyui adapter."""
from __future__ import annotations

import datetime as dt
import logging
import os
import time
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

log = logging.getLogger("zula.image-engine")

HOST = os.environ.get("ENGINE_HOST", "127.0.0.1")
PORT = int(os.environ.get("IMAGE_ENGINE_PORT", "8001"))
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188")

_adapter = None
START = time.monotonic()


def _now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _adapter
    try:
        from zula_comfyui import ComfyUIAdapter
        from zula_comfyui.client import ComfyClient
        _adapter = ComfyUIAdapter(client=ComfyClient(url=COMFY_URL))
        log.info("image-engine ready, ComfyUI=%s", COMFY_URL)
    except ImportError:
        log.warning("zula_comfyui not installed — running in stub mode")
    yield


app = FastAPI(title="ZULA Image Engine", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def _adapter_or_raise():
    if _adapter is None:
        raise HTTPException(503, "Engine not ready — install zula_comfyui and restart")
    return _adapter


@app.get("/health")
def health():
    if _adapter is None:
        return JSONResponse({"status": "down", "version": "0.1.0", "engine": "image",
                             "uptime": int(time.monotonic() - START), "checked_at": _now(),
                             "details": {"error": "zula_comfyui not installed"}}, status_code=503)
    result = _adapter.health("image")
    code = 200 if result["status"] in ("ok", "degraded") else 503
    return JSONResponse(content=result, status_code=code)


@app.get("/capabilities")
@app.get("/v1/capabilities")
def capabilities():
    return _adapter_or_raise().capabilities("image")


class ProcessRequest(BaseModel):
    engine: str = "image"
    input: dict[str, Any]
    priority: str = "normal"


@app.post("/process", status_code=202)
def process(req: ProcessRequest):
    adapter = _adapter_or_raise()
    task = req.input.get("task", "text_to_image")
    params = {k: v for k, v in req.input.items() if k not in ("task", "quality")}
    images = {}
    for key in ("image", "ref2", "ref3"):
        if key in params and isinstance(params[key], str):
            images[key] = params.pop(key)
    job = adapter.submit(task, params=params, images=images or None,
                         quality=req.input.get("quality"),
                         context={"priority": req.priority})
    return job


@app.get("/jobs/{job_id}")
def job_status(job_id: str):
    result = _adapter_or_raise().status(job_id)
    if result is None:
        raise HTTPException(404, "Job not found")
    return result


@app.delete("/jobs/{job_id}")
def cancel_job(job_id: str):
    return _adapter_or_raise().cancel(job_id)


if __name__ == "__main__":
    import uvicorn
    logging.basicConfig(level=logging.INFO)
    uvicorn.run("server:app", host=HOST, port=PORT, log_level="info")
