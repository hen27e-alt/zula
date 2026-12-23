# ZOULA — Security

## API authentication

- Production startup requires `ZULA_API_SECRET` with at least 32 characters.
- NEXUS adapter calls use `NEXUS_ENGINE_SECRET_ZOULA`; configure the same random secret in ZULA and NEXUS SERVER.
- Worker callbacks use the separate ZULA_WORKER_SECRET; the general API and NEXUS secrets are not accepted on worker callback routes.
- Bearer tokens are compared using a constant-time comparison.
- Health is public. NEXUS adapter routes require `X-Nexus-API-Version: 1.0`.
- Browser login uses a server-generated opaque session token in an HttpOnly, SameSite=Strict cookie. The CSRF cookie is readable by the same-origin UI and must be echoed in X-CSRF-Token on mutations. Session tokens and CSRF values are stored only as SHA-256 hashes in SQLite. Passwords use Node scrypt with a random per-user salt.
- Initial local owner creation requires ZULA_BOOTSTRAP_TOKEN and is allowed only while the users table is empty. Remove or rotate the bootstrap token after first setup.
- Project and creative-document routes require an authenticated session and active workspace membership; creation/editing is role-gated. Service tokens cannot impersonate a browser user. For local development only, `ZULA_ALLOW_TRUSTED_ORIGIN_AUTH=true` can temporarily retain the local-origin convenience. Never enable this flag in production.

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

- The current identity model supports a one-time local owner bootstrap and session login. Invitations, password recovery, MFA, Google/Apple OAuth, workspace member management and full client-facing RBAC are not implemented.
- Legacy Studio campaign/member/task/asset routes are not yet fully workspace-scoped. Do not enable untrusted multi-user/client access to those legacy routes until ownership migration and authorization tests are complete.
- The production-job orchestration path has leases, fencing, attempts, idempotency and an outbox. The older legacy /api/v1/jobs path remains for compatibility and does not yet have the same guarantees.
- Local artifact storage is implemented as a path-safe immutable file provider, but full upload/download authorization, artifact lifecycle and media-engine registration still need integration.
- SQLite is suitable for the current single-host deployment; multi-host production requires a coordinated database migration.
- Redis ACL/TLS and per-user cost/budget enforcement remain future hardening tasks.
- ComfyUI itself has no auth in the current adapter contract.
- Voice, Lip-Sync, Editing and Quality remain placeholders. The Lip-Sync engine has not been selected or benchmarked.
- Live external provider and ComfyUI calls are not part of the default CI suite.
