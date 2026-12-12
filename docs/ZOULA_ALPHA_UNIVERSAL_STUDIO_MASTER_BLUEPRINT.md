# ZOULA + ALPHA — Universal Creative Studio Master Blueprint
Date: 2026-12-12
Status: Architecture and execution specification; not a claim that these capabilities are implemented.

## 1. Product mandate
ZOULA is a genre-agnostic, multilingual AI film, drama and video studio. Do not lock it to one genre, format, audience, duration, visual style or platform. Support guided workflows and autonomous runs with explicit budgets, permissions and approval gates.

Formats: episodic series, mini-series, feature/short films, AI micro-dramas, YouTube long-form, documentary, video essays, explainers, trailers, teasers, Shorts, music videos, lyric videos, commercials, branded content, vertical stories, animation, motion comics, hybrid live-action/AI, screenplay-only, previsualization, storyboard, image/video shots, sound-only, editing, finishing and delivery.

## 2. Genre and format registry — all options stay open
Genres are extensible metadata and creative rule packs, never hard-coded restrictions. Include drama, family, romance, comedy, dark comedy, satire, crime, detective, mystery, thriller, psychological thriller, noir, courtroom, political drama, horror, supernatural, gothic, folk horror, science fiction, cyberpunk, space opera, dystopia, post-apocalyptic, time travel, alternate history, fantasy, epic/urban fantasy, myth, folklore, adventure, action, espionage, war, historical, biographical, western, coming-of-age, teen, workplace, medical, legal, social realism, documentary, docudrama, mockumentary, musical, dance, experimental, surrealist, arthouse, animation and children's/family-safe formats. Allow hybrid genres, subgenres, tonal shifts, audience ratings, cultural context and custom user-defined genres.

## 3. Hebrew-first language intelligence
Hebrew is a first-class production language across every agent and artifact, not merely UI translation.
- High-literary Hebrew, contemporary spoken Hebrew, dialect-aware dialogue, slang, regional/social registers and character-specific idiolects.
- Natural subtext, rhythm, interruptions, silence, humor, emotional restraint and distinct voices.
- Grammar, syntax, punctuation, spelling, morphology, gender/number agreement and consistent transliteration.
- Optional niqqud and pronunciation hints for ambiguous words, names and acronyms.
- Hebrew/English mixed dialogue, code-switching and multilingual characters; translation preserves intent, not just literal wording.
- RTL editing/display for scripts, notes, captions, forms, timelines, metadata and exports; mixed RTL/LTR handling must be robust.
- Subtitle segmentation, reading speed, line breaks, speaker labels, timing and accessibility.
- Pronunciation lexicon and per-character voice/delivery notes.
- Hebrew voice evaluation: intelligibility, prosody, stress, emotional performance, accent consistency and lip-sync alignment.

Create a Hebrew Editorial Agent that reviews every Hebrew deliverable and reports specific corrections with explanations. Do not silently rewrite approved dialogue. Keep source text and suggestions versioned separately. Automated scores are not proof of native-level quality; release-critical work needs human review.

## 4. ZOULA and ALPHA — independent systems, connected by contract
ZOULA and ALPHA remain separately runnable, deployable and versioned products. Neither may require the other to start, perform its core function or recover from failure.

### ZOULA responsibilities
Story/showrunner intelligence, scripts, character/world canon, direction, shot planning, visual generation orchestration, edit decisions, delivery and production management. ZOULA can request sound from ALPHA and use any independently configured local audio capability. If ALPHA is offline, queue requests, use configured fallback providers or mark audio pending; never fake completion.

### ALPHA responsibilities
Independent sound/audio studio with its own projects, settings, asset library, job queue, history, versioning and export. Create original sound effects, Foley, ambience, room tones, cinematic transitions, textures, soundscapes, musical sketches, stingers, cues, loops, stems and audio edits. Support prompt-driven creation and independent user workflows without ZOULA. Retain provenance, model/provider details, prompts, rights/consent metadata and revisions.

### Shared integration contract
Define a versioned API:
- POST /api/v1/audio-requests creates a request with idempotency key.
- GET /api/v1/audio-requests/{id} returns status/progress/error.
- POST /api/v1/audio-requests/{id}/cancel requests cancellation.
- GET /api/v1/audio-assets/{id} returns metadata and authorized download reference.
- Optional webhook/callback with signed payload and retry-safe delivery.
Use GET /api/v1/capabilities so ZOULA asks what ALPHA can actually do instead of assuming features exist.

Request schema: request_id, project_id, scene_id, shot_id, purpose, asset_type, creative_brief, emotional_intent, genre, duration_seconds, tempo_or_rhythm, intensity_curve, reference_assets, avoid_list, language, voice_or_instrument_notes, technical_delivery, rights_context, priority, budget_limit, callback_url and schema_version.

Response schema: request_id, status, progress, asset_id, asset_type, duration, sample_rate, channels, loudness_metadata, stems, file_formats, provenance, model/provider, prompt_version, rights_metadata, warnings and structured_error.

Security: service-to-service authentication, scoped tokens, least privilege, TLS across machines, signed callbacks, replay protection and audit logs. Never expose provider keys to browsers or logs. Validate file type, size, duration and storage paths. Require documented consent/rights for voice cloning. Add timeouts, retries/backoff, circuit breaker, idempotency and dead-letter queue. ALPHA outage must not block ZOULA story/image/video work.

### Sound handoff
For each scene/shot, ZOULA's Sound Designer creates a structured brief: narrative purpose, emotional target, perspective/distance, environment, source action, duration, timing markers, intensity curve, frequency character, spatial placement, transitions, exclusions and delivery stems. ALPHA returns multiple takes/variations when requested, each with preview, metadata and provenance. ZOULA's editor selects and places an approved take; ALPHA remains authoritative owner of the audio asset.

## 5. Autonomous ZOULA without loss of control
Use scoped agents, strict input/output schemas, an orchestrator state machine, checkpoints, resumable jobs and task dependencies. Autonomy modes: assist; propose-and-approve; execute-approved-plan; autonomous-within-budget. Approval gates for canon changes, paid generation, publishing, destructive edits, voice identity and external sharing. Track budgets by project/job/model/provider. Maintain transparent logs of decisions, inputs, outputs, tools, model versions, costs, failures and approvals. Support cancellation, rollback and recovery. No agent may claim render/upload/publish succeeded until verified by the relevant system.

## 6. High-end YouTube production pipeline
1. Concept, audience, editorial promise, research and source/provenance ledger.
2. Original script, fact-check for factual formats, hook, narrative structure and retention map.
3. Show/style bible, storyboard, animatic and shot list.
4. Shot generation with multiple takes, continuity references and human selection.
5. Narration/dialogue, ALPHA sound design, music/stems and ambience.
6. Edit decision list, multitrack timeline, J/L cuts, pacing, transitions, captions and graphics.
7. Color correction/grading, shot matching, stabilization and useful upscaling.
8. Audio mix, loudness/peak checks, dialogue intelligibility and music balance.
9. Captions/subtitles, Hebrew RTL and multilingual variants.
10. QC: black/frozen frames, dropped frames, clipping, silence, sync, aspect ratio, safe areas, text errors and media integrity.
11. Export presets for YouTube long-form and Shorts, thumbnails and metadata drafts.
12. Human approval and verified file export; publishing is a separate explicit action.

Delivery profiles: 16:9, 9:16, 1:1 and custom ratios; supported frame rates/resolutions/codecs. Store reproducible render manifest: source asset IDs, timecodes, filters, audio mix, subtitle version, export settings and FFmpeg build. Do not promise 4K or broadcast quality unless source assets and actual pipeline support it.

## 7. Sound and audio quality system
Support effects, Foley, ambience, environmental beds, cinematic impacts, transitions, designed textures, original score sketches/cues/themes/loops/stems where rights permit, dialogue cleanup, denoise, de-reverb, EQ, compression, ducking, spatial placement and loudness management. Provide timecoded scene-aware cues, variations/A-B audition, approval, versioned assets, waveform/metadata previews and deterministic export. Maintain rights ledger. Do not imitate living artists or clone voices without permission.

## 8. External repository intake — research first, install selectively
The companion research document ZOULA_AI_DRAMA_ECOSYSTEM_AND_SHOWRUNNER_PROMPT.md contains the full repository catalogue and links: Toonflow, Huobao Drama, Huobao Drama AI, Jellyfish, ArcReel, AI Video Production Editor, ComfyReel, Castcut, shuohao-skills, ViMax, ComfyUI, ComfyUI MCP, Comfy Skills, Wan 2.2, LTX Video, HunyuanVideo, CogVideoX, FFmpeg and discovery catalogues.

None of those third-party repositories or skills have been installed into the user's ZOULA or ALPHA environment by this documentation work. Do not clone them all into the product or vendor their code. For each candidate: resolve canonical upstream and immutable commit SHA; inspect exact LICENSE, model-weight terms, assets and dependency licences; review install scripts, workflows, MCP permissions, shell/network access and secret handling; verify maintenance, tests, Windows support, GPU/VRAM and reproducibility; run in isolated disposable environment, not the user's existing ComfyUI; score fit, quality evidence, security, maintenance, licence and integration cost; choose reference-only, adapter integration, isolated optional tool or reject; record ADR, pin versions and rollback plan. Do not import non-commercial or copyleft code into proprietary deployment without explicit compatibility/legal decision. Catalogues and star counts are not proof.

## 9. Preserve existing Windows and ComfyUI
Before changes, read-only inventory Windows 11, GPU/VRAM, Python, PyTorch, CUDA, ComfyUI version, custom nodes, models, workflows, API endpoints and processes. Do not reinstall, update, delete, overwrite or download models/nodes/weights without separate explicit approval. Integrate through versioned adapter and capability discovery.

## 10. Data model
Stable IDs and explicit links: Studio → Project → Series/Channel → Season → Episode/Video → Sequence → Scene → Beat → Shot → Take → Asset → Edit → Export. Support one-off videos and music videos without forcing Season/Episode records. Assets include scripts, references, characters, costumes, locations, props, images, video, audio, subtitles, thumbnails and render manifests. Every artifact has owner, version, status, provenance, rights metadata, parameters and approval history.

## 11. Acceptance criteria
- Every genre and format is selectable and custom-extensible.
- Hebrew scripts pass structured language checks and human editorial review; RTL works throughout.
- ZOULA creates/tracks an ALPHA audio request, receives a real asset and places it in an edit; if ALPHA is offline, graceful degraded behavior is honest.
- ALPHA creates, edits, versions and exports audio without ZOULA.
- ZOULA completes a YouTube project through real render and QC using available local capabilities.
- Jobs are resumable and observable; failures explicit and recoverable.
- No external repo/skill installed before licence, security and compatibility audit.
- Unit, integration, contract and Windows end-to-end tests cover actual workflows.
- UI never marks placeholders or mocked outputs as complete.

## 12. Claude Code execution plan
Phase A: audit ZOULA and ALPHA repos, branches, runtime, schemas, APIs, tests and actual capabilities. Report implemented/partial/missing/unverified with file paths and evidence.
Phase B: ADRs and versioned contracts for project graph, genre/format registry, Hebrew language pipeline, ALPHA audio API, autonomy/permissions and YouTube render manifest.
Phase C: first vertical slice — create any project format, choose/customize genre, project/series bible, character/presenter profiles, Hebrew script, scene/shot breakdown, versioning and RTL UI.
Phase D: ALPHA capability discovery and end-to-end audio request/preview/approval/asset handoff. Test each system with the other offline.
Phase E: YouTube editorial slice — storyboard/shot assets, timeline/EDL, sound placement, subtitles, FFmpeg render, QC report and verified export.
Phase F: evaluate external repositories in isolated sandboxes; integrate approved patterns only through adapters. Never bulk-install.
Phase G: expand genres, formats, model adapters, production roles and quality benchmarks.

For every phase: feature branch, bounded scope, tests, actual output, screenshots/render evidence, rollback notes and PR. Do not merge automatically. Do not modify NEXUS or LEONIDAS in this work; NEXUS integration remains behind documented API boundaries.

## 13. Final principle
Build an independent, professional creative system. Prioritize excellent Hebrew storytelling, emotional truth, continuity, sound, editing and verified delivery over a long list of paper features. Any genre, language, format, model or future tool must be addable without redesigning the core.
