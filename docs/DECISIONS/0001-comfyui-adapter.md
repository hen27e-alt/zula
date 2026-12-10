# 0001: Local image and video generation through a ComfyUI adapter

- Status: accepted and implemented
- Date: 2026-12-10
- Scope: `packages/comfyui-adapter` (new). No existing file changes.

## Context

ZULA's image and video engines (`engines/image-engine`, `engines/video-engine`) use the adapter as their execution backend.
The development PC already runs a portable ComfyUI (0.18.2) on an RTX 3060 (12 GB) with models
for text-to-image (SD 1.5, SDXL), image editing (Qwen Image Edit 2509) and video (Wan 2.1 / 2.2).
The foundation spec asks for local generation where it fits, to keep API costs down, and for ComfyUI
to sit behind an adapter so the core is not tied to one provider.

## Decision

The Python package `zula_comfyui` is implemented and imported by the image and video FastAPI services. It:

1. Ships workflow templates (ComfyUI API graphs) with a declared contract: task, engine, quality,
   required models, and typed parameters with ranges. Callers never edit graphs.
2. Exposes `ComfyUIAdapter` whose responses use the shapes in `packages/contracts`:
   `health()` returns `HealthResponse` (`ok | degraded | down`), `capabilities()` returns
   `EngineCapabilities`, and jobs move through `pending | running | done | failed`.
3. Writes every result with a `job.json` beside it: workflow, effective parameters (including the
   seed actually used), model files, ComfyUI version, timings, SHA-256 of inputs and outputs, and a
   caller-supplied `context` (project, scene, character ids) for ZULA's data model.
4. Uses only the Python standard library, so engines can depend on it without conflicts.

`health()` checks each workflow's model files against the server, so an engine reports `degraded`
when some workflows cannot run instead of failing at generation time.

## Boundaries

- The adapter keeps job state in memory only. ZULA's worker owns durable queueing, persistence and
  retries across restarts; it stores the job id and polls `status()`. A restarted process can still
  look a job up by id through ComfyUI's history.
- `run()` retries only when ComfyUI is unreachable. Invalid parameters and failed executions are
  reported, not retried.
- ComfyUI has no authentication. It must listen on 127.0.0.1 and be reached only by engines on the
  same machine. The API and the web UI never call ComfyUI directly.
- Prompts are English for these models. Hebrew text should be translated upstream (story engine).

## Alternatives considered

- **Calling ComfyUI from the TypeScript API or worker.** Rejected: engines are Python services by
  design, and keeping ComfyUI behind the engines keeps the API provider-neutral.
- **A third-party ComfyUI client library.** Rejected: the API surface used is small (7 endpoints),
  and a dependency-free package is easier to vendor into every engine.
- **Hosted generation APIs only.** Kept as a future provider behind the same engine interface; the
  local path costs nothing per job.

## Consequences

- The image and video engines are thin FastAPI services over this adapter. Their worker integration submits jobs, polls status and collects artifacts asynchronously.
- New workflows are added as JSON files plus a `_params` contract, without code changes.
- Generation runs one job at a time on one GPU. Video jobs take minutes, so the worker must treat
  them as long-running background jobs.
