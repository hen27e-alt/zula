# ZULA — Development Roadmap

## Phase A — Foundation (✅ Done)

- [x] TypeScript monorepo (pnpm workspaces)
- [x] packages/contracts — shared types
- [x] apps/api — Fastify HTTP + auth + rate limit
- [x] apps/worker — BullMQ dispatcher
- [x] apps/web — React RTL Hebrew PWA
- [x] engines/story-engine — Python FastAPI + OpenAI/Gemini
- [x] CI — GitHub Actions (TS build + pytest)
- [x] 14 tests passing (10 Vitest + 4 pytest)

## Phase B — Engine Stubs → Real

| Engine | Effort | Priority |
|--------|--------|---------|
| image | Medium | High |
| voice (TTS Hebrew) | Medium | High |
| video | High | Medium |
| lipsync | High | Medium |
| editing | Medium | Low |
| quality | Low | Low |

## Phase C — Persistence & Queue

- [ ] PostgreSQL for job persistence
- [ ] Redis ACL for queue security
- [ ] Job status webhooks / SSE
- [ ] File storage (S3-compatible) for engine outputs

## Phase D — Production

- [ ] Docker Compose for local stack
- [ ] HTTPS + Tailscale for remote access
- [ ] Multi-user RBAC
- [ ] Monitoring (Prometheus + Grafana)
- [ ] NEXUS adapter (optional — connect ZULA jobs to NEXUS MCP)

## Phase E — UI Polish

- [ ] Job progress bars (SSE)
- [ ] Script editor (rich text, RTL)
- [ ] Media preview (image, audio, video)
- [ ] Mobile PWA install prompt
