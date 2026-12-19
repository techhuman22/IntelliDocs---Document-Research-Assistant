"""spread_evenly must cover a whole document, not just its beginning."""

from uuid import uuid4

from app.schemas.rag import RetrievedChunk
from app.services.chunking_service import count_tokens
from app.services.context_builder_service import ContextBuilderService, spread_evenly

DOC_ID = uuid4()


def _chunks(n: int, words: int = 100) -> list[RetrievedChunk]:
    return [
        RetrievedChunk(
            chunk_id=uuid4(),
            document_id=DOC_ID,
            original_filename="book.pdf",
            chunk_index=i,
            content="word " * words,
            similarity_score=1.0,
            page_number=i + 1,
            chunk_metadata={},
        )
        for i in range(n)
    ]


def test_short_document_is_returned_whole():
    chunks = _chunks(5)
    assert spread_evenly(chunks, max_tokens=4000) == chunks


def test_long_document_is_covered_from_start_to_end_in_order():
    picked = [c.chunk_index for c in spread_evenly(_chunks(200), max_tokens=2000)]

    assert picked[0] == 0 and picked[-1] == 199
    assert picked == sorted(set(picked))
    gaps = [b - a for a, b in zip(picked, picked[1:])]
    assert max(gaps) - min(gaps) <= 1


def test_result_fits_budget_and_builder_keeps_every_pick():
    picked = spread_evenly(_chunks(200), max_tokens=2000)
    built = ContextBuilderService(max_tokens=2000).build(query="", chunks=picked)

    assert len(built.chunks) == len(picked)
    assert sum(count_tokens(c.content) for c in built.chunks) <= 2000


def test_empty_and_oversized_chunks():
    assert spread_evenly([], max_tokens=100) == []
    assert len(spread_evenly(_chunks(3, words=500), max_tokens=100)) == 1
