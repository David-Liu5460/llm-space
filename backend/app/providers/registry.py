"""Provider factory."""
from app.config import settings
from app.providers.base import ILLMProvider
from app.providers.openai_compatible import OpenAICompatibleProvider
from app.providers.anthropic import AnthropicProvider


def get_provider(name: str) -> ILLMProvider:
    if name == "doubao":
        if not settings.ark_api_key:
            raise ValueError("ARK_API_KEY is not configured")
        return OpenAICompatibleProvider(settings.ark_api_key, settings.ark_base_url)
    if name == "openai":
        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY is not configured")
        return OpenAICompatibleProvider(settings.openai_api_key, settings.openai_base_url)
    if name == "anthropic":
        if not settings.anthropic_api_key:
            raise ValueError("ANTHROPIC_API_KEY is not configured")
        return AnthropicProvider(settings.anthropic_api_key)
    raise ValueError(f"Unknown provider: {name}. Supported: doubao, openai, anthropic")
