"""ZOULA HTTP API for structured creative generation."""

from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from zoula_engine import __version__
from zoula_engine.config import settings
from zoula_engine.providers.text_generation import (
    ProviderNotConfigured,
    UnsupportedProvider,
    generate_text,
)

app = FastAPI(
    title="ZOULA",
    description="Independent creative writing and story engine",
    version=__version__,
)

TASK_GUIDANCE = {
    "story": "Write a compelling, coherent story with a clear beginning, development, and ending.",
    "scene": "Write a vivid, playable dramatic scene with setting, action, and natural dialogue.",
    "character": "Create a layered character with goals, motivation, contradictions, background, and voice.",
    "dialogue": "Write natural dialogue that reveals character and advances the situation.",
}


class GenerationRequest(BaseModel):
    task: str = Field(pattern="^(story|scene|character|dialogue)$")
    brief: str = Field(min_length=3, max_length=12000)
    language: str = Field(default="Hebrew", max_length=40)
    genre: str | None = Field(default=None, max_length=100)
    tone: str | None = Field(default=None, max_length=100)
    context: str | None = Field(default=None, max_length=8000)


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
            "creative.story": {"available": configured},
            "creative.scene": {"available": configured},
            "creative.character": {"available": configured},
            "creative.dialogue": {"available": configured},
        },
    }


@app.post("/v1/generations")
def create_generation(request: GenerationRequest) -> dict:
    guidance = TASK_GUIDANCE[request.task]
    system_prompt = (
        "You are ZOULA, a professional creative writing and story-development engine. "
        "Follow the requested language exactly. For Hebrew, write fluent, natural, "
        "high-quality Hebrew with correct right-to-left punctuation and phrasing. "
        "Do not invent factual claims when the brief requests factual material. "
        "Ask no questions; make reasonable creative choices and deliver a complete result. "
        + guidance
    )
    parts = [
        f"Language: {request.language}",
        f"Task: {request.task}",
        f"Creative brief: {request.brief}",
    ]
    if request.genre:
        parts.append(f"Genre: {request.genre}")
    if request.tone:
        parts.append(f"Tone: {request.tone}")
    if request.context:
        parts.append(f"Additional context: {request.context}")
    try:
        result = generate_text(system_prompt, "\n\n".join(parts))
    except ProviderNotConfigured:
        raise HTTPException(status_code=503, detail={"code": "provider_not_configured", "message": "Configure the API key for the selected ZOULA provider on the server."})
    except UnsupportedProvider:
        raise HTTPException(status_code=400, detail={"code": "unsupported_provider", "message": "ZOULA_PROVIDER must be openai or gemini."})
    except Exception as exc:
        raise HTTPException(status_code=502, detail={"code": "generation_failed", "message": "The selected model provider could not complete the generation."}) from exc

    return {
        "service": "zoula",
        "task": request.task,
        "language": request.language,
        "content": result.get("text", ""),
        **result,
    }
