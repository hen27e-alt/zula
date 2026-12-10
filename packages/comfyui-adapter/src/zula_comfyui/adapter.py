"""ComfyUI adapter for ZULA's image and video engines.

Responses follow packages/contracts (TypeScript):
  health()       -> HealthResponse  {status: ok|degraded|down, version, engine, uptime, checked_at} + details
  capabilities() -> EngineCapabilities {engine, version, features, languages} + provider, workflows
  submit()/status()/wait() -> Job {id, engine, status: pending|running|done|failed, input, output?, error?,
                                   created_at, updated_at}

The adapter keeps job bookkeeping in memory only. Durable queueing, retries across restarts and
persistence belong to ZULA's worker; it should store the returned job id and call status()/result().
"""
from __future__ import annotations

import datetime as dt
import hashlib
import json
import logging
import os
import time

from . import __version__
from .client import ComfyClient, ComfyError, ComfyUnavailable
from .workflows import Workflow, WorkflowError, load_all

log = logging.getLogger("zula.comfyui")

LANGUAGES = ["en"]  # these models follow English prompts; translate Hebrew upstream (story engine)
QUALITY_ORDER = {"draft": 0, "standard": 1, "high": 2}
VIDEO_EXT = (".mp4", ".webm", ".mov", ".gif")


def _now() -> str:
    return dt.datetime.now(dt.timezone.utc).isoformat(timespec="seconds")


def _sha256(path: str) -> str:
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 20), b""):
            h.update(chunk)
    return h.hexdigest()


def _public(job: dict) -> dict:
    return {k: v for k, v in job.items() if not k.startswith("_")}


class ComfyUIAdapter:
    provider = "comfyui"

    def __init__(self, client: ComfyClient | None = None, workflows: dict[str, Workflow] | None = None,
                 output_dir: str | None = None):
        self.client = client or ComfyClient()
        self.workflows = workflows if workflows is not None else load_all()
        self.output_dir = output_dir or os.environ.get("ZULA_COMFY_OUTPUT_DIR") or os.path.abspath("comfy_outputs")
        self.started = time.monotonic()
        self._jobs: dict[str, dict] = {}

    # ---- discovery -------------------------------------------------------
    def missing_models(self) -> dict[str, list[str]]:
        """Workflow id -> required model files the server does not have."""
        listing: dict[str, set] = {}
        out = {}
        for wf in self.workflows.values():
            missing = []
            for folder, name in wf.required_models:
                if folder not in listing:
                    try:
                        listing[folder] = set(self.client.models(folder))
                    except ComfyUnavailable:
                        raise
                    except ComfyError:
                        listing[folder] = set()
                if name not in listing[folder]:
                    missing.append(f"{folder}/{name}")
            out[wf.id] = missing
        return out

    def _engine_workflows(self, engine: str | None):
        return [w for w in self.workflows.values() if engine is None or w.engine == engine]

    def health(self, engine: str | None = None) -> dict:
        base = {"version": __version__, "engine": engine or "comfyui",
                "uptime": int(time.monotonic() - self.started), "checked_at": _now()}
        try:
            stats = self.client.stats()
            missing = self.missing_models()
        except ComfyError as e:
            return {**base, "status": "down", "details": {"provider": self.provider, "error": str(e)}}
        wfs = self._engine_workflows(engine)
        runnable = [w.id for w in wfs if not missing[w.id]]
        status = "ok" if wfs and len(runnable) == len(wfs) else ("degraded" if runnable else "down")
        dev = (stats.get("devices") or [{}])[0]
        return {**base, "status": status, "details": {
            "provider": self.provider,
            "url": self.client.url,
            "comfyui_version": stats.get("system", {}).get("comfyui_version"),
            "device": dev.get("name"),
            "vram_total_mb": int(dev.get("vram_total", 0) / 2**20),
            "vram_free_mb": int(dev.get("vram_free", 0) / 2**20),
            "workflows": {w.id: {"runnable": not missing[w.id], "missing_models": missing[w.id]} for w in wfs},
        }}

    def capabilities(self, engine: str) -> dict:
        try:
            missing = self.missing_models()
        except ComfyError:
            missing = {w: ["ComfyUI unreachable"] for w in self.workflows}
        wfs = self._engine_workflows(engine)
        features = sorted({t for w in wfs if not missing[w.id] for t in w.tasks})
        return {"engine": engine, "version": __version__, "features": features, "languages": LANGUAGES,
                "provider": self.provider,
                "workflows": [{**w.describe(), "runnable": not missing[w.id]} for w in wfs]}

    def choose_workflow(self, task: str, quality: str | None = None) -> Workflow:
        cands = [w for w in self.workflows.values() if task in w.tasks]
        if not cands:
            raise WorkflowError(f"no workflow for task '{task}'")
        if quality:
            exact = [w for w in cands if w.meta.get("quality") == quality]
            if exact:
                return exact[0]
        return max(cands, key=lambda w: QUALITY_ORDER.get(w.meta.get("quality"), 1))

    # ---- jobs ------------------------------------------------------------
    def submit(self, task: str | None = None, *, workflow: str | None = None, params: dict | None = None,
               images: dict[str, str] | None = None, quality: str | None = None,
               context: dict | None = None) -> dict:
        """Queue a job. images maps image parameter names to local file paths.
        context is stored with the results (e.g. project_id, scene_id, character_id)."""
        if workflow:
            if workflow not in self.workflows:
                raise WorkflowError(f"unknown workflow '{workflow}'")
            wf = self.workflows[workflow]
        elif task:
            wf = self.choose_workflow(task, quality)
        else:
            raise WorkflowError("give a task or a workflow id")
        values = dict(params or {})
        for name in images or {}:
            if name not in wf.image_params():
                raise WorkflowError(f"{wf.id} has no image parameter '{name}'; has {wf.image_params()}")
        wf.build({**values, **{n: "check.png" for n in images or {}}})  # validate before uploading
        uploaded = {}
        for name, path in (images or {}).items():
            uploaded[name] = {"file": os.path.basename(path), "sha256": _sha256(path)}
            values[name] = self.client.upload_image(path)
        graph, effective = wf.build(values)
        prompt_id = self.client.submit(graph)
        now = _now()
        job = {"id": prompt_id, "engine": wf.engine, "status": "pending",
               "input": {"task": task or wf.task, "workflow": wf.id, "params": effective,
                         "images": uploaded, "context": context or {}},
               "created_at": now, "updated_at": now}
        self._jobs[prompt_id] = job
        log.info("submitted job %s workflow=%s", prompt_id, wf.id)
        return _public(job)

    def _job(self, job_id: str) -> dict:
        if job_id not in self._jobs:
            now = _now()
            self._jobs[job_id] = {"id": job_id, "engine": None, "status": "pending", "input": {},
                                  "created_at": now, "updated_at": now}
        return self._jobs[job_id]

    def status(self, job_id: str) -> dict:
        job = self._job(job_id)
        if job["status"] in ("done", "failed"):
            return _public(job)
        entry = self.client.history(job_id)
        if entry is not None:
            st = entry.get("status", {})
            if st.get("status_str") == "error":
                errs = [m[1] for m in st.get("messages", []) if m[0] == "execution_error"]
                e = errs[0] if errs else {}
                job.update(status="failed", error=(f"{e.get('node_type', 'node')} {e.get('node_id', '')}: "
                                                   f"{str(e.get('exception_message', 'execution error')).strip()}"))
            else:
                job.update(status="done", _history=entry)
        else:
            q = self.client.queue()
            if any(item[1] == job_id for item in q.get("queue_running", [])):
                job["status"] = "running"
            elif any(item[1] == job_id for item in q.get("queue_pending", [])):
                job["status"] = "pending"
            else:
                job.update(status="failed", error="job not found in ComfyUI (server restarted or job deleted)")
        job["updated_at"] = _now()
        return _public(job)

    def wait(self, job_id: str, timeout: float = 3600, poll: float = 2.0) -> dict:
        deadline = time.time() + timeout
        while True:
            job = self.status(job_id)
            if job["status"] in ("done", "failed"):
                return job
            if time.time() > deadline:
                raise TimeoutError(f"job {job_id} still {job['status']} after {timeout:.0f}s")
            time.sleep(poll)

    def result(self, job_id: str, output_dir: str | None = None) -> dict:
        """Download a finished job's files and write job.json beside them. Returns the Job with output."""
        self.status(job_id)
        job = self._jobs[job_id]
        if job["status"] != "done":
            raise ComfyError(f"job {job_id} is {job['status']}: {job.get('error', '')}")
        if "output" in job:
            return _public(job)
        entry = job["_history"]
        folder = os.path.join(output_dir or self.output_dir, job_id)
        os.makedirs(folder, exist_ok=True)
        artifacts = []
        for out in entry.get("outputs", {}).values():
            for key in ("images", "gifs", "videos", "audio"):
                for ref in out.get(key, []):
                    if ref.get("type") == "temp":
                        continue
                    path = os.path.join(folder, os.path.basename(ref["filename"]))
                    with open(path, "wb") as fh:
                        fh.write(self.client.download(ref))
                    kind = "video" if path.lower().endswith(VIDEO_EXT) else "image"
                    artifacts.append({"file": path, "kind": kind, "bytes": os.path.getsize(path),
                                      "sha256": _sha256(path)})
        msgs = {m[0]: m[1] for m in entry.get("status", {}).get("messages", [])}
        t0 = msgs.get("execution_start", {}).get("timestamp")
        t1 = msgs.get("execution_success", {}).get("timestamp")
        wf = self.workflows.get(job["input"].get("workflow"))
        try:
            comfy_version = self.client.stats()["system"]["comfyui_version"]
        except (ComfyError, KeyError):
            comfy_version = None
        record = {"job_id": job_id, "provider": self.provider, "comfyui_version": comfy_version,
                  "adapter_version": __version__, "engine": job["engine"], **job["input"],
                  "models": [f"{f}/{n}" for f, n in wf.required_models] if wf else [],
                  "created_at": job["created_at"], "finished_at": _now(),
                  "duration_s": round((t1 - t0) / 1000, 1) if t0 and t1 else None,
                  "artifacts": [{**a, "file": os.path.basename(a["file"])} for a in artifacts]}
        meta_path = os.path.join(folder, "job.json")
        with open(meta_path, "w", encoding="utf-8") as fh:
            json.dump(record, fh, indent=2, ensure_ascii=False)
        job["output"] = {"artifacts": artifacts, "metadata": meta_path, "duration_s": record["duration_s"]}
        job["updated_at"] = _now()
        return _public(job)

    def cancel(self, job_id: str) -> dict:
        job = self.status(job_id)
        if job["status"] == "pending":
            self.client.delete_pending(job_id)
        elif job["status"] == "running":
            self.client.interrupt()
        else:
            return job
        self._jobs[job_id].update(status="failed", error="cancelled", updated_at=_now())
        return _public(self._jobs[job_id])

    def run(self, task: str | None = None, *, retries: int = 1, timeout: float = 3600,
            output_dir: str | None = None, **kwargs) -> dict:
        """Submit, wait and collect in one call. Retries only when ComfyUI is unreachable;
        invalid parameters and failed executions are returned or raised, never retried."""
        for attempt in range(retries + 1):
            try:
                job = self.submit(task, **kwargs)
                job = self.wait(job["id"], timeout=timeout)
                return self.result(job["id"], output_dir) if job["status"] == "done" else job
            except ComfyUnavailable:
                if attempt == retries:
                    raise
                log.warning("ComfyUI unreachable, retrying (%d/%d)", attempt + 1, retries)
                time.sleep(5 * (attempt + 1))
