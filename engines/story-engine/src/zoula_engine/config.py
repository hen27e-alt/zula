"""Environment-based configuration for ZOULA."""

from dataclasses import dataclass
import os

from dotenv import load_dotenv

load_dotenv()


@dataclass(frozen=True)
class Settings:
    environment: str = os.getenv("ZOULA_ENV", "development")
    log_level: str = os.getenv("ZOULA_LOG_LEVEL", "INFO")
    provider: str = os.getenv("ZOULA_PROVIDER", "groq").strip().lower()
    openai_api_key: str = os.getenv("OPENAI_API_KEY", "")
    gemini_api_key: str = os.getenv("GEMINI_API_KEY", "")
    groq_api_key: str = os.getenv("GROQ_API_KEY", "")
    openai_model: str = os.getenv("ZOULA_OPENAI_MODEL", "gpt-4o-mini")
    gemini_model: str = os.getenv("ZOULA_GEMINI_MODEL", "gemini-2.5-flash")
    groq_model: str = os.getenv("ZOULA_GROQ_MODEL", "llama-3.3-70b-versatile")
    max_output_tokens: int = int(os.getenv("ZOULA_MAX_OUTPUT_TOKENS", "3000"))


settings = Settings()
