"""ZULA Image Engine — FastAPI wrapper over zula_comfyui adapter."""
from __future__ import annotations

import os
import time
import asyncio
import logging
from contextlib import asynccontextmanager
from typing import Any

from fastapi import FastAPI, HTTPException, BackgroundTasks
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from zula_comfyui import ComfyUIAdapter

log = logging.getLogger("zula.image-engine")

HOST = os.environ.get("ENGINE_HOST", "127.0.0.1")
PORT = int(os.environ.get("IMAGE_ENGINE_PORT", "8001"))
COMFY_URL = os.environ.get("COMFY_URL", "http://127.0.0.1:8188")

_adapter: ComfyUIAdapter | None = None
START = time.monotonic()


@asynccontextmanager
async def lifespan(app: FastAPI):
    global _adapter
    from zula_comfyui.client import ComfyClient
    _adapter = ComfyUIAdapter(client=ComfyClient(base_url=COMFY_URL))
    log.info("image-engine ready, ComfyUI=%s", COMFY_URL)
    yield


app = FastAPI(title="ZULA Image Engine", version="0.1.0", lifespan=lifespan)
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])


def _adapter_or_raise() -> ComfyUIAdapter:
    if _adapter is None:
        raise HTTPException(503, "Engine not ready")
    return _adapter


@app.get("/health")
def health():
    a = _adapter_or_raise()
    result = a.health("image")
    status_code = 200 if result["status"] in ("ok", "degraded") else 503
    from fastapi.responses import JSONResponse
    return JSONResponse(content=result, status_code=status_code)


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
    job = _adapter_or_raise().submit("image", req.input)
    return job


@app.get("/jobs/{job_id}")
def job_status(job_id: str):
    result = _adapter_or_raise().status(job_id)
    if result is None:
        raise HTTPException(404, "Job not found")
    return result


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("server:app", host=HOST, port=PORT, log_level="info")
