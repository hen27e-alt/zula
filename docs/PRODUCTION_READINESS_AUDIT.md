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

- GitHub Actions run `48620485013` completed successfully on commit `8ecbac8ed1b3b34bbd25ca651810fca0d53d9a57`.
- The successful run includes pnpm frozen install, workspace build and tests, Python story-engine tests, image/video wrapper tests, Docker Compose validation, and builds for all Compose service images.
- pnpm is pinned to `10.34.9`; the workspace enforces a 24-hour minimum package release age, with a documented exception for the data-only `electron-to-chromium` package.
- CI success does not prove live Redis operation, provider connectivity, ComfyUI workflow execution on the target GPU, or a NEXUS end-to-end job round-trip.

## Release boundary

No deployment has been performed from GitHub. No provider secret, ComfyUI secret, Firebase credential, or NEXUS shared secret is committed. No production NEXUS engine has been activated by this branch.


## Follow-up implementation status — build/zoula-quality-first

The original audit above is a snapshot of the earlier repository state. The quality-first foundation branch adds a local owner/session authentication flow, workspace-scoped project and creative-document APIs, immutable document versions, a path-safe local artifact storage provider, a separate durable production-job path with outbox dispatch and leased worker attempts, and structured Story Engine documents with continuity/story review.

The branch also adds a real SQLite integration check to CI. This proves the SQLite identity/project/document/job foundation against an actual in-memory SQLite database; it does not prove live external provider, ComfyUI, GPU, Lip-Sync or client-facing multi-user readiness.

Remaining production blockers are documented in docs/SECURITY.md and docs/CLAUDE_HANDOFF.md. In particular: media artifact upload/registration is not complete, Voice/Lip-Sync/Editing/Quality remain stubs, legacy Studio records are not fully workspace-scoped, and local provider/GPU E2E validation remains outstanding.
