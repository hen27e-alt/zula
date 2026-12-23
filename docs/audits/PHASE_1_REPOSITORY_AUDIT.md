# ZOULA — Phase 1 Repository Audit
Date: 2026-12-23
Branch: build/zoula-quality-first
Base: main @ 19b97e60b62fafaed294a68e5b3c1f99aa081d9c

## Audit method and evidence boundary
This is a source-level audit of the branch. It inspects the repository tree, API, worker, contracts, story engine, placeholder engines, tests, Docker Compose and CI definitions. It is not a live deployment test. It does not prove operation against the owner's Windows host, GPU, ComfyUI installation, external model providers or NEXUS instance.

Status vocabulary:
- Implemented in source: code path exists and can be inspected.
- Partially implemented: a limited path exists, but important production requirements are missing.
- Stub: deliberately returns placeholder/degraded/501.
- Untested live: no evidence of a real external integration run in this audit.
- Verified: a specific automated test or CI run proves the stated behavior only.

## System map
- Web: React + TypeScript + Vite PWA, pages include Dashboard, Engines, Jobs, StoryStudio and Studio.
- API: Fastify + TypeScript; routes for jobs, engines, events, studio and NEXUS adapter.
- Persistence: SQLite via node:sqlite, WAL enabled; jobs, members, campaigns, tasks and assets tables.
- Queue: Redis + BullMQ, queue name zula-jobs.
- Worker: TypeScript BullMQ worker dispatching to Story/Image/Video/Voice/Lip-Sync/Editing/Quality service URLs.
- Story engine: Python FastAPI, OpenAI-compatible provider adapter supporting OpenAI and Gemini.
- Image and video engines: Python wrappers around packages/comfyui-adapter and local ComfyUI.
- Voice, Lip-Sync, Editing and Quality: HTTP stubs; not production engines.
- Contracts: shared TypeScript types, but not all runtime request validation is derived from these types.
- Deployment: Docker Compose with API, worker, Redis, web and engine containers.

## Findings

### Critical / high priority
1. **No end-user identity or resource ownership model.**
   API auth accepts one of the configured Bearer service secrets. It does not establish a user identity, workspace membership or per-resource ownership. Campaigns, jobs, assets and tasks are not tenant-scoped. This is not sufficient for multi-user/client production use.
2. **Browser authentication is not a production-ready flow.**
   The web client calls API endpoints without attaching a Bearer token. Production CORS is disabled and Origin is explicitly not accepted as authentication. This is safe against treating Origin as a credential, but it means a production browser session needs a real auth/session design before the UI can use protected endpoints.
3. **Worker callback trust is too broad.**
   Worker callbacks use the general ZULA_API_SECRET. The same middleware accepts the general service secret for every route, including the status callback. A dedicated worker identity and callback authorization boundary should be introduced.
4. **Job lifecycle is too weak for long-running production work.**
   Job statuses are pending/running/done/failed/cancelled. There is no Attempt entity, lease, heartbeat, fencing token, durable attempt history, structured progress, or explicit validation stage. Queue attempts are set to 1. Worker callback state updates can be repeated and the route does not enforce legal state transitions.
5. **API input validation is inconsistent.**
   Several Fastify routes cast request bodies and validate only a few required fields. TypeScript interfaces do not validate untrusted runtime JSON. Enum values, string bounds, nested objects, URLs, IDs and metadata need schema validation.
6. **No end-to-end test proves API → Redis → Worker → real engine → persisted artifact → UI.**
   Existing tests mock store and queue for core API tests. Story tests mock provider calls. ComfyUI wrapper tests use a fake ComfyUI; live GPU tests are separate and not evidenced as run here.

### Medium priority
7. **Queue/DB consistency and recovery need stronger guarantees.**
   The API writes the DB record and then enqueues. If enqueue fails it marks failed; if the process dies between DB write and enqueue, a pending orphan may remain. A transactional outbox/reconciler or an explicitly tested recovery strategy is needed.
8. **Worker polling is synchronous and serial.**
   Worker concurrency is 1. For image/video it polls an engine for up to 60 minutes inside a BullMQ processor. This may be acceptable for a local single-GPU deployment but requires explicit timeout, lock-extension, cancellation, shutdown and recovery tests. Long blocking work can interact poorly with BullMQ lock settings.
9. **Events are process-local.**
   SSE listeners are held in an in-memory Set. Events are lost on API restart and do not fan out across multiple API replicas. No event replay or durable cursor exists.
10. **Asset storage is only metadata in SQLite.**
    Asset records can store a URL, but a complete managed object-storage lifecycle, checksums, immutable versions, authorization, retention and cleanup is not implemented in the inspected schema.
11. **Studio model is campaign-oriented.**
    Existing campaign/member/task/asset structures are useful beginnings but do not yet model workspaces, productions, creative projects, characters, scenes, scripts, versions, approvals or client isolation.
12. **Story generation is prompt-based and unstructured.**
    The engine supports four task strings and returns provider text. It has no typed screenplay/story bible schema, canonical project memory, version graph, continuity validation, critic loop or reliable structured output contract.
13. **Engine capability reporting is partly static.**
    The API registry advertises image/video features statically. Real capabilities should be read from each engine and represent workflow/model availability. Stub services correctly report degraded and 501.
14. **Operational visibility is limited.**
    There is no unified correlation ID propagation, structured trace across API/queue/worker/engine, metrics dashboard, cost ledger or operator runbook in the inspected paths.
15. **Security hardening remains incomplete.**
    Add resource authorization, strict schema validation, safe URL/path policy, payload size limits, secure browser auth, separate service credentials, audit logging, secret rotation and threat-model-based tests.

### Lip-Sync / video production
- engines/lipsync-engine/src/server.ts explicitly reports degraded, empty features and returns 501 for /process.
- engines/voice-engine/src/server.ts is also a stub.
- The existing ComfyUI adapter README explicitly excludes voice, dubbing and lip sync.
- There is no verified lip-sync model/backend, temporal-quality benchmark, phoneme/viseme evaluation, audio drift test or identity-preservation evaluation.
- Product requirement: build a backend-agnostic Lip-Sync engine with adapters. Do not select a GitHub project until license, maintenance, hardware requirements, model weights, inference quality, security and integration costs are evaluated on a fixed benchmark.

## Current tests and what they prove
- API unit/integration tests cover selected auth, health, jobs, engine registry and NEXUS adapter behaviors with mocked store/queue.
- Story engine tests cover health, capability response, request validation and provider mocked success/failure.
- CI definition runs pnpm workspace build/test, Python story tests, Compose config/build and image/video wrapper tests.
- These are useful baseline tests, not proof of live provider or GPU production behavior.
- The historical readiness document references a successful CI run on an earlier commit. That must not be presented as a current run for this branch.

## Recommended execution order
1. Define user/workspace/project/production/asset/version/approval domain model and authentication boundary before adding more UI workflows.
2. Replace weak job state with Job + Attempt + Generation + Artifact contracts and safe transitions.
3. Add durable dispatch/recovery strategy, idempotency, retries, cancellation and worker fencing.
4. Build story/creative domain as typed documents with versioning and project canon, not only prompt strings.
5. Only then implement a vertical slice that proves a real creative generation from authenticated project through worker to persisted, validated artifact.
6. Separately benchmark and select the Lip-Sync backend. Keep the interface independent from ComfyUI.

## Phase 1 conclusion
The repository is a real technical scaffold with selected working paths, but it is not yet a complete creative production platform. The largest foundational risks are identity/ownership, job durability, runtime validation and lack of end-to-end proof. The current Lip-Sync and Voice services are placeholders. Phase 2 should address domain foundations and security before feature expansion.
