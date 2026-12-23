# ZOULA — Creative & Story Engine

ZOULA is an independent creative engine for stories, scripts, characters, scenes, and narrative development. It is designed to connect to NEXUS through a versioned HTTP API while remaining independently deployable.

## Current implementation

- FastAPI service with health and capability endpoints.
- Structured generation endpoint for story, scene, character, and dialogue tasks.
- OpenAI and Google Gemini provider selection through environment configuration.
- Hebrew-first prompt instructions with configurable output language.
- Explicit provider errors when credentials are missing; no fake generated responses.

## Run locally

Requires Python 3.11+.

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
pip install -e ".[dev]"
Copy-Item .env.example .env
# Configure OPENAI_API_KEY or GEMINI_API_KEY in .env
uvicorn zoula_engine.main:app --reload --host 127.0.0.1 --port 8102
```

## API

- `GET /health` — process health.
- `GET /v1/capabilities` — configured capabilities.
- `POST /v1/generations` — generate a story, scene, character, or dialogue.

Interactive API docs are available at `/docs`.

## Configuration

See `.env.example`. Provider credentials must remain server-side in an untracked local `.env` or secret manager. Never commit real keys.

## Tests

```powershell
pip install -e ".[dev]"
pytest
```

Tests cover health, capability reporting, input validation, and missing provider configuration. They do not claim that live model generation works without a configured provider key.

## NEXUS integration

NEXUS should connect to ZOULA over its versioned HTTP API. ZOULA can later call ALPHA through an explicit adapter/workflow to turn approved scripts into narration. Keep both services independent; do not import their internal Python packages into NEXUS.


## Structured creative documents

The generation endpoint validates provider output against versioned Pydantic document models.
Supported task types:

- `story`
- `logline`
- `synopsis`
- `treatment`
- `outline`
- `beat_sheet`
- `character`
- `scene`
- `dialogue`
- `series_bible`
- `screenplay`
- `story_review`
- `continuity_review`

Successful responses include `structured`, `schema` and `schema_version` in addition to the readable JSON `content`. Invalid or incomplete model output returns `invalid_structured_output`; it is never presented as a successful creative document.

This engine currently validates and returns documents but does not yet persist project documents or manage immutable versions. That persistence belongs to the API's creative-project domain layer and is still under implementation.
