# ZOULA — Development Roadmap

## Foundation and orchestration

- [x] pnpm TypeScript workspace and shared contracts
- [x] Fastify API, rate limiting and health endpoints
- [x] SQLite persistence for jobs and studio entities
- [x] Redis/BullMQ queue and background worker
- [x] Worker-to-API authenticated status callbacks
- [x] Hebrew-first PWA foundation and writers-room generation screen
- [x] Story engine with OpenAI/Gemini-compatible provider support
- [x] NEXUS Engine Adapter v1.0 contract
- [x] CI for TypeScript build/tests and Python story engine tests

## Image and video

- [x] ComfyUI adapter package with workflow validation and model checks
- [x] Image/video FastAPI wrappers
- [x] Asynchronous job polling and artifact metadata collection
- [ ] Live ComfyUI integration test on the target machine
- [ ] Managed upload API and full asset browser

## Remaining engines

- [ ] Hebrew TTS voice engine
- [ ] Lip-sync engine
- [ ] Editing/FFmpeg engine
- [ ] Quality-control and continuity engine

Until implemented, these services remain degraded and reject jobs with HTTP 501.

## Production workbench

- [ ] Screenplay editor with scene cards and version history
- [ ] Series bible: characters, locations, world rules and continuity
- [ ] Story breakdown into scenes, shots and production tasks
- [ ] Character reference library and visual consistency workflow
- [ ] Media gallery, asset provenance and approval workflow
- [ ] User accounts, roles and audit trail
- [ ] Backups, restore drills and operational monitoring
- [ ] End-to-end integration test from NEXUS submission through completed ZOULA output


## Quality-first foundation execution

The implementation branch build/zoula-quality-first tracks the detailed Hebrew plan in docs/FOUNDATION_EXECUTION_PLAN_HE.md. Use that document as the current execution source of truth for phases 1–4. Use docs/CLAUDE_HANDOFF.md for current implementation boundaries and the remaining work to hand off.

The Lip-Sync engine is a core product requirement but is intentionally not selected or implemented as a stub pretending to be production-ready. Its benchmark and repository/model evaluation requirements are in docs/LIPSYNC_ENGINE_RESEARCH_BRIEF.md.
