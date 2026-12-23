# ZOULA — Claude Engineering Handoff

## Scope and branch
- Repository: hen27e-alt/zula
- Working branch: build/zoula-quality-first
- Base branch: main
- Main and LEONIDAS were not modified.
- Read the Hebrew foundation plan first: docs/FOUNDATION_EXECUTION_PLAN_HE.md.
- Read the source audit: docs/audits/PHASE_1_REPOSITORY_AUDIT.md.

## Engineering rules
- Quality and reliability before speed. Do not mark a feature complete based only on a UI button, health endpoint or mocked test.
- Do not replace the current stack or migrate to Firebase without a written ADR and evidence.
- Keep ZOULA independent from NEXUS, ALPHA and LEONIDAS. Integrate external systems through authenticated adapters only.
- Preserve the modular architecture and shared contracts.
- Do not expose ComfyUI, Redis or internal engines publicly.
- Never retry ambiguous provider submissions automatically when a provider may have executed or charged for the request.
- Hebrew RTL and mixed Hebrew/English text must be tested in actual rendered outputs.

## What this branch now contains
### Phase 1 — audit
- Source-level repository audit and evidence-based capability classification.
- Explicit distinction between real code, partial paths, stubs and untested live integrations.

### Phase 2 — foundation
- Versioned SQLite migrations for users, sessions, workspaces, memberships, projects, productions, documents, immutable document versions, artifacts, references and approvals.
- One-time local owner bootstrap protected by ZULA_BOOTSTRAP_TOKEN.
- Local scrypt password hashing, hashed session tokens, HttpOnly SameSite cookies and CSRF protection.
- Separate ZULA_WORKER_SECRET and production secret-strength checks.
- Workspace-scoped project and creative-document APIs with role-gated document writes.
- Path-safe immutable local artifact storage provider with symlink/traversal tests.

### Phase 3 — orchestration
- Separate ProductionJob, JobAttempt, Generation and Artifact contracts.
- SQLite-backed idempotent job submission with request fingerprint and transactional outbox.
- BullMQ outbox dispatch with deterministic outbox-event job IDs.
- Worker claim, lease, heartbeat, fencing epoch, start, completion and failure callbacks.
- Lease tokens are hashed at rest; raw tokens are returned only to the claiming worker.
- Expired pre-execution leases may be requeued; expired leases after execution started fail as provider outcome unknown to avoid duplicate billing.
- Media-engine jobs cannot complete without ready artifacts owned by the same project/workspace.
- Workspace-scoped job listing and task-center UI.

### Phase 4 — creative intelligence
- Pydantic-validated JSON document outputs for story, logline, synopsis, treatment, outline, beat sheet, character, scene, dialogue, series bible and screenplay.
- Structured story-editor and continuity-review outputs.
- Story Studio creates projects, submits production jobs, supplies prior project documents as draft context and persists generated results as immutable document versions.
- Provider output that fails schema validation is rejected rather than reported as a successful generation.

## Lip-Sync direction
- The existing Lip-Sync service remains a stub. Do not call it production-ready.
- Read docs/LIPSYNC_ENGINE_RESEARCH_BRIEF.md before selecting a backend.
- Benchmark image+audio and video+dub workflows, Hebrew/English, long clips, identity preservation, temporal stability, sync drift, VRAM and runtime.
- Review code and model-weight licenses separately, including commercial rights.
- Keep backend-neutral adapters; ComfyUI is not the only assumed backend.

## Verification commands
Run from repository root:

```bash
pnpm install --frozen-lockfile
pnpm -r build
node apps/api/scripts/verify-foundation.mjs
pnpm -r test
```

Python Story Engine:

```bash
cd engines/story-engine
pip install -e ".[dev]"
pytest tests/ -v
```

Compose:

```bash
docker compose config --quiet
docker compose --parallel 2 build
```

Then run a real local test with configured provider keys and the user's ComfyUI/GPU. CI does not prove those external systems.

## Remaining work — do not hide these gaps
1. Run full local end-to-end tests on the user's Windows machine, provider credentials and GPU/ComfyUI installation.
2. Build managed media upload/download and artifact registration into image/video engines; then complete real media jobs through the production-job path.
3. Implement a real Voice engine and a professional Lip-Sync engine after benchmark-based repository/model selection.
4. Complete editing, compositing, FFmpeg render pipeline and quality-control engine.
5. Add client/workspace invitations, password recovery, MFA/SSO and full RBAC; legacy Studio campaign/member/task/asset routes are not yet fully workspace-scoped.
6. Add approval workflows, cost/budget enforcement, session cleanup, backup/restore drills and operational metrics.
7. Expand creative canon management, approval-aware retrieval, continuity repair loops and director/shot-planning handoff.
8. Validate Hebrew subtitles and RTL rendering through actual FFmpeg/libass output.

## Important status language
Passing CI proves build and automated tests only. It does not prove production quality of a real provider, ComfyUI workflow, GPU video generation, Lip-Sync or a client-facing multi-user deployment. Keep those states explicit in the UI and handoff notes.