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
