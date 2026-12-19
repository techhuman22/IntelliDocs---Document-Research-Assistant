"""
Shared LLM layer — the only place that knows which provider we use.

Everything else calls get_llm(). To add a provider or let users switch models,
change this file only.
"""

from typing import Optional

from groq import RateLimitError
from langchain_core.language_models import BaseChatModel
from langchain_groq import ChatGroq

from app.config.settings import settings


def get_llm(
    *,
    model: Optional[str] = None,
    fast: bool = False,
    temperature: float = 0.0,
) -> BaseChatModel:
    """
    Return a chat model.

    model picks a specific model. Without it, fast=True uses the small model
    (routing, short messages) and fast=False the main one.
    """
    return ChatGroq(
        model=model or (settings.GROQ_FAST_MODEL if fast else settings.GROQ_MODEL),
        api_key=settings.GROQ_API_KEY,
        temperature=temperature,
        max_retries=settings.LLM_MAX_RETRIES,
    )


def describe_error(exc: Exception) -> str:
    """Turn an LLM failure into a message a user can act on."""
    if isinstance(exc, RateLimitError):
        return (
            "This model's free usage limit has been reached. "
            "Pick another model or try again later."
        )
    return "The AI model could not answer. Please try again."
