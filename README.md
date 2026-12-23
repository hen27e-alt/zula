# ZOULA — Creative & Drama Production Engine

ZOULA is an independent creative-production system for developing stories, characters, scenes and dialogue, with image/video generation routed through a local ComfyUI adapter. It can be orchestrated by NEXUS through a versioned HTTP engine contract.

ZOULA owns its repository, database, queue, workflows and runtime. NEXUS does not import ZOULA code or access its database directly.

## Current capability status

| Area | Status | Notes |
|---|---|---|
| Structured creative engine | Implemented foundation | Typed story, logline, synopsis, treatment, outline, beat sheet, character, scene, dialogue, series bible, screenplay, story review and continuity review outputs |
| Creative projects/documents | Implemented foundation | Authenticated workspace projects, immutable document versions and draft-context retrieval |
| Production job orchestration | Implemented foundation | SQLite idempotency, transactional outbox, BullMQ dispatch, attempts, hashed leases, heartbeat, fencing and expired-lease recovery |
| Story production vertical slice | Implemented | Story Studio submits a production job, worker calls the Story Engine, validates structured output and saves it as a project document version |
| Image/video generation | Existing ComfyUI adapters | Existing image/video workflows are available, but production-job artifact registration and validation are not yet integrated end-to-end |
| Voice / lip-sync / editing / quality | Placeholder only | Explicitly reports degraded and rejects production jobs with HTTP 501; do not treat as production-ready |
| Browser identity | Implemented foundation | One-time local owner bootstrap, scrypt password hashing, HttpOnly session cookie and CSRF protection |
| Client-facing multi-user workspace | Not ready | Invitations, SSO/MFA, full RBAC and workspace scoping of legacy Studio routes remain unfinished |
| Web workbench | Partial | Hebrew-first writers room, project selection, story generation and production job center; full screenplay, asset and post-production workspaces remain roadmap items |

Passing CI proves builds and automated tests. It does not prove live provider, ComfyUI, GPU, Lip-Sync or production deployment quality.
## Architecture

- `apps/web`: React PWA, Hebrew-first and RTL.
- `apps/api`: Fastify API, local session auth, workspace/project APIs, SQLite migrations, production-job orchestration, transactional outbox and path-safe local artifact storage.
- `apps/worker`: BullMQ worker; handles legacy jobs and leased production-job attempts with heartbeat/fencing callbacks.
- `engines/story-engine`: Python FastAPI structured creative generation/review via OpenAI or Gemini.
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

Copy `.env.example` to `.env`. Set three independent random values: `ZULA_API_SECRET`, `ZULA_WORKER_SECRET` and the one-time `ZULA_BOOTSTRAP_TOKEN`. Set `ZOULA_PROVIDER` and the matching `OPENAI_API_KEY` or `GEMINI_API_KEY`. See `docs/LOCAL_SETUP.md` for first-owner setup. The API persists data to `./data/zula.db` by default.

## Docker Compose

```bash
cp .env.example .env
# Edit .env: set independent strong API/worker/bootstrap secrets and provider credentials.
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

- Never commit .env, provider keys, NEXUS secrets, generated media, or database files.
- Production API startup requires independent ZULA_API_SECRET and ZULA_WORKER_SECRET values of at least 32 characters.
- Browser login uses an HttpOnly SameSite session cookie and CSRF header; project/document APIs enforce active workspace membership.
- Remove ZULA_BOOTSTRAP_TOKEN from .env after creating the first owner.
- Worker lease tokens are hashed at rest; stale worker callbacks are rejected by lease token and epoch.
- Provider outcomes that may have been billed but whose response was lost are not automatically retried.
- ComfyUI is unauthenticated by default and must remain on a trusted local/private network.
- Legacy Studio campaign/member/task/asset routes are not yet ready for untrusted multi-user/client access.
- Media production jobs require ready registered artifacts; the upload/registration path is still under development.
- Run CI and a live provider/ComfyUI/GPU integration test before promoting a release.
- See docs/CLAUDE_HANDOFF.md for implementation boundaries and the next engineering tasks.
