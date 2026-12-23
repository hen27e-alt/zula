# ZOULA Phase 4 — Story & Creative Intelligence Specification
Status: target domain and behavior; implementation must be schema-driven and tested with real provider calls before production claims.

## Product objective
Transform the current four-prompt story endpoint into a persistent creative development environment that can support film, series, short film, commercial, brand content, music video, YouTube and social formats.

The system must preserve project canon and creative intent across multiple generations. A prompt is an instruction, not the project database.

## Creative project lifecycle
1. Intake: structured brief, medium, audience, language, duration, genre, tone, constraints and references.
2. Concept: ideas, logline, premise and creative direction.
3. Development: synopsis, treatment, outline and beat sheet.
4. Canon: series/project bible, characters, relationships, world rules, locations, timeline and approved facts.
5. Script: screenplay or format-specific script with stable scene IDs and structured dialogue.
6. Review: story editor critique, continuity checks, revision notes and human approval.
7. Handoff: approved scene and script versions become input to Director/Shot Planning.

## Document types
- CreativeBrief
- ConceptPack
- Logline
- Synopsis
- Treatment
- Outline
- BeatSheet
- ProjectBible / SeriesBible
- CharacterBible
- LocationBible
- Timeline
- Screenplay
- Scene
- DialogueDraft
- RevisionNotes
- ContinuityReport

Every document has a stable ID, immutable numbered versions, language, source, creator, timestamp and references to the project canon it used.

## Structured screenplay format
A screenplay response should be structured, not only a markdown blob:
- document metadata: title, language, format, version, target duration;
- scene: stable scene_id, sequence number, INT/EXT, location, time of day, summary;
- action blocks;
- character cues;
- dialogue blocks, parentheticals and delivery notes;
- transitions and optional production notes.
Rendered text (e.g. screenplay layout) is generated from this canonical structure.

## Character model
Character profile includes:
- stable character_id and canonical name/aliases;
- age range only when creatively relevant;
- narrative function;
- objective, need, fear, wound, flaw, contradiction and stakes;
- voice, diction, rhythm and dialogue constraints;
- relationships and relationship changes;
- backstory and secrets with visibility boundaries;
- character arc across story/season/episode;
- visual identity reference links (future visual pipeline);
- canonical facts and explicit unknowns.

Never silently rewrite approved canonical facts. A proposed change creates a revision and identifies downstream scenes that may be affected.

## Project canon and memory
Memory is retrieval over approved project records, not a single ever-growing prompt.
- Separate canon facts from drafts, hypotheses and discarded ideas.
- Store provenance: document/version/scene that supports each fact.
- Resolve conflicts by approval and recency policy; never hide a contradiction.
- Build context packs per generation: relevant characters, locations, timeline, style guide, prior scenes and user constraints.
- Enforce context budgets and deterministic ordering.
- Return sources used and unresolved contradictions with the generation result.

## Agent responsibilities
Initial logical agents:
- Story Agent: ideation, structure, scene and screenplay drafting.
- Story Editor: critique, pacing, character consistency, dialogue quality and continuity checks.
- Canon Curator: extracts candidate facts from approved material; human or policy approval before promotion to canon.
- Later Director Agent: converts approved script into shot lists, coverage and visual direction. Keep it separate from writer responsibilities.

Agents may share a provider but must have separate role prompts, input contracts, tool permissions, output schemas and evaluation suites. Agent labels do not imply autonomous quality: outputs remain proposals until validated/approved.

## Generation contract
Every generation request includes:
- project_id and document context;
- task type and structured brief;
- target language and locale;
- genre, tone, audience and medium;
- canon references and selected version IDs;
- constraints and excluded material;
- output schema version;
- idempotency/correlation IDs.

Every response includes:
- validated structured document;
- readable rendering;
- provider/model metadata;
- source versions used;
- warnings and continuity conflicts;
- generation ID and usage/cost metadata;
- validation status.

If structured output fails validation, the system may perform a bounded repair pass. If repair fails, return an explicit validation error; do not store malformed content as approved canon.

## Evaluation
Maintain a versioned evaluation set in Hebrew and English:
- premise clarity and originality;
- narrative causality and structure;
- character voice differentiation;
- dialogue naturalness;
- scene playability and visual action;
- continuity consistency;
- format correctness;
- instruction adherence;
- RTL/LTR mixed text correctness.

Use human review for subjective creative quality. Automated scores are signals, not proof of quality. Do not train or fine-tune on user content without explicit authorization and appropriate rights.

## Phase 4 acceptance criteria
- A user can create a creative project and persist a structured brief.
- Generate concept, logline, synopsis, character profiles and scene drafts through the job system.
- Persist each output as a versioned CreativeDocument.
- Reopen a project and retrieve the same canonical context.
- Story Editor identifies known planted continuity errors in test fixtures.
- Canon promotion requires explicit approval and records provenance.
- Hebrew, English and mixed-direction text tests pass.
- Provider unavailable, malformed JSON and exhausted repair paths return explicit safe errors.
- No generation is labelled approved or canonical automatically.
