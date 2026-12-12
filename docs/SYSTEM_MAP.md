# ZULA — System Map

## Services

| Service | Port | Language | Status |
|---------|------|----------|--------|
| apps/api | 4100 | TypeScript / Fastify | ✅ Ready |
| apps/web | 5200 | TypeScript / React | ✅ Ready |
| apps/worker | — | TypeScript / BullMQ | ✅ Ready (needs Redis) |
| engines/story-engine | 8000 | Python / FastAPI | ✅ Ready |
| engines/image-engine | 8001 | — | 🔲 Stub |
| engines/video-engine | 8002 | — | 🔲 Stub |
| engines/voice-engine | 8003 | — | 🔲 Stub |
| engines/lipsync-engine | 8004 | — | 🔲 Stub |
| engines/editing-engine | 8005 | — | 🔲 Stub |
| engines/quality-engine | 8006 | — | 🔲 Stub |

## Engine Health Contracts

## ComfyUI Runtime
See [COMFYUI_RUNTIME.md](./COMFYUI_RUNTIME.md) for installed models, verified workflow JSON, known errors, and generation times.

Every engine must implement:

```
GET /health
→ 200 { status: "ok"|"degraded"|"down", version, engine, uptime, checked_at }
```

## Data Flow: Job Lifecycle

```
1. Client POST /api/v1/jobs { engine: "story", input: { brief: "..." } }
2. API creates Job (status: pending) → enqueues to BullMQ
3. Worker picks job → calls engine HTTP endpoint
4. Engine calls LLM provider → returns generated content
5. Worker updates job status → done / failed
6. Client GET /api/v1/jobs/:id → reads result
```

## External Dependencies

| Dependency | Purpose | Required |
|-----------|---------|---------|
| Redis | BullMQ job queue | For Worker |
| OpenAI API | Story generation | Optional (or Gemini) |
| Gemini API | Story generation | Optional (or OpenAI) |
