# ZOULA — Cinematic AI Studio Product Vision

**Status:** Product direction / owner brief  
**Product ambition:** Compete in product quality, workflow depth, creative control, and output quality with leading AI video and creative platforms such as Kling AI. This is a target and benchmark, not a claim of current parity.

## 1. Product definition

ZOULA is an end-to-end, Hebrew-first AI film, series, drama, advertising, and cinematic-content production studio. It is not a prompt box, a basic story generator, or a thin UI over one model.

A creator must be able to move from an idea to a finished, reviewable, editable production:
idea → story world → series/film bible → screenplay → scenes → shot plan → storyboard/keyframes → generated video shots → dialogue/voice → sound → edit → quality review → final masters and deliverables.

Every stage must create real, inspectable artifacts with versions, provenance, status, and the ability to revise upstream work without losing approved work downstream.

## 2. Non-negotiable product principles

1. **Hebrew-first, RTL throughout.** All core workflows, system messages, screenplay content, dialogue, voice direction, pronunciation guidance, captions, and exports must support natural, complete Hebrew. English and other languages may be supported as additional production languages.
2. **Cinematic quality over demo effects.** Judge the product by the quality and controllability of the resulting scenes, not by the number of buttons or model names displayed.
3. **Character and world continuity.** Characters, faces, wardrobe, props, locations, lighting, visual style, timeline, and relationships must persist across shots and episodes. Use reference assets, identity/character embeddings where supported, structured character sheets, shot references, and continuity checks.
4. **ComfyUI preservation.** Preserve the user's existing local ComfyUI capability and workflows. Integrate it through a versioned adapter; do not replace, break, or silently reconfigure the working local setup.
5. **Hybrid execution.** Support local models and external providers behind provider adapters. Route each task according to quality, capability, latency, privacy, availability, and cost. Do not pretend a local model can match a frontier hosted model when it cannot.
6. **Real capability disclosure.** An engine or feature is available only when it has a working implementation, configured provider, validated inputs/outputs, health checks, and tests. Unimplemented features must be clearly marked unavailable/degraded, never presented as working.
7. **Independent system.** ZOULA owns its repository, runtime, data, workflows, assets, and release lifecycle. NEXUS integrates only through a documented, versioned API/adapter. No copying ZOULA engine code or directly reading its database from NEXUS.
8. **Production-grade control.** Projects, permissions, approvals, revisions, queues, retries, cancellation, logs, costs, backups, and recovery must be first-class.

## 3. Reference quality bar

Use Kling AI and other leading creative platforms as external benchmarks for:
- Text-to-video and image-to-video quality.
- Motion coherence and temporal stability.
- Prompt adherence and controllability.
- Camera movement and cinematic composition.
- Subject identity and reference consistency.
- Multi-shot and scene-level continuity.
- Resolution, frame rate, duration, aspect ratios, and export reliability.
- Iteration speed and usable creator workflow.

Do not claim feature parity based on a marketing checklist. Maintain a benchmark suite of representative Hebrew and multilingual prompts, reference images, character continuity tests, motion tests, and repeatable evaluation clips. Record model/provider, settings, latency, cost, failure rate, and human review scores for every benchmark run.

## 4. Professional production workflow

### A. Development and writing
- Project creation, format selection (film, series, episode, short, advert, music video).
- Idea development, logline, synopsis, themes, genre, audience, tone.
- Story world and series bible.
- Character bible: biography, motivations, relationships, appearance, voice, wardrobe, visual references.
- Season/episode/film structure, beats, sequences, scenes, dialogue.
- Hebrew screenplay editor with RTL, screenplay formatting, scene numbering, revisions, comments, and version history.
- Scene cards, script breakdown, locations, cast, props, wardrobe, extras, and production requirements.

### B. Visual development and pre-production
- Character reference sheets and approved canonical references.
- Location, set, prop, costume, lighting, palette, and style bibles.
- Storyboards, shot lists, animatics, keyframes, camera/lens/framing/movement controls.
- Reference-image and image-to-image workflows.
- Approval locks for canonical assets; explicit change propagation when a reference changes.

### C. Image and video generation
- Text-to-image, image-to-image, inpainting/outpainting, reference-guided generation.
- Text-to-video and image-to-video through pluggable providers.
- Shot-level controls: duration, aspect ratio, resolution, frame rate where supported, camera motion, subject motion, composition, style, seed, negative constraints, and reference strength.
- Multi-shot generation with continuity context and explicit shot-to-shot references.
- Variations, rerolls, region/shot regeneration, and version comparison.
- Queueing, progress, cancellation, retries, provider failover, artifact capture, and reproducibility metadata.
- Model capability matrix: supported modes, limits, languages, durations, resolutions, controls, costs, and known weaknesses.

### D. Performance, voice, and sound
- Dialogue performance direction, emotion, pacing, pauses, pronunciation dictionary, and Hebrew language quality.
- Integrate with ALPHA through a versioned contract for Hebrew TTS, authorized voice cloning, voice design, STT, voice-to-voice, dubbing, and emotion controls. ALPHA remains an independent system; ZOULA consumes its capabilities through an adapter.
- Lip-sync and facial performance as a real engine, with measurable sync quality and clear degraded states.
- Sound design: ambience, Foley, effects, music, stems, mixing, loudness targets, and dialogue clarity.
- Multilingual dubbing and subtitle/caption alignment.

### E. Editing and finishing
- Timeline-based editing with tracks for picture, dialogue, voice, music, ambience, and effects.
- Trim, split, reorder, transitions, speed, crop/reframe, compositing, titles, subtitles, and scene assembly.
- Proxy/preview workflow and high-quality final render.
- FFmpeg-based baseline with extensible professional editing integrations.
- Export presets for cinema, broadcast, YouTube, and social formats; configurable codecs, resolution, frame rate, aspect ratio, audio, and captions.
- Project packaging and asset relinking.

### F. Quality, continuity, and approvals
- Technical checks: missing media, corrupt files, black frames, silence/clipping, resolution, frame rate, aspect ratio, audio peaks, subtitle timing.
- Visual checks: identity drift, wardrobe/prop/location mismatch, flicker, temporal artifacts, prompt adherence, composition.
- Narrative checks: continuity, character motivation, timeline, scene logic, dialogue consistency.
- Human review, notes, shot approval/rejection, and re-generation.
- Quality scores must show evidence and uncertainty; AI review does not replace creator approval.

## 5. Platform architecture

Keep ZOULA modular and independently deployable:
- Web application and API.
- Orchestration/control service and persistent job state.
- Worker fleet with isolated engine adapters.
- Story and screenplay engine.
- Image generation engine.
- Video generation engine.
- Character/identity and continuity service.
- Voice and speech adapter to ALPHA.
- Lip-sync engine.
- Editing/render engine.
- Quality-control engine.
- Asset library and metadata/provenance service.
- Provider registry, model capability registry, routing and cost estimation.
- Observability, audit trail, secrets management, backups, migrations, and recovery.

All engines must implement versioned contracts for health, capabilities, submit, status, cancel, result, errors, and artifact metadata. Long-running jobs must be asynchronous, idempotent where possible, retry-safe, cancellable, and observable.

## 6. Provider strategy

Build a provider-neutral layer. Evaluate leading hosted video/image providers and local options based on actual access, terms, quality, Hebrew prompt performance, reference controls, cost, latency, and availability. Do not hard-code the product to a single provider.

Local ComfyUI remains a first-class provider through its adapter. Preserve existing user workflows and models. Any changes to local ComfyUI, GPU configuration, firewall, network exposure, or model installation require an explicit plan and owner approval.

The current local GPU must not be assumed capable of every frontier model. The UI should distinguish:
- Local execution available.
- Hosted provider available.
- Provider configured but currently unhealthy.
- Feature implemented but no provider configured.
- Not implemented.

## 7. Product experience and design bar

- Premium, restrained, cinematic interface; not a toy-like dashboard.
- Hebrew-first RTL with correct bidirectional handling for code, IDs, filenames, and English model names.
- A persistent project workspace with clear navigation between Story, Characters, Scenes, Storyboard, Shots, Media, Voice, Edit, Quality, and Delivery.
- A visual timeline/shot board and asset browser, not only forms and text fields.
- Contextual controls that expose professional detail without overwhelming beginners.
- Autosave, undo/redo, version history, keyboard shortcuts, accessible controls, and clear loading/error/empty states.
- Every generation result is previewable, comparable, downloadable/exportable, and traceable to its prompt, references, provider, model, settings, and parent project/shot.

## 8. Security, rights, and governance

- Never expose provider secrets in the browser or renderer.
- Per-project access control, user roles, audit logs, secure sessions, and least privilege.
- Respect provider terms, copyright, consent, and authorized voice/likeness use.
- Voice cloning requires explicit authorization and traceable consent.
- Protect uploaded references and generated assets; define retention and deletion controls.
- No public network exposure of local ComfyUI or worker services by default.

## 9. Delivery roadmap and acceptance gates

### Phase 0 — Reality audit and benchmark
Inventory every existing screen, engine, endpoint, workflow, test, and runtime dependency. Mark each feature implemented, partial, placeholder, unavailable, or unverified. Build a baseline benchmark set and record current results. Preserve working local ComfyUI flows.

**Gate:** Owner receives a truthful capability matrix, architecture map, benchmark baseline, and prioritized gap report.

### Phase 1 — Production foundation
Harden projects, asset library, versioning, job orchestration, provider registry, capability discovery, observability, retries/cancellation, security, and backups.

**Gate:** A project and its assets/jobs survive restart; jobs can be tracked, cancelled, retried, and traced; secrets are not exposed.

### Phase 2 — Story room and pre-production
Deliver professional Hebrew screenplay, story bible, character bible, scene breakdown, scene cards, shot lists, storyboard, reference management, and approvals.

**Gate:** A complete short-film or episode package can be created, revised, versioned, and approved in Hebrew.

### Phase 3 — Visual generation studio
Integrate and validate image/video providers, including the preserved local ComfyUI adapter. Add reference consistency, shot controls, multi-shot continuity, variations, and benchmark reporting.

**Gate:** Reproducible benchmark projects demonstrate measured image/video quality and character continuity; provider limitations are visible.

### Phase 4 — Voice, performance, and sound
Integrate ALPHA for Hebrew voice and speech; implement lip-sync and sound workflows with real providers/engines and measurable QA.

**Gate:** A Hebrew scene can be rendered with intelligible dialogue, authorized voices, synchronized performance, subtitles, and sound mix.

### Phase 5 — Editing and finishing
Deliver timeline editing, scene assembly, audio tracks, titles/subtitles, rendering, export presets, and project packaging.

**Gate:** A complete short production can be edited and exported end-to-end without manual database or filesystem intervention.

### Phase 6 — Continuity and professional QA
Add visual, narrative, and technical QC, human review, approvals, regression benchmarks, and quality reporting.

**Gate:** The system detects known injected continuity/technical defects and produces actionable reports; creator retains final approval.

### Phase 7 — Competitive hardening
Run repeatable head-to-head benchmark comparisons against leading platforms on equivalent tasks where legally and technically possible. Optimize quality, reliability, speed, cost, UX, and failure recovery.

**Gate:** Publish an honest scorecard with strengths, weaknesses, and remaining gaps. Do not announce parity unless evidence supports it.

## 10. Global definition of done

A feature is not done because a screen exists or a mock response appears. It is done only when:
- The workflow is implemented end-to-end.
- API contracts and schemas are versioned.
- The provider/engine is configured and health-checked.
- Real input produces a real output artifact.
- Errors, timeouts, cancellation, and retries are handled.
- Tests cover success and failure paths.
- Outputs and provenance are persisted.
- Security and permissions are verified.
- Hebrew/RTL and accessibility are checked where relevant.
- Documentation and capability status are accurate.

## 11. Immediate instruction

Start with Phase 0. Do not start a broad rewrite or add decorative UI before auditing the existing implementation. Do not delete or replace working ComfyUI workflows. Produce the capability matrix and benchmark plan first, then implement in vertical slices that can be tested end-to-end. Keep ZOULA independent from NEXUS and integrate with NEXUS only through its versioned adapter.

**Owner intent:** ZOULA must be built to the ambition of a world-class AI cinematic production platform. The existing basic implementation is a foundation only, not an acceptable final product.
