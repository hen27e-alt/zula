# ZULA — Security

## Authentication

- **API**: Bearer token via `ZULA_API_SECRET` env var. All routes except `/health` require it.
- **Story engine**: No external auth (loopback only). Never expose port 8000 externally.
- **Worker → Engine**: Internal HTTP on loopback. No auth needed.

## Secrets Management

| Secret | Env var | Notes |
|--------|---------|-------|
| API auth token | `ZULA_API_SECRET` | Min 32 chars in production |
| OpenAI key | `OPENAI_API_KEY` | Never logged or returned |
| Gemini key | `GEMINI_API_KEY` | Never logged or returned |

**Rules:**
- Never commit `.env` to Git (`.gitignore` enforces this).
- Never log secret values — only log key names.
- Never return secrets in API responses.

## Network

- All services bind to `127.0.0.1` by default.
- Never expose engine ports (8000–8006) directly to the internet.
- For remote access: use Tailscale or a reverse proxy with TLS.

## Trust Boundaries

```
Internet → [Reverse proxy / Tailscale] → apps/api (auth check) → internal services
```

Internal services (worker, engines) are never directly internet-reachable.

## Known Limitations (MVP)

- Job store is in-memory — no persistence between restarts.
- No rate limiting per user (global rate limit only: 120 req/min).
- No RBAC — single shared secret for all API access.
- Worker–Redis connection is unauthenticated on localhost.
