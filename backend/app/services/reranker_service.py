"""
Reranker — reorders search results by reading the question and chunk together.

Vector search compares two separately made embeddings, which is fast but rough.
A cross-encoder reads both texts at once: slower, but better at putting the
right chunk first. Runs locally and is loaded on first use, like the embedder.
"""

import asyncio
import threading

from app.config.settings import settings
from app.core.logging import get_logger

logger = get_logger(__name__)

_model = None
_model_lock = threading.Lock()


def _get_model():
    global _model
    with _model_lock:
        if _model is None:
            from sentence_transformers import CrossEncoder

            logger.info("reranker_loading", model=settings.RERANKER_MODEL)
            _model = CrossEncoder(settings.RERANKER_MODEL, max_length=512, device="cpu")
    return _model


def score_sync(query: str, texts: list[str]) -> list[float]:
    """Return one relevance score per text. Higher is better."""
    if not texts:
        return []
    return [float(s) for s in _get_model().predict([(query, t) for t in texts])]


async def score(query: str, texts: list[str]) -> list[float]:
    return await asyncio.to_thread(score_sync, query, texts)
