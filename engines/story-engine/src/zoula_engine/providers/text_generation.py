"""OpenAI and Gemini text-generation adapter."""

from openai import OpenAI

from zoula_engine.config import settings


class ProviderNotConfigured(RuntimeError):
    """Raised when the selected model provider has no API key."""


class UnsupportedProvider(RuntimeError):
    """Raised when ZOULA_PROVIDER is not supported."""


def _client() -> tuple[OpenAI, str]:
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


def generate_text(system_prompt: str, user_prompt: str, json_mode: bool = False) -> dict:
    client, model = _client()
    request = {
        "model": model,
        "messages": [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": user_prompt},
        ],
        "max_tokens": settings.max_output_tokens,
    }
    if json_mode:
        request["response_format"] = {"type": "json_object"}
    result = client.chat.completions.create(**request)
    content = result.choices[0].message.content or ""
    return {"text": content, "provider": settings.provider, "model": model}
