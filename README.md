# ZOULA — Creative & Drama Production Engine

ZOULA is an independent creative-production system for developing stories, characters, scenes and dialogue, with image/video generation routed through a local ComfyUI adapter. It can be orchestrated by NEXUS through a versioned HTTP engine contract.

ZOULA owns its repository, database, queue, workflows and runtime. NEXUS does not import ZOULA code or access its database directly.

## Current capability status

| Area | Status | Notes |
|---|---|---|
| Story / scene / character / dialogue | Implemented | FastAPI story engine; OpenAI or Gemini-compatible provider |
| Job API and durable queue | Implemented in this branch | Fastify API, SQLite persistence, Redis/BullMQ worker |
| NEXUS adapter | Implemented in this branch | Version 1.0, Bearer authentication, capability discovery, submit/status/cancel |
| Image generation / editing | Implemented behind ComfyUI | Workflow/model availability depends on the connected ComfyUI instance |
| Video generation | Implemented behind ComfyUI | WAN workflows; long-running jobs are polled by the worker |
| Voice / lip-sync / editing / quality | Placeholder only | Explicitly reports degraded and rejects generation with HTTP 501; do not treat as production-ready |
| Web workbench | Partial | Dashboard, campaigns/team, jobs, engines, and a Hebrew-first writers room; full screenplay/series bible/asset pipeline remains roadmap work |

Capabilities are reported dynamically where provider/model availability can be checked. A service responding to health does not imply every feature is available.

## Architecture

- `apps/web`: React PWA, Hebrew-first and RTL.
- `apps/api`: Fastify API, auth, rate limiting, SQLite job and studio persistence.
- `apps/worker`: BullMQ worker; dispatches jobs to independent engines.
- `engines/story-engine`: Python FastAPI story generation via OpenAI or Gemini.
- `engines/image-engine` / `engines/video-engine`: Python services backed by `packages/comfyui-adapter`.
- `packages/comfyui-adapter`: ComfyUI client, validated workflow templates, job tracking and artifact metadata.
- `engines/voice-engine`, `lipsync-engine`, `editing-engine`, `quality-engine`: declared extension points currently marked as placeholders.

## Local development

Requirements:
- Node.js 22.5+
- pnpm 9+
- Python 3.11+
- Redis 7+ for background jobs
- ComfyUI only for image/video workflows

Install and build:

```bash
corepack enable
pnpm install --frozen-lockfile
pnpm -r build
pnpm -r test
```

Story engine:

```bash
cd engines/story-engine
python -m venv .venv
# Windows: .venv\\Scripts\\activate
# macOS/Linux: source .venv/bin/activate
pip install -e ".[dev]"
pytest -q
uvicorn zoula_engine.main:app --host 127.0.0.1 --port 8000
```

Start Redis, then run the API, worker and web app in separate terminals:

```bash
pnpm --filter @zula/api dev
pnpm --filter @zula/worker dev
pnpm --filter @zula/web dev
```

Copy `.env.example` to `.env`. Set `ZULA_API_SECRET` to a random value of at least 32 characters. Set `ZOULA_PROVIDER` and the matching `OPENAI_API_KEY` or `GEMINI_API_KEY`. The API persists data to `./data/zula.db` by default.

## Docker Compose

```bash
cp .env.example .env
# Edit .env: set strong ZULA_API_SECRET and provider credentials.
docker compose up --build -d
```

Local endpoints:
- Web: http://127.0.0.1:5200
- API: http://127.0.0.1:4100/health
- Story engine (host-published): http://127.0.0.1:8000/health

The API and web ports are bound to loopback. Do not publish engine ports or Redis to an untrusted network.

### ComfyUI

Image/video engines use the external ComfyUI service configured by `COMFY_URL`. When the engines run in Docker on Windows, the default is `http://host.docker.internal:8188`. The ComfyUI process must be reachable from Docker; if it is bound only to host loopback, configure a secure host-side bridge or run the engines on the host. Do not expose an unauthenticated ComfyUI endpoint to the public internet.

Input image files must be placed under `ZULA_INPUT_DIR` (Docker default: `/data/inputs`). API requests cannot read arbitrary host paths.

## NEXUS Engine Adapter v1.0

Configure the same random value as `NEXUS_ENGINE_SECRET_ZOULA` in ZULA and in the NEXUS SERVER environment. Configure the NEXUS engine record:

- Engine ID: `zoula`
- API base URL: `http://127.0.0.1:4100` when NEXUS SERVER and ZULA run on the same host
- Secret variable in NEXUS SERVER: `NEXUS_ENGINE_SECRET_ZOULA`
- Adapter version: `1.0`

Endpoints:
- `GET /health`
- `GET /capabilities`
- `POST /jobs`
- `GET /jobs/{id}`
- `GET /jobs/{id}/result`
- `DELETE /jobs/{id}` (queued jobs only)

Every adapter request except health must include `Authorization: Bearer ...` and `X-Nexus-API-Version: 1.0`.

Supported NEXUS job types:
- `creative.story`
- `creative.scene`
- `creative.character`
- `creative.dialogue`

NEXUS integration is staged independently from ZOULA deployment. Do not mark the engine active in NEXUS until the API is running, the shared secret is configured, and a live health/capability/job round-trip succeeds.

## Security and operations

- Never commit `.env`, provider keys, NEXUS secrets, generated media, or database files.
- Production API startup fails unless `ZULA_API_SECRET` is at least 32 characters.
- Browser UI requests are accepted only from configured local UI origins; service-to-service calls use Bearer tokens.
- ComfyUI is unauthenticated by default and must remain on a trusted local/private network.
- Queue cancellation is supported only before a worker claims the job.
- Run CI and a live provider/ComfyUI integration test before promoting a release.
