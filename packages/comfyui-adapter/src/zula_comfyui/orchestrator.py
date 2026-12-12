"""ZULA Video Orchestrator — smart job routing.

Routing logic:
  text tasks (story, scene, dialogue, script, character)
      → story-engine (Groq free API or other LLM)
  image tasks (text_to_image, image_edit, upscale)
      → image-engine → ComfyUI
  video tasks (text_to_video, image_to_video, image_animation, frame_interpolation)
      → video-engine → ComfyUI
  multi-step pipeline (production)
      → story → image → video, chained automatically

Groq free-tier models (no cost):
  llama-3.3-70b-versatile, gemma2-9b-it, llama-3.1-8b-instant
"""
from __future__ import annotations

import datetime as dt
import logging
import os
import uuid
from typing import Any

log = logging.getLogger("zula.orchestrator")

STORY_TASKS = {"story", "scene", "dialogue", "character", "script", "text", "translate",
               "summarize", "describe", "caption", "subtitle"}
IMAGE_TASKS = {"text_to_image", "image_edit", "upscale", "inpaint", "style_transfer",
               "character_consistency"}
VIDEO_TASKS = {"text_to_video", "image_to_video", "image_animation", "frame_interpolation",
               "video_enhancement", "video_upscale"}
PRODUCTION_TASKS = {"production", "commercial", "music_video", "social_media", "cinematic"}

STORY_ENGINE_URL = os.environ.get("STORY_ENGINE_URL", "http://127.0.0.1:8000")
IMAGE_ENGINE_URL = os.environ.get("IMAGE_ENGINE_URL", "http://127.0.0.1:8001")
VIDEO_ENGINE_URL = os.environ.get("VIDEO_ENGINE_URL", "http://127.0.0.1:8002")


def _now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def route_task(task: str) -> str:
    """Return which engine should handle a given task."""
    task = task.lower().strip()
    if task in STORY_TASKS:
        return "story"
    if task in IMAGE_TASKS:
        return "image"
    if task in VIDEO_TASKS:
        return "video"
    if task in PRODUCTION_TASKS:
        return "production"
    # heuristics
    if any(k in task for k in ("video", "animate", "motion", "film", "interpolat")):
        return "video"
    if any(k in task for k in ("image", "photo", "picture", "draw", "paint", "render")):
        return "image"
    return "story"


def engine_url(engine: str) -> str:
    return {"story": STORY_ENGINE_URL, "image": IMAGE_ENGINE_URL, "video": VIDEO_ENGINE_URL}.get(engine, VIDEO_ENGINE_URL)


class ProductionPipeline:
    """Multi-step pipeline: brief → script → keyframe → video."""

    def __init__(self, adapter=None):
        self._adapter = adapter
        self._jobs: dict[str, dict] = {}

    def _make_id(self) -> str:
        return str(uuid.uuid4())

    def submit_production(self, brief: str, style: str = "cinematic",
                          language: str = "Hebrew", context: dict | None = None) -> dict:
        """Submit a full production job. Returns immediately with a pipeline job id.

        Steps:
          1. story-engine: generate scene description + image prompt from brief
          2. image-engine: generate keyframe image from prompt
          3. video-engine: animate keyframe into video clip
        """
        job_id = self._make_id()
        now = _now()
        job = {
            "id": job_id,
            "type": "production",
            "status": "pending",
            "steps": [
                {"step": 1, "engine": "story", "task": "scene", "status": "pending",
                 "input": {"brief": brief, "style": style, "language": language}},
                {"step": 2, "engine": "image", "task": "text_to_image", "status": "waiting",
                 "input": {"quality": "high"}},
                {"step": 3, "engine": "video", "task": "image_to_video", "status": "waiting",
                 "input": {"quality": "standard"}},
            ],
            "context": context or {},
            "created_at": now,
            "updated_at": now,
        }
        self._jobs[job_id] = job
        log.info("production pipeline submitted id=%s", job_id)
        return {k: v for k, v in job.items() if k != "_internal"}

    def status(self, job_id: str) -> dict | None:
        return self._jobs.get(job_id)

    def describe_routing(self) -> dict:
        """Return the routing table for UI display."""
        return {
            "story_tasks": sorted(STORY_TASKS),
            "image_tasks": sorted(IMAGE_TASKS),
            "video_tasks": sorted(VIDEO_TASKS),
            "production_tasks": sorted(PRODUCTION_TASKS),
            "engines": {
                "story": {"url": STORY_ENGINE_URL, "provider": "groq (free)", "model": "llama-3.3-70b-versatile"},
                "image": {"url": IMAGE_ENGINE_URL, "provider": "comfyui", "note": "ComfyUI required"},
                "video": {"url": VIDEO_ENGINE_URL, "provider": "comfyui", "note": "ComfyUI + WanVideo/AnimateDiff required"},
            }
        }


_pipeline = ProductionPipeline()


def get_pipeline() -> ProductionPipeline:
    return _pipeline
