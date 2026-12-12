# ZOULA — AI Drama & Cinematic Intelligence Research Pack
Date: 2026-12-12

This is a research and implementation brief for Claude Code / Codex. It is not permission to copy third-party code, ingest copyrighted scripts, install arbitrary skills, or modify the user's local ComfyUI setup.

## North-star

Build an original, emotionally compelling, visually coherent episodic series. ZOULA must behave like a real writers' room + production studio, not a one-prompt video toy.

Learn publicly documented craft and engineering patterns from:
- released AI-drama products and open-source repositories,
- papers, model cards, technical docs and benchmarks,
- public interviews, commentaries and behind-the-scenes materials,
- licensed/public-domain scripts and user-owned material,
- original test scripts created specifically to evaluate ZOULA.

Do not seek private scripts, leaked production bibles, confidential prompts, unreleased model weights, private datasets, or proprietary workflows. Do not reproduce protected dialogue, characters, scenes, distinctive storylines or visual identities. Extract general craft principles and create original work.

## Repository landscape — inspect, do not blindly install

### Tier 1 — directly relevant end-to-end AI drama / film workbenches

1. **Toonflow**
   - Repo: https://github.com/HBAI-Ltd/Toonflow-app
   - License reported in current README: MIT, with historical-version caveats. Recheck LICENSE and version-specific notices before any reuse.
   - Study: script/novel to drama, writing, storyboard, character assets, multi-agent orchestration, infinite canvas.
   - Decision: UX/workflow reference; do not transplant application wholesale.

2. **Huobao Drama**
   - Repo: https://github.com/chatfire-AI/huobao-drama
   - Current curated catalog reports CC BY-NC-SA 4.0; non-commercial restriction. Verify upstream LICENSE.
   - Study: one-line idea to script, characters, storyboard, voice, video and episode export.
   - Decision: product research only unless licence terms change and legal review approves.

3. **Huobao Drama AI (independent implementation)**
   - Repo: https://github.com/dav-niu474/huobao-drama-ai
   - Catalog reports MIT; verify repository's actual LICENSE and dependencies.
   - Study: script upload/rewrite, character and scene extraction, storyboard, image/video/TTS, provider routing.
   - Decision: inspect architecture and tests before considering components.

4. **Jellyfish**
   - Repo: https://github.com/Forget-C/Jellyfish
   - License reported Apache-2.0; verify exact current LICENSE.
   - Study: script breakdown, scene traceability, reusable character/location/prop/costume assets, storyboard candidate comparison, async jobs, recovery and export.
   - Decision: high-priority architecture and UX benchmark.

5. **ArcReel**
   - Repo: https://github.com/ArcReel/ArcReel
   - AGPL-3.0; commercial deployment/white-labeling may require separate terms. Do not copy/link code without explicit licence decision.
   - Study: multi-agent pipeline, character/scene/prop consistency, provider/model routing, cost tracking, version restore, human review and editable export.
   - Decision: product/architecture reference; code reuse requires legal review.

6. **AI Video Production Editor**
   - Repo: https://github.com/LudwigKienle/ai-video-production-editor
   - GPL-3.0 according to README; verify LICENSE. Do not copy code into a proprietary/commercial ZOULA build without compatibility review.
   - Study: script → director → storyboard → filming → edit → color → export, local-first project folder, model selection per shot, agent orchestration.
   - Decision: workflow reference only until reviewed.

7. **ComfyReel**
   - Repo: https://github.com/jtydhr88/comfyreel
   - MIT reported; verify current LICENSE.
   - Study: ComfyUI-native infinite canvas, scripts/characters/shots/clips/music/voice as nodes, 3D director, smart-edit timeline, MCP/agent control.
   - Decision: high-priority interoperability and interaction-pattern review.

8. **Castcut**
   - Repo: https://github.com/doodersrage/castcut
   - Verify current LICENSE and project maturity before reuse.
   - Study: character identity continuity, outfit plates, location references, screenplay-to-shot workflow, take selection, timeline trimming, grading, sound, subtitles, export and content credentials.
   - Decision: inspect for character continuity and finishing/QC patterns.

9. **AI-Canvas-Tauri**
   - Repo: https://github.com/AI-Canvas-Tauri/AI-Canvas-Tauri
   - Verify upstream repo identity, LICENSE, maintenance and security before consideration.
   - Study: canvas-first story/character/storyboard and ComfyUI/MCP integration.
   - Decision: optional UX reference, not a dependency candidate yet.

10. **Open-AI-Micro-Drama-Generator**
    - Repo: https://github.com/ (find exact upstream via curated list before use; do not guess or clone similarly named repos)
    - Study: multi-agent screenwriter → storyboard → frames → video decomposition.
    - Decision: research only until exact canonical repository and licence are verified.

### Tier 2 — specialist agent skills and research systems

11. **shuohao-skills**
    - Repo: https://github.com/eternityspring/shuohao-skills
    - Apache-2.0 reported; verify LICENSE.
    - Skills: novel outline/adaptation, character bible, visual/art bible, screenplay, staging and storyboard. Deterministic self-tests. README warns that some outputs are Chinese-first; adapt language constraints before use.
    - Decision: high-priority skills audit. Rewrite/extend Hebrew output rules; do not accept Chinese-first schemas as-is.

12. **Drama Skills**
    - Canonical source must be located from https://github.com/PAMPAS-Lab/awesome-ai-short-drama before installation; do not guess repository owner/path.
    - Curated catalog reports MIT and skills for adaptation, episodic scripts, consistency locks, storyboard, prompts, production, editing and review.
    - Decision: audit exact upstream source, scripts and permissions first.

13. **ViMax**
    - Repo: https://github.com/HKUDS/ViMax
    - MIT reported by current curated research; verify exact LICENSE.
    - Study: multi-agent roles (director, screenwriter, producer, generator), multi-shot generation and character consistency.
    - Decision: high-priority research and benchmark reference; test whether its orchestration can be adapted without importing a separate runtime.

14. **MovieAgent**
    - Research: search the official Show Lab / NUS paper and project page; do not rely on mirrors.
    - Study: hierarchical multi-agent planning for scenes, cinematography and character interaction.
    - Decision: research only until official implementation/license are verified.

15. **MM-StoryAgent**
    - Research: official Alibaba X-PLUG / university paper and repository.
    - Apache-2.0 reported by catalog; verify upstream.
    - Study: multimodal multi-agent story video generation, character-consistent images, narration, music and effects.
    - Decision: research and benchmark reference.

16. **director-desk**
    - Locate exact upstream from https://github.com/PAMPAS-Lab/awesome-ai-short-drama.
    - Study: 3D previs, grey-box sets, actor blocking, multi-camera paths, camera movement and shot reference export.
    - Decision: product/UX reference; verify code and licence.

17. **ViMax / research agent ecosystem**
    - Read the official paper, repo issues, test examples and limitations. Do not treat demo videos or star counts as proof of production quality.

### Tier 3 — model and media infrastructure

18. **ComfyUI**
    - https://github.com/Comfy-Org/ComfyUI
    - Primary local node/workflow runtime. Use existing ZOULA adapter; discover actual local capabilities.
19. **ComfyUI MCP**
    - https://github.com/Comfy-Org/comfy-mcp
    - Review agent control, queue, workflow discovery and security boundaries. Avoid duplicate MCP registration with Comfy Skills.
20. **Comfy Skills**
    - https://github.com/Comfy-Org/comfy-skills
    - Official Comfy agent skill marketplace. Review source and permissions before installing.
21. **Wan 2.2**
    - https://github.com/Wan-Video/Wan2.2
    - Evaluate model variants, ComfyUI workflows, quality, VRAM, runtime, licence and commercial restrictions.
22. **LTX Video / LTX-2**
    - https://github.com/Lightricks/LTX-Video
    - Evaluate speed, motion quality, audio/video capability, ComfyUI compatibility, VRAM and exact model-weight terms.
23. **HunyuanVideo**
    - https://github.com/Tencent-Hunyuan/HunyuanVideo
    - Evaluate model versions, hardware needs and community licence.
24. **CogVideoX**
    - https://github.com/zai-org/CogVideo
    - Evaluate supported workflows, quality, VRAM and version-specific licence.
25. **FFmpeg**
    - https://github.com/FFmpeg/FFmpeg
    - Deterministic media probe, audio/video assembly, filters, subtitles, render and export. Check build configuration and distribution obligations.

### Research catalogues (discovery only, not a trust guarantee)

- https://github.com/PAMPAS-Lab/awesome-ai-short-drama
- https://github.com/UnderleveledBuilder/awesome-short-drama-skills
- https://github.com/ZanePoe/awesome_ai_video_creation
- https://github.com/backblaze-labs/awesome-video-generation

Catalogues change quickly. Re-check canonical upstream, last commit, issue activity, tests, security posture, licence and dependency licences before adoption.

## The dramatic craft intelligence to build into ZOULA

Create a versioned, editable **Series Bible** and a structured **Dramaturgy Engine**. It should not merely generate prose; it should evaluate dramatic function and continuity.

### A. Series architecture
- premise, central dramatic question, theme, genre promise, audience, format, episode length and season length
- world rules, timeline, geography, social/political/economic constraints, visual language
- season arc, episode arcs, A/B/C stories, escalation, midpoint, reversals, finale and next-season potential
- episode beat sheets and scene-level objectives
- cliffhanger quality: unresolved dramatic question, emotional cost, credible consequence; no arbitrary shock endings

### B. Character psychology and relationships
For every character:
- desire, need, wound, fear, lie/belief, contradiction, moral boundary, secret, pressure response
- voice and dialogue fingerprint, vocabulary, rhythm, subtext, silence and evasion
- relationship graph with history, power imbalance, trust, debt, conflict and change over time
- character arc and episode-specific state; track what each character knows, believes, hides and misunderstands at each point in chronology
- visual identity, age range, body/face descriptors, wardrobe, props, voice reference and approved reference images
- never silently change an approved character trait or reference; create a proposed revision and require approval

### C. Screenplay craft
- scene intention, obstacle, conflict, turn, emotional shift and consequence
- show-don't-tell; subtext; dramatic irony; setup/payoff; motif; foreshadowing; reversals
- cold open, act-outs, pacing, tension curve, scene duration and episode runtime
- dialogue pass: character specificity, subtext, rhythm, compression, silence, no exposition dumps
- originality review: flag clichés, overly familiar plot beats and accidental similarity; do not claim legal clearance

### D. Direction and cinematography
- scene geography, blocking, eyelines, screen direction, entrances/exits, prop and costume state
- shot size, lens intent, camera height, angle, movement, composition, depth, focus, lighting, color, atmosphere and duration
- motivated camera movement and coverage plan (master, singles, OTS, inserts, reaction, establishing)
- shot-to-shot continuity and spatial logic; no impossible axis jumps without deliberate motivation
- storyboard and animatic before expensive video generation
- generate multiple takes, compare against a rubric, retain provenance and human-selected hero takes

### E. Sound and performance
- dialogue intent, subtext and emotional beats
- voice casting and approved voice references, pronunciation dictionary, language/accent and delivery notes
- ambience, room tone, Foley, effects, score, silence and transitions
- mix hierarchy, loudness, clipping, intelligibility, stems and subtitle alignment
- voice cloning only with documented consent and rights

### F. Editing and audience experience
- scene purpose and edit motivation; pace, rhythm, reaction timing, J/L cuts, match cuts, visual bridges
- music and sound bridges; montage logic; transitions only when motivated
- color continuity, exposure, white balance, shot matching and delivery transform
- episode opening hook, retention map, act-out, emotional payoff and season-level rewatch value
- never optimize only for engagement metrics at the expense of story integrity

## ZOULA technical architecture to implement

1. **Canonical project graph**: Series → Season → Episode → Sequence → Scene → Beat → Shot → Take → Asset. Stable IDs and explicit relationships.
2. **Versioned artifacts**: screenplay, bible, shot list, prompts, images, videos, audio, edit decisions and exports. Never overwrite approved revisions.
3. **Agent roles**: Showrunner, Head Writer, Story Editor, Script Supervisor, Director, DP, Production Designer, Casting/Performance Director, Sound Designer, Editor, Colorist, Continuity Supervisor, QC Producer. Each agent has scoped inputs/outputs, tools, budgets and permissions.
4. **Orchestrator**: deterministic state machine; schema-validated outputs; checkpoints; retry policy; resumable jobs; human approvals; cost and duration estimates.
5. **Memory with provenance**: retrieve only relevant canon facts; cite internal artifact IDs/versions; conflict detection; never let an agent invent canon.
6. **Consistency service**: character/location/wardrobe/prop identity, timeline, spatial continuity, voice and color/style anchors.
7. **Model router**: capability-based per-shot routing; test and score each model for motion, identity, hands, faces, camera control, temporal stability, audio and cost. Never select based on hype alone.
8. **ComfyUI adapter**: live node/model/workflow discovery, schema-safe workflow inputs, async queue and result retrieval.
9. **Editorial engine**: timeline and edit-decision list; FFmpeg render; source timecodes; audio stems; subtitles; export profiles; file integrity checks.
10. **Evaluation harness**: fixed original test episodes, blind human review and repeatable automated checks. Track story coherence, character consistency, shot continuity, visual quality, audio quality, edit rhythm and runtime.
11. **Security**: skills and MCP servers are untrusted executable code. Review source, pin commit hashes, use least privilege, isolate execution, redact secrets and never let prompt text execute shell commands.

## Mandatory first task for the coding agent

Do not start by installing every repository.

1. Audit ZOULA current branch and architecture; report implemented / partial / placeholder / unverified with file paths and tests.
2. Create a research matrix for the repositories above: canonical URL, commit SHA, last activity, exact licence, dependencies, installation method, Windows support, security concerns, reusable patterns, integration effort and go/no-go.
3. Inspect the existing ZOULA ComfyUI adapter and UI; do not rewrite working components without evidence.
4. Inspect the user's local Windows ComfyUI read-only: path, version, Python, PyTorch, CUDA, GPU/VRAM, custom nodes, models, workflows and API availability. Do not install, update, delete or download anything.
5. Build a **Drama Intelligence Benchmark** using three original test premises and a fixed rubric. Generate series bible, pilot outline, character arcs, pilot screenplay, shot list and storyboard prompts. Have human review before using outputs as canon.
6. Implement the next complete vertical slice: series bible + character graph + episode/scene/beat/shot hierarchy, persisted and versioned, with RTL UI and tests.
7. Only after evaluation, propose which external components to integrate. Prefer adapters and interoperable data schemas over forking whole apps.
8. Keep every change on a feature branch. Run and report actual tests. Do not merge automatically.

## Required deliverables
- repository comparison report with exact licence findings
- architecture decision records for every adopted dependency
- original pilot package and evaluation report
- updated ZOULA UI and functioning data model
- ComfyUI read-only inventory
- test results and Windows run instructions
- explicit list of capabilities still unavailable

## Creative quality standard

The target is not "AI made a video". The target is a series that feels authored: emotionally specific characters, a world with rules, scenes that turn, images that carry meaning, sound that creates space, and episodes that leave a genuine emotional question.

No claim of "world-class" or "production-ready" without repeatable tests and human review.
