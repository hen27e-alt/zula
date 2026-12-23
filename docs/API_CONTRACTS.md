# ZOULA — API Contracts

## Internal API

Base URL: `http://127.0.0.1:4100`

All routes except `/health` require a valid local UI origin or Bearer service token.

### Jobs

- `GET /api/v1/jobs` — list jobs.
- `POST /api/v1/jobs` — validate, persist and enqueue a job; returns 202.
- `GET /api/v1/jobs/:id` — read job and output.
- `PATCH /api/v1/jobs/:id/status` — authenticated worker callback.
- `DELETE /api/v1/jobs/:id` — deletes completed/failed jobs; pending jobs are removed from the queue first; running jobs return 409.

A job request uses `{ engine, input, priority? }`. Job statuses are `pending | running | done | failed | cancelled`.

### Engines

- `GET /api/v1/engines`
- `GET /api/v1/engines/status`
- `GET /api/v1/engines/:id/capabilities`
- `GET /api/v1/engines/:id/health`

Placeholder engines report degraded and expose no supported features.

## NEXUS Engine Adapter v1.0

Base URL: `http://127.0.0.1:4100`

Every request includes:
```
Authorization: Bearer <NEXUS_ENGINE_SECRET_ZOULA>
X-Nexus-API-Version: 1.0
X-Nexus-Request-Id: <uuid>
```

Endpoints:

- `GET /health` — public health response.
- `GET /capabilities` — `{ engineId: "zoula", version, capabilities: [...] }`.
- `POST /jobs` — accepts `{ jobType, payload, nexusJobId? , correlationId?, priority? }`, returns 202 `{ engineJobId, status: "queued" }`. It supports both the NEXUS SERVER `nexusJobId` form and the NEXUS Next.js `correlationId` form.
- `GET /jobs/:id` — returns `engineJobId`, `status`, `progress`, `progressMessage`, `resultRef`, `errorCode`, `errorMessage`.
- `GET /jobs/:id/result` — returns the persisted output after completion.
- `DELETE /jobs/:id` — cancels queued jobs; running jobs return 409.

Supported job types:
- `creative.story`
- `creative.scene`
- `creative.character`
- `creative.dialogue`

Capability availability is discovered from the story engine provider configuration. A capability may be listed but marked unsupported when no provider key is configured.

## Story engine

- `GET /health`
- `GET /v1/capabilities`
- `POST /v1/generations`

Generation tasks: `story | scene | character | dialogue`. Requests include `brief`, optional `language`, `genre`, `tone` and `context`. Successful responses include both `content` and `text` for compatibility.

## Image/video engine protocol

- `GET /health`
- `GET /capabilities`
- `POST /process`
- `GET /jobs/:id`
- `GET /jobs/:id/result`

Image/video jobs are asynchronous. The worker polls status and downloads the result only after ComfyUI reports completion.


## Browser authentication

- `GET /api/v1/auth/status` — returns whether initial owner bootstrap has completed.
- `POST /api/v1/auth/bootstrap` — one-time owner creation, requires `X-Bootstrap-Token`.
- `POST /api/v1/auth/login` — local email/password login; issues HttpOnly session and readable CSRF cookies.
- `GET /api/v1/auth/me` — current authenticated user and active workspace memberships.
- `POST /api/v1/auth/logout` — revokes the current session and clears cookies.

State-changing browser requests must echo the `zoula_csrf` cookie in the `X-CSRF-Token` header. The browser API client handles this automatically.

## Creative projects and documents

- `GET /api/v1/projects` — list projects visible to the authenticated user.
- `POST /api/v1/projects` — create a project in a workspace where the user has a creator-capable role.
- `GET /api/v1/projects/:id` — read a project visible to the authenticated user.
- `GET /api/v1/projects/:id/documents` — list current document versions.
- `POST /api/v1/projects/:id/documents` — create a document and immutable version 1.
- `GET /api/v1/projects/:id/documents/:documentId/versions` — list immutable versions.
- `POST /api/v1/projects/:id/documents/:documentId/versions` — append a new version and atomically move the current-version pointer.

All project/document endpoints require a browser session and enforce workspace membership. Document creation/revision requires an owner, admin, producer or creator role.

## Durable production jobs

- `POST /api/v1/production-jobs` — create an idempotent production job in a project; creates an outbox event in the same SQLite transaction.
- `GET /api/v1/production-jobs/:id` — read a job visible to the authenticated workspace member.
- `GET /api/v1/production-jobs/:id/attempts` — read attempt history.
- Worker-only endpoints use the separate `ZULA_WORKER_SECRET`:
  - `POST /api/v1/production-jobs/:id/claim`
  - `POST /api/v1/production-jobs/:id/attempts/:attemptId/start`
  - `POST /api/v1/production-jobs/:id/attempts/:attemptId/heartbeat`
  - `POST /api/v1/production-jobs/:id/attempts/:attemptId/complete`
  - `POST /api/v1/production-jobs/:id/attempts/:attemptId/fail`

Job status transitions are server-authoritative. Each attempt has a lease token and epoch; stale worker callbacks are rejected. Retries create new attempts. Outbox dispatch is replayable with deterministic BullMQ job IDs. Provider outcomes that may have been billed but whose response was lost are not automatically retried.

The current production worker path supports structured Story Engine generation end-to-end. Media engines must register validated artifacts before they can complete a production job; the API rejects completion of media-engine jobs with no ready artifacts.
