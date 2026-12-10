# ZOULA — Architecture

## Product boundary

ZOULA is an independent AI creative and drama-production engine for stories, characters, scenes, dialogue, image generation and video generation. It owns its source repository, runtime, SQLite database, Redis queue, workers, workflows and release lifecycle.

NEXUS is an external control plane. It communicates with ZOULA only through the versioned Engine Adapter HTTP contract. NEXUS must not import ZOULA packages or read its database directly.

## Services

- `apps/web`: React RTL PWA.
- `apps/api`: Fastify API, authentication, rate limiting, SQLite persistence and NEXUS adapter.
- `apps/worker`: BullMQ worker that dispatches durable jobs to engines.
- `engines/story-engine`: Python FastAPI, OpenAI/Gemini text generation.
- `engines/image-engine` / `engines/video-engine`: FastAPI wrappers over the ComfyUI adapter.
- `engines/voice-engine`, `lipsync-engine`, `editing-engine`, `quality-engine`: extension placeholders, explicitly degraded until implemented.
- `packages/contracts`: shared TypeScript contracts.
- `packages/comfyui-adapter`: workflow-aware ComfyUI client and artifact collector.

## Job flow

1. A client submits a job to `POST /api/v1/jobs` or NEXUS submits to `POST /jobs`.
2. API validates and persists the job in SQLite.
3. API enqueues the job in Redis/BullMQ.
4. Worker claims the job and updates its state through the authenticated API.
5. Worker calls the selected engine. Story generation is a direct request/response operation. ComfyUI image/video work is asynchronous and polled until complete.
6. API stores the output/error and emits job events.
7. Clients read the result from `GET /api/v1/jobs/:id`; NEXUS reads `GET /jobs/:id` and `GET /jobs/:id/result`.

## Trust boundaries

| Boundary | Authentication |
|---|---|
| Browser UI → API | Same-origin local UI origin allowlist |
| NEXUS SERVER → ZOULA adapter | Bearer `NEXUS_ENGINE_SECRET_ZOULA` + API version 1.0 |
| Worker → API callbacks | Bearer `ZULA_API_SECRET` |
| Worker → engines | Private Docker/local network |
| Engines → providers | Server-side provider API keys |
| Image/video engines → ComfyUI | Private trusted host/network; ComfyUI has no built-in auth |

## Persistence

- SQLite is the system of record for jobs, campaigns, members, tasks and assets.
- Redis/BullMQ is the dispatch queue, not the permanent business record.
- ComfyUI artifacts and job metadata are written to the configured output directory.
- Database and output folders must be mounted to persistent storage in deployment.

## Current implementation boundary

Story/scene/character/dialogue, job orchestration and ComfyUI-backed image/video are implemented. Voice, lip-sync, editing and quality services remain placeholders and must report degraded health and reject work with HTTP 501. A healthy placeholder process is not a supported production capability.
