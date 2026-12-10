# ZULA — Architecture

## Overview

ZULA is an AI-powered cinematic production platform for drama, series, and film production.
It is **independent of NEXUS** but can connect to it in future via an API adapter.

## Monorepo Structure

```
zula/
├── apps/
│   ├── api/        Fastify HTTP API — job orchestration (:4100)
│   ├── web/        React RTL PWA — Hebrew-first UI (:5200)
│   └── worker/     BullMQ background worker (requires Redis)
├── engines/
│   └── story-engine/   Python FastAPI — LLM story generation (:8000)
├── packages/
│   ├── contracts/  Shared TypeScript types (Job, Engine, Health)
│   ├── config/     Env-driven configuration
│   └── observability/  Pino structured logging
└── docs/
```

## Runtime Architecture

```
[Web Browser / Mobile]
        │ HTTPS
        ▼
  [apps/api :4100]  ←── Bearer token auth
        │
        ├── POST /api/v1/jobs  →  [apps/worker]  →  [engines/*]
        ├── GET  /api/v1/engines  (registry, no I/O)
        └── GET  /health  (public)

[apps/worker]  ←── BullMQ / Redis queue
        │
        └── HTTP  →  [engines/story-engine :8000]
                 →  [future: image, video, voice, lipsync, editing, quality]
```

## Trust Boundaries

| Boundary | From | To | Auth |
|----------|------|----|------|
| External → API | Browser/app | apps/api | Bearer ZULA_API_SECRET |
| API → Worker | Internal | BullMQ queue | Redis ACL (future) |
| Worker → Engine | Internal | engine HTTP | None (loopback only) |
| Engine → LLM | Outbound | OpenAI/Gemini | API key (env var) |

## Design Principles

1. **Hebrew-first**: UI and all AI prompts default to Hebrew.
2. **Engine isolation**: each engine is an independent process with its own health endpoint.
3. **No secrets in code**: all credentials via environment variables.
4. **Local-first**: all services listen on `127.0.0.1` by default.
