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
