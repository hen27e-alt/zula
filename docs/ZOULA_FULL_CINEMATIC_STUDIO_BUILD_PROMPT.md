# ZOULA — Full Cinematic Studio Build Brief

> Execution brief for Claude Code / Codex. Work in this repository only. Do not touch LEONIDAS or NEXUS repositories.

## Mission

Evolve ZOULA from its current partial writers-room and job workbench into a production-grade, local-first AI cinematic studio. This is an implementation task, not a concept-only exercise.

Product direction:
- Hebrew-first, complete RTL, premium cinematic dark UI.
- Graphite / near-black surfaces, restrained champagne-gold accent, high-quality Hebrew typography, deliberate spacing, subtle motion, strong hierarchy.
- Desktop-first professional workstation that remains responsive on tablet.
- No fake data, fake engine status, placeholder success states, or buttons that do nothing.
- Every visible capability must be backed by a real API, or clearly marked as planned/disabled.

## Current repository facts

- Monorepo: pnpm workspaces.
- `apps/web`: React 18 + Vite + TypeScript + React Router.
- `apps/api`: Fastify API, SQLite persistence, BullMQ/Redis worker.
- `engines/story-engine`: FastAPI creative generation through configured OpenAI/Gemini-compatible provider.
- `engines/image-engine` and `engines/video-engine`: ComfyUI-backed wrappers.
- `packages/comfyui-adapter`: ComfyUI workflow/client adapter.
- Voice, lip-sync, editing and quality engines are currently placeholders that report degraded / HTTP 501. Do not label them operational until implemented and tested.
- Existing UI branch includes the first graphite/gold RTL shell and dashboard. Extend it; do not discard working functionality.
- Existing job endpoints include list/create/get/delete and SSE events. Inspect exact contracts before building UI.
- The README is the source of truth for current capability boundaries. Update it whenever actual implementation changes.

## Required product modules

Build in vertical slices, with migrations, tests, API contracts and UI together.

### 1. Studio shell and design system
- Persistent RTL sidebar, top command/search bar, workspace/project switcher, notifications, user/settings area.
- Reusable design tokens, buttons, inputs, tabs, cards, status chips, modal/drawer, empty/loading/error states.
- Keyboard focus, accessible labels, reduced motion, responsive layouts.
- No inline one-off styles in page components; move styling to shared CSS/modules/components.
- Keep all product-facing copy Hebrew by default; English can be selected per project/output.

### 2. Projects and production workspace
- Create, rename, archive, duplicate and open projects.
- Project overview with synopsis, format, genre, language, target duration/aspect ratio, status, collaborators placeholder only if no RBAC exists.
- Persist all project metadata in SQLite with migrations and API validation.
- Project-level event history and optimistic concurrency/version checks where relevant.

### 3. Story development
- Series/film bible: premise, logline, synopsis, themes, world rules, timeline, locations, tone and visual language.
- Character profiles with immutable IDs, appearance descriptions, personality, voice, relationships, wardrobe and reference assets.
- Season/episode/act/scene hierarchy.
- Screenplay editor with scene headings, action, character cues, dialogue, parentheticals, revisions and export (Fountain/PDF only when genuinely implemented).
- Scene cards, beat sheet, outline, continuity notes and version history.
- AI generation must accept project context and return structured, schema-validated output. Never overwrite approved material; create a new revision.

### 4. Visual development and storyboard
- Shot/scene breakdown: shot ID, scene ID, framing, lens/camera movement, composition, lighting, action, duration, references and generation settings.
- Storyboard grid and shot detail drawer.
- Character/location/prop reference boards.
- Continuity locking: approved character and location references must be attached to every relevant shot.
- Asset provenance: prompt, model/provider, workflow ID/version, seed, source assets, timestamps and generation parameters.

### 5. Image and video generation
- Keep ComfyUI as the primary local execution path through the existing adapter.
- Discover live ComfyUI version, nodes, installed models, workflows and queue capabilities at runtime; never hardcode an assumed inventory.
- Workflow registry with schema validation, versioning and safe parameter mapping.
- Queue generation asynchronously; persist progress, errors, retries, cancellation rules and artifact metadata.
- Support text-to-image, image-to-image, text-to-video, image-to-video, keyframes, extend/edit where a compatible workflow exists.
- Provider routing must be capability-driven. If an external provider is added, isolate credentials server-side and make cost/privacy clear.
- Never replace or bulk-update the user's existing ComfyUI installation, custom nodes, models, workflows, CUDA/PyTorch or drivers without explicit approval.

### 6. Voice, dialogue, lip-sync and sound
- Implement a provider adapter interface first; support local and optional hosted providers.
- Voice catalog must be discovered from configured providers, not invented. Include language, locale, voice ID, gender presentation where provider supplies it, age/style tags only when supported, preview and consent/licensing metadata.
- Hebrew TTS is a first-class requirement; test pronunciation, punctuation, names and RTL text.
- Generate dialogue tracks, narration, ambience, music and sound effects as separate assets.
- Lip-sync only when a real compatible model/workflow is configured; report unavailable otherwise.
- Require explicit rights/consent for voice cloning and preserve provenance.

### 7. Editing and export
- Build an editable, persisted multi-track timeline model: video, dialogue, voiceover, music, ambience, SFX, titles/subtitles.
- Use FFmpeg for deterministic render/export; probe media before processing.
- Support draft preview, render queue, progress, cancellation where safe, output profiles and final QC.
- Provide a real download action for every completed artifact; support original file and selected export profile, correct MIME type, safe filenames, range/streaming for large files, and authorization.
- Multi-select/batch download should package only completed authorized artifacts; report per-file failures.
- Never fabricate a download URL or mark a render complete before the output file exists and passes validation.

### 8. Quality and continuity
- Automated checks: missing media, black frames, audio clipping/silence, duration/profile mismatch, subtitle overflow, broken references, scene/character continuity checks.
- QC results must cite the asset/scene/shot and offer actionable fixes.
- Human review/approval gates before final export; store reviewer and revision history.

### 9. Asset library
- Search/filter by project, type, character, scene, status, date and provider.
- Preview image/audio/video; show metadata, provenance, versions and linked shots.
- Safe deletion/archive with reference checks.
- Download individual and selected completed assets.

### 10. Operations and security
- Health and capabilities are separate: health means service process responds, not that generation works.
- Per-engine live status, configured provider/model, queue depth and last successful test.
- Strong server-side auth, rate limits, input path allowlists, file size/type checks, secret redaction, audit events and safe error messages.
- Database migrations, backup/restore test, retention policy, structured logs and integration tests.
- Keep NEXUS integration behind the existing versioned adapter; do not couple databases or import NEXUS code.

## External repositories to inspect and learn from

Use these as references and selectively adopt ideas. Do not blindly clone, vendor, copy source, or add dependencies without a short architecture/licence review.

1. **ComfyUI (core runtime)** — https://github.com/Comfy-Org/ComfyUI
   - Use as the local node/workflow execution engine. Integrate only through the adapter and documented APIs.
2. **ComfyUI MCP** — https://github.com/Comfy-Org/comfy-mcp
   - Local agent control and live discovery. Review its current CLI passthrough architecture before integrating.
3. **Comfy Skills** — https://github.com/Comfy-Org/comfy-skills
   - Official agent skills/plugins. Distinguish `comfy-local` from `comfy-cloud`; this project prioritizes the user's local ComfyUI. Avoid registering duplicate MCP servers.
4. **ComfyReel** — https://github.com/jtydhr88/comfyreel
   - MIT-licensed ComfyUI custom-node film workbench. Study its canvas, storyboard, shot/character/audio nodes, smart-edit timeline and MCP/agent interaction. Prefer integration as an optional ComfyUI extension or interoperability layer; do not embed its entire app into ZOULA without an architecture decision. Audit bundled dependencies and model/node licences separately.
5. **AI Video Production Editor** — https://github.com/LudwigKienle/ai-video-production-editor
   - Study the local-first script → director → storyboard → filming → edit → color → export workflow and per-shot model routing. Repository is GPL-3.0 according to its README; do not copy or link its code into this project unless legal compatibility is explicitly reviewed. Use as product/architecture reference only.
6. **Wan Video** — https://github.com/Wan-Video/Wan2.2
   - Evaluate model and workflow compatibility for local video generation. Check the exact model-weight licence and hardware requirements for each checkpoint before use.
7. **LTX-Video** — https://github.com/Lightricks/LTX-Video
   - Evaluate as an alternative local video backend; confirm current repository, model and checkpoint licence/VRAM needs before implementation.
8. **FFmpeg** — https://github.com/FFmpeg/FFmpeg
   - Use as the deterministic media probe, transcode, mux and render foundation. Confirm build configuration/licence obligations for any redistributed binaries.

## Hardware and local environment constraints

The user's Windows 11 machine and existing portable ComfyUI setup are valuable production assets. Begin with read-only inventory:
- ComfyUI install path and version
- Python/PyTorch/CUDA versions
- GPU model and actual VRAM
- installed custom nodes and their versions
- available checkpoints/LoRAs/VAEs/CLIP/text encoders
- saved workflows and required custom nodes
- current ComfyUI API reachability and one baseline test workflow

Do not assume any model is installed. Do not download multi-GB checkpoints automatically. Do not modify the user's ComfyUI tree during inventory.

## Engineering execution rules

1. First inspect the complete repo, current tests, API contracts, migrations, workflow templates and existing ComfyUI adapter.
2. Write a gap analysis with evidence (file paths, endpoints, tests). Distinguish implemented, partial, placeholder and unverified.
3. Propose a dependency-aware implementation sequence. Then start implementing the first complete vertical slice immediately.
4. Work in a feature branch; small commits; no direct push to main.
5. Before changing a file, inspect its current content and preserve unrelated work.
6. Add/update unit, API, component and integration tests with each slice.
7. Run format/lint/typecheck/build/test. Report exact commands and results; never claim a test passed unless it ran.
8. Do not mark PR ready or merge until CI passes and the local ComfyUI integration is tested on the user's machine.
9. No fake fixtures in production UI. Tests may use explicit fixtures.
10. Update README and capability matrix from actual implementation, not aspiration.

## First implementation milestones

**Milestone A — Premium Studio UX**
- Replace one-off inline styles in StoryStudio with reusable design system components.
- Build project navigation, production overview, project list, asset library shell and a genuine project creation flow backed by API/SQLite.
- Build clear loading, empty, offline, degraded and error states.
- Add responsive Hebrew RTL visual regression/component tests.

**Milestone B — Project/Story data model**
- Project, series, episode, character, location, scene, shot, asset, revision and approval schemas.
- Migrations, validated CRUD APIs, audit events and tests.
- Keep stable IDs and link references across revisions.

**Milestone C — Generation orchestration**
- Capability discovery and workflow registry for ComfyUI.
- Project-aware prompt/context assembly and structured outputs.
- Job progress, artifacts, provenance, retries and safe cancellation.

**Milestone D — Voice / Edit / QC / Download**
- Implement actual providers and FFmpeg pipeline.
- Real artifact storage/streaming/download and batch packaging.
- QC and continuity review.

## Required final report

Provide:
- branch and PR URLs
- exact files changed
- what is genuinely implemented vs still planned
- test commands and actual results
- any schema/API changes and migration instructions
- local Windows commands to run the app
- ComfyUI inventory results (read-only)
- licence and security concerns
- next vertical slice

Start now. Do not stop after writing a plan.
