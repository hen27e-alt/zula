# ZOULA — Lip-Sync Engine Research and Acceptance Brief

## Product target
A professional dialogue-animation engine, not a mouth-flap filter. It must support:
1. Still portrait + speech audio → believable speaking video.
2. Existing video + replacement/dub audio → retimed mouth motion while preserving the original shot.
3. ZOULA-generated character + generated voice → synchronized character performance.
4. Later: multi-speaker scenes, shot-aware editing and language-specific pronunciation/viseme adaptation.

## Quality requirements
- Accurate phoneme/viseme timing and low audiovisual offset.
- Stable identity across the entire clip: face shape, eyes, nose, teeth, hair, skin texture, clothing and background.
- Natural jaw movement, lip closure, teeth/tongue visibility and coarticulation.
- Natural blinking, gaze, micro-expressions and head motion; avoid repetitive synthetic movement.
- Temporal stability: no flicker, face warping, identity drift or mouth-region shimmer.
- Preserve source framing, lighting, camera motion and audio sync when animating an existing video.
- Support Hebrew and English first; expand language support based on measured quality.
- Support short and long clips with chunking, overlap and seam-free recomposition.
- Return verified output metadata: dimensions, FPS, duration, audio codec, video codec, sample rate, sync offset and checksums.

## Benchmark design
Build a fixed, consented, versioned benchmark before selecting a backend:
- Front-facing, 3/4 profile and profile faces.
- Different ages, facial hair, glasses, teeth visibility, lighting and camera quality.
- Quiet speech, fast speech, pauses, laughter and expressive delivery.
- Hebrew and English, including mixed-language speech and Hebrew names.
- 5-second, 30-second and 2-minute clips.
- Still-image animation and video-to-video dubbing.
- Static camera and moving camera; include controlled occlusion tests.

Each sample must have source image/video, clean audio, transcript, language, speaker identity reference and human review notes.

## Evaluation rubric
Score every candidate on:
- Lip-sync timing: mean and percentile audiovisual offset, plus phoneme/viseme alignment where measurable.
- Identity preservation: human review and a documented face-embedding signal; automated similarity is not sufficient alone.
- Temporal consistency: frame-to-frame artifacts, flicker and facial geometry drift.
- Naturalness: human review of mouth, jaw, teeth, expression and head motion.
- Source preservation: background, clothing, camera and lighting changes.
- Long-clip stability and seam artifacts.
- Throughput: seconds of output per minute of GPU time.
- Peak VRAM, RAM, disk and model load time.
- Reproducibility, batch support, error handling and cancellation.
- Licensing of code, model weights, training data and commercial use.

No single automated metric should determine quality. Maintain blinded human comparisons for shortlisted models.

## GitHub and model research gate
For every candidate repository/model, record:
- upstream URL, commit/tag, release date, maintainer activity and open issues;
- exact code and weight licenses, attribution and commercial-use rights;
- Python/CUDA/PyTorch/FFmpeg requirements;
- VRAM and runtime measured on the target machine;
- checkpoint download source, hashes and supply-chain risks;
- known failure modes, supported languages, resolution and clip limits;
- API surface and integration effort;
- whether it can be wrapped as a local service without exposing ComfyUI or arbitrary file paths.

Do not copy a repository wholesale. Use upstream code as a dependency or adapter only after license and security review.

## Architecture contract
Define a backend-neutral interface:
- inspect_input — validate media, duration, frame rate, dimensions, audio and face suitability.
- prepare — detect/crop/track face and prepare audio/transcript as required by the backend.
- generate — submit an immutable generation request with model/version/config.
- poll / cancel — track asynchronous work and cancellation semantics.
- collect — retrieve output to managed staging storage.
- validate — run media integrity, sync, duration, frame-rate and quality checks.
- register_artifact — promote validated output into ZOULA's artifact store.

Separate adapters for image-to-video lip sync and video-to-video dubbing if their technical approaches differ. Never make the UI depend on a specific upstream repository.

## Safety and trust
- Use only media the user has rights and consent to animate.
- Clearly label generated or altered speech/video when disclosure is required.
- Do not build identity impersonation workflows for fraud or deception.
- Never expose local model servers, ComfyUI or arbitrary host paths to public clients.
- Store source-to-output provenance and model/version metadata.

## Exit criteria
The Lip-Sync engine is not production-ready until the benchmark passes agreed thresholds across languages, clip lengths and face profiles; output is stable over the entire clip; and a real local GPU run has been reviewed by humans. A health endpoint or successful queue submission is not evidence of Lip-Sync quality.