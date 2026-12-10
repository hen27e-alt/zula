# ZOULA — Security

## API authentication

- Production startup requires `ZULA_API_SECRET` with at least 32 characters.
- NEXUS adapter calls use `NEXUS_ENGINE_SECRET_ZOULA`; configure the same random secret in ZULA and NEXUS SERVER.
- Worker callbacks use `ZULA_API_SECRET`.
- Bearer tokens are compared using a constant-time comparison.
- Health is public. NEXUS adapter routes require `X-Nexus-API-Version: 1.0`.
- Browser UI calls are accepted from the configured local UI origin allowlist. Keep the web UI and API bound to loopback or a trusted private reverse proxy.

## Secrets

- Provider keys remain server-side in environment variables.
- Never expose keys in React/Vite build variables, API responses, logs, screenshots or committed files.
- Never commit `.env`; rotate any secret that has been committed or shared.
- Do not reuse the NEXUS engine secret as an OpenAI/Gemini provider key.

## Network

- Compose publishes the API, web UI, Redis and local engine ports on loopback only.
- Do not publish Redis or engine ports to the public internet.
- ComfyUI is unauthenticated by default. It must be reachable only from trusted local/private services. Do not expose it publicly.
- If ComfyUI runs on the host while ZULA engines run in Docker, configure the host bridge and firewall deliberately.

## File access

- Image input paths are resolved and constrained under `ZULA_INPUT_DIR`.
- Generated outputs are written under the configured output directory.
- Never accept arbitrary client-supplied host paths or allow the API to read outside the managed input root.

## Job safety

- Queue cancellation is supported only while a job is waiting. A job already claimed by a worker cannot be cancelled through the current API.
- Worker execution concurrency is one to protect a single local GPU from overlapping ComfyUI jobs.
- Engine placeholders return HTTP 501 instead of reporting fake successful output.

## Known limitations

- Browser UI access is local-origin based, not a multi-user identity/RBAC system.
- SQLite is suitable for the current single-host deployment; multi-host production requires a coordinated database migration.
- Redis ACL/TLS and per-user authorization are future hardening tasks.
- ComfyUI itself has no auth in the current adapter contract.
- Live external provider and ComfyUI calls are not part of the default CI suite.
