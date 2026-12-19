"""Search must return the reranker's order, or vector order when it is off."""

from types import SimpleNamespace
from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.config.settings import settings
from app.services.retrieval_service import RetrievalService


@pytest.fixture
def service():
    rows = [
        (
            SimpleNamespace(
                id=uuid4(), document_id=uuid4(), chunk_index=i, content=f"chunk {i}",
                page_number=1, chunk_metadata={},
            ),
            0.9 - i / 10,
            "a.pdf",
        )
        for i in range(4)
    ]
    svc = RetrievalService(session=AsyncMock(), embedding_service=AsyncMock())
    svc._vector_repo = AsyncMock()
    svc._vector_repo.similarity_search.side_effect = lambda **kw: rows[: kw["top_k"]]
    return svc


async def _search(service, top_k=2):
    chunks, _ = await service.search(query="q", user_id="u", top_k=top_k, similarity_threshold=0)
    return [c.chunk_index for c in chunks]


async def test_reranker_can_promote_a_low_vector_match(service, monkeypatch):
    monkeypatch.setattr(settings, "RERANKER_MODEL", "some-model")
    monkeypatch.setattr(
        "app.services.reranker_service.score", AsyncMock(return_value=[0.1, 0.2, 0.3, 0.9])
    )
    assert await _search(service) == [3, 2]


async def test_without_reranker_keeps_vector_order(service, monkeypatch):
    monkeypatch.setattr(settings, "RERANKER_MODEL", "")
    assert await _search(service) == [0, 1]
