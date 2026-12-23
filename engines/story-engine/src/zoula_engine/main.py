"""ZOULA HTTP API for structured creative generation."""

import json

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field, ValidationError

from zoula_engine import __version__
from zoula_engine.config import settings
from zoula_engine.providers.text_generation import (
    ProviderNotConfigured,
    UnsupportedProvider,
    generate_text,
)
from zoula_engine.schemas import OUTPUT_MODELS

app = FastAPI(
    title="ZOULA",
    description="Independent creative writing and story-development engine",
    version=__version__,
)

TASK_GUIDANCE = {
    "story": "Develop a complete story with a compelling causal arc, beginning, middle and ending.",
    "logline": "Write a precise, compelling professional logline with protagonist, objective, conflict and stakes.",
    "synopsis": "Write a coherent synopsis with a clear ending and differentiated main characters.",
    "treatment": "Write a cinematic treatment describing the complete experience and visual language.",
    "outline": "Create a structured act outline with objectives, turning points and story beats.",
    "beat_sheet": "Create a numbered beat sheet; every beat must change the plot or emotional state.",
    "scene": "Write a playable dramatic scene with visual action, conflict and natural dialogue.",
    "character": "Create a layered, psychologically coherent character with a distinct voice and arc.",
    "dialogue": "Write natural dialogue that reveals character and advances the situation.",
    "series_bible": "Create a consistent series bible with world rules, characters, locations, timeline and canon facts.",
    "screenplay": "Create a structured screenplay with stable scene IDs, headings, action and dialogue.",
    "story_review": "Act as a rigorous story editor. Diagnose structure, pacing, character consistency and dialogue, then give actionable revisions.",
    "continuity_review": "Audit supplied project documents for contradictions in timeline, character facts, locations and world rules. Report evidence and suggested fixes; do not invent missing facts.",
}


class GenerationRequest(BaseModel):
    task: str = Field(
        pattern="^(story|logline|synopsis|treatment|outline|beat_sheet|scene|character|dialogue|series_bible|screenplay|story_review|continuity_review)$"
    )
    brief: str = Field(min_length=3, max_length=12000)
    language: str = Field(default="Hebrew", max_length=40)
    genre: str | None = Field(default=None, max_length=100)
    tone: str | None = Field(default=None, max_length=100)
    context: str | None = Field(default=None, max_length=8000)
    audience: str | None = Field(default=None, max_length=200)
    format: str | None = Field(default=None, max_length=100)
    target_duration: str | None = Field(default=None, max_length=100)
    constraints: list[str] = Field(default_factory=list, max_length=30)


@app.get("/health")
def health() -> dict:
    return {"status": "ok", "service": "zoula", "version": __version__}


@app.get("/v1/capabilities")
def capabilities() -> dict:
    configured = (
        bool(settings.openai_api_key) if settings.provider == "openai"
        else bool(settings.gemini_api_key) if settings.provider == "gemini"
        else False
    )
    return {
        "service": "zoula",
        "version": __version__,
        "provider": settings.provider,
        "capabilities": {
            f"creative.{task}": {"available": configured, "output_schema": model.__name__}
            for task, model in OUTPUT_MODELS.items()
        },
    }


@app.post("/v1/generations")
def create_generation(request: GenerationRequest) -> dict:
    output_model: type[BaseModel] = OUTPUT_MODELS[request.task]
    system_prompt = (
        "You are ZOULA, a professional creative development engine and experienced writers' room. "
        "Follow the requested language exactly. For Hebrew, write fluent, natural, high-quality Hebrew. "
        "Respect explicitly identified canon and supplied constraints. Treat unapproved project documents as draft references, not established canon. Do not silently promote drafts to canon or invent continuity facts that contradict approved context. "
        "Return only a valid JSON object matching the required output structure. No markdown fences, "
        "preface or commentary. Use complete, specific creative content rather than placeholders. "
        "For Hebrew dialogue, use natural contemporary spoken Hebrew unless the brief specifies otherwise. "
        + TASK_GUIDANCE[request.task]
    )
    parts = [
        f"Language: {request.language}",
        f"Task: {request.task}",
        f"Required JSON schema model: {output_model.__name__}",
        f"Creative brief: {request.brief}",
    ]
    if request.genre:
        parts.append(f"Genre: {request.genre}")
    if request.tone:
        parts.append(f"Tone: {request.tone}")
    if request.context:
        parts.append(f"Project context and canon: {request.context}")
    if request.audience:
        parts.append(f"Target audience: {request.audience}")
    if request.format:
        parts.append(f"Production format: {request.format}")
    if request.target_duration:
        parts.append(f"Target duration: {request.target_duration}")
    if request.constraints:
        parts.append("Constraints:\n- " + "\n- ".join(request.constraints))
    parts.append(
        "The JSON object must contain all required fields. Use empty arrays only when a list is genuinely not applicable. "
        "Do not omit required narrative details."
    )

    try:
        result = generate_text(system_prompt, "\n\n".join(parts), json_mode=True)
    except ProviderNotConfigured:
        raise HTTPException(status_code=503, detail={"code": "provider_not_configured", "message": "Configure the API key for the selected ZOULA provider on the server."})
    except UnsupportedProvider:
        raise HTTPException(status_code=400, detail={"code": "unsupported_provider", "message": "ZOULA_PROVIDER must be openai or gemini."})
    except Exception as exc:
        raise HTTPException(status_code=502, detail={"code": "generation_failed", "message": "The selected model provider could not complete the generation."}) from exc

    raw_text = result.get("text", "")
    try:
        structured = output_model.model_validate_json(raw_text)
    except (ValidationError, ValueError, TypeError) as exc:
        raise HTTPException(
            status_code=502,
            detail={
                "code": "invalid_structured_output",
                "message": "The model response did not satisfy the required creative document schema.",
                "schema": output_model.__name__,
            },
        ) from exc

    structured_data = structured.model_dump(mode="json")
    content = json.dumps(structured_data, ensure_ascii=False, indent=2)
    return {
        "service": "zoula",
        "task": request.task,
        "language": request.language,
        "content": content,
        "structured": structured_data,
        "schema": output_model.__name__,
        "schema_version": "1.0",
        "provider": result.get("provider", settings.provider),
        "model": result.get("model"),
    }
