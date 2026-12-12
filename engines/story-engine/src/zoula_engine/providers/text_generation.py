"""OpenAI, Gemini, and Groq (free) text-generation adapter.

ZOULA_PROVIDER=groq  → uses Groq free-tier API (default)
ZOULA_PROVIDER=openai → uses OpenAI
ZOULA_PROVIDER=gemini → uses Gemini via OpenAI-compatible endpoint
"""

from openai import OpenAI

from zoula_engine.config import settings


class ProviderNotConfigured(RuntimeError):
    """Raised when the selected model provider has no API key."""


class UnsupportedProvider(RuntimeError):
    """Raised when ZOULA_PROVIDER is not supported."""


def _client() -> tuple[OpenAI, str]:
    if settings.provider == "groq":
        if not settings.groq_api_key:
            raise ProviderNotConfigured(
                "GROQ_API_KEY is not configured. "
                "Get a free key at https://console.groq.com and set GROQ_API_KEY in C:\\zula\\engines\\story-engine\\.env"
            )
        return (
            OpenAI(
                api_key=settings.groq_api_key,
                base_url="https://api.groq.com/openai/v1",
            ),
            settings.groq_model,
        )

    if settings.provider == "openai":
        if not settings.openai_api_key:
            raise ProviderNotConfigured("OPENAI_API_KEY is not configured")
        return OpenAI(api_key=settings.openai_api_key), settings.openai_model

    if settings.provider == "gemini":
        if not settings.gemini_api_key:
            raise ProviderNotConfigured("GEMINI_API_KEY is not configured")
        return (
            OpenAI(
                api_key=settings.gemini_api_key,
                base_url="https://generativelanguage.googleapis.com/v1beta/openai/",
            ),
            settings.gemini_model,
        )

    raise UnsupportedProvider(f"Unsupported provider: {settings.provider}")


def generate_text(system_prompt: str, user_prompt: str) -> dict:
    client, model = _client()
    result = client.chat.completions.create(
        model=model,
        messages=[
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        max_tokens=settings.max_output_tokens,
    )
    content = result.choices[0].message.content or ""
    return {"text": content, "provider": settings.provider, "model": model}
