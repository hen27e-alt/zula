# ZOULA — System Map

| Service | Port | Runtime | Readiness |
|---|---:|---|---|
| Web PWA | 5200 | React/Vite or Nginx | Partial workbench |
| API | 4100 | Fastify | Implemented |
| Redis | 6379 | Redis 7 | Required for worker |
| Worker | — | BullMQ | Implemented; single-job concurrency |
| Story engine | 8000 | Python/FastAPI | Implemented; provider key required |
| Image engine | 8001 | Python/FastAPI + ComfyUI | Implemented; workflow/model dependent |
| Video engine | 8002 | Python/FastAPI + ComfyUI | Implemented; workflow/model dependent |
| Voice engine | 8003 | TypeScript placeholder | Degraded; HTTP 501 |
| Lip-sync engine | 8004 | TypeScript placeholder | Degraded; HTTP 501 |
| Editing engine | 8005 | TypeScript placeholder | Degraded; HTTP 501 |
| Quality engine | 8006 | TypeScript placeholder | Degraded; HTTP 501 |

## Job lifecycle

Client → API validates/persists → BullMQ → worker → engine → worker callback → SQLite result → client/NEXUS reads result.

## NEXUS integration

ZOULA exposes the Engine Adapter v1.0 contract at the API root. NEXUS authenticates with `NEXUS_ENGINE_SECRET_ZOULA`. ZOULA remains independent and owns all processing and data.
