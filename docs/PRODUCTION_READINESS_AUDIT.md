# ZOULA Production Readiness Audit

**Date:** 2026-12-10  
**Working branch:** `fix/zula-production-readiness`  
**Target:** `main`  
**Related NEXUS branch:** `feature/zoula-engine-integration`

## Executive summary

The repository contained a substantial foundation branch, but the default `main` branch did not yet include that work. The foundation CI passed, but the test suite did not exercise the real API → queue → worker → engine path. A static integration review found several runtime defects that were not caught by the existing tests.

This branch brings the foundation forward and closes the most important orchestration and NEXUS integration gaps. It does not claim that every planned engine is complete or that the stack has been deployed to the owner's PC.

## Findings and fixes

| Finding | Change |
|---|---|
| API created job records but did not enqueue them | API now enqueues to Redis/BullMQ and returns 503 when the queue is unavailable |
| Worker Redis connection used a URL-shaped options object | Worker now parses Redis URL into explicit host/port/auth/TLS options |
| Worker callback requests did not authenticate | Worker now sends the ZULA API Bearer token and logs rejected callbacks |
| Worker could falsely mark placeholder responses as completed | Placeholder engines return 501; worker treats non-2xx as failure |
| Story engine did not match worker's generic `/process` protocol | Worker dispatches directly to `/v1/generations` |
| ComfyUI image/video services passed the wrong client constructor parameter and adapter arguments | Fixed `ComfyClient(url=...)` and keyword-only submit arguments |
| Image/video jobs are asynchronous | Worker polls status and collects result artifacts before marking completion |
| Image requests could reference arbitrary local file paths | Image paths are constrained under `ZULA_INPUT_DIR` |
| NEXUS had a reserved ZOULA slot but no matching engine contract in ZULA | Added NEXUS Engine Adapter v1.0 endpoints and API-version enforcement |
| NEXUS Next.js adapter and NEXUS SERVER adapter send slightly different submit metadata | ZULA accepts both `correlationId` and `nexusJobId` forms |
| Job deletion could leave a queued BullMQ job running after its DB record was removed | Pending jobs are removed from the queue before deletion; running jobs return 409 |
| Production auth could be left open by omitting the secret | Production API startup requires a strong `ZULA_API_SECRET`; NEXUS uses its separate shared Bearer secret |
| Local SQLite default was in-memory | Default changed to persistent `./data/zula.db` with WAL mode |
| Docker Compose referenced missing Dockerfiles and omitted the web service | Added Dockerfiles, Nginx same-origin proxy and web service |
| Worker container defaulted to localhost engine URLs | Compose now supplies Docker service DNS URLs to worker and API |
| Placeholder services advertised unsupported features and fake jobs | They report degraded, expose no claimed features and return 501 |

## Engine status

### Implemented in the current scope
- Story, scene, character and dialogue generation through OpenAI or Gemini-compatible API.
- SQLite job persistence and Redis/BullMQ queue dispatch.
- Worker callbacks and status/result persistence.
- NEXUS Engine Adapter v1.0 submit/status/result/queued-cancel contract.
- ComfyUI image and video wrappers with asynchronous job polling and artifact collection.
- Hebrew-first writers-room screen in the web UI.

### Not production-complete
- Voice / Hebrew TTS.
- Lip-sync.
- Editing / FFmpeg production pipeline.
- Quality-control and continuity review.
- Full screenplay/series-bible editor, asset browser, approvals and version history.
- Multi-user identity, roles and audit-grade authorization.
- Live provider + ComfyUI end-to-end tests on the target Windows/GPU machine.
- Backup/restore and operational recovery drills.

The voice, lip-sync, editing and quality processes are intentionally labelled placeholders and reject generation with HTTP 501.

## NEXUS integration contract

ZOULA exposes:
- `GET /health`
- `GET /capabilities`
- `POST /jobs`
- `GET /jobs/{id}`
- `GET /jobs/{id}/result`
- `DELETE /jobs/{id}` for queued jobs only

All adapter requests except health require:
- `Authorization: Bearer <NEXUS_ENGINE_SECRET_ZOULA>`
- `X-Nexus-API-Version: 1.0`

The NEXUS registry entry is prepared as `planned` / `unconfigured`. It must not be marked active until both services have the same generated secret configured and a live round-trip succeeds.

## Verification

- Existing foundation TypeScript build/test and Python story-engine tests had passed before this hardening work.
- The hardening branch has added API adapter tests, updated engine status tests, and CI is being rerun after the latest worker/Compose changes.
- A successful TypeScript build alone is not proof of Docker image build, live Redis operation, provider connectivity, ComfyUI workflow execution, or NEXUS end-to-end operation.

## Release boundary

No deployment has been performed from GitHub. No provider secret, ComfyUI secret, Firebase credential, or NEXUS shared secret is committed. No production NEXUS engine has been activated by this branch.
