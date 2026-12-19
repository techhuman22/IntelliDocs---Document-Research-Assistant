"""
Tools API — dedicated endpoints for Summary, Quiz, and Flashcards.

Each endpoint loads text spread across the selected documents, calls the shared
tool function in app.tools.study, and returns structured JSON for the frontend.
"""

import time
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field

from app.api.dependencies import get_current_active_user, get_retrieval_service
from app.core.logging import get_logger
from app.db.models import User
from app.schemas.rag import BuiltContext
from app.services.context_builder_service import ContextBuilderService
from app.services.retrieval_service import RetrievalService
from app.tools import study
from app.tools.schemas import Flashcards, Quiz, Summary

logger = get_logger(__name__)
router = APIRouter()


# ── Request / Response schemas ────────────────────────────────────────────────

class ToolRequest(BaseModel):
    document_ids: list[UUID] = Field(default_factory=list)
    query: str = ""
    num_items: int = Field(default=5, ge=1, le=20)
    difficulty: str = Field(default="mixed")


class ToolStats(BaseModel):
    """chunks_used < chunks_total means the result is based on excerpts."""

    chunks_used: int
    chunks_total: int
    latency_ms: int


class SummaryResponse(Summary, ToolStats):
    pass


class QuizResponse(Quiz, ToolStats):
    pass


class FlashcardsResponse(Flashcards, ToolStats):
    total: int


# ── Helpers ───────────────────────────────────────────────────────────────────

async def _load_context(
    retrieval: RetrievalService,
    user: User,
    document_ids: list[UUID],
) -> tuple[BuiltContext, int]:
    """Return the document context and the total number of chunks available."""
    chunks, meta = await retrieval.fetch_document_chunks(
        user_id=str(user.id), document_ids=document_ids
    )
    if not chunks:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail="No document content found. Please upload a document and click 'Process' on the Documents page first.",
        )
    return ContextBuilderService().build(query="", chunks=chunks), meta["chunks_total"]


def _stats(context: BuiltContext, chunks_total: int, started: float) -> dict:
    return {
        "chunks_used": len(context.chunks),
        "chunks_total": chunks_total,
        "latency_ms": int((time.perf_counter() - started) * 1000),
    }


# ── Endpoints ─────────────────────────────────────────────────────────────────

@router.post("/tools/summary", response_model=SummaryResponse)
async def generate_summary(
    body: ToolRequest,
    current_user: User = Depends(get_current_active_user),
    retrieval: RetrievalService = Depends(get_retrieval_service),
) -> SummaryResponse:
    started = time.perf_counter()
    context, total = await _load_context(retrieval, current_user, body.document_ids)
    result = await study.summarize(context.context_text)
    logger.info("tools_summary_done", user_id=str(current_user.id))
    return SummaryResponse(**result.model_dump(), **_stats(context, total, started))


@router.post("/tools/quiz", response_model=QuizResponse)
async def generate_quiz(
    body: ToolRequest,
    current_user: User = Depends(get_current_active_user),
    retrieval: RetrievalService = Depends(get_retrieval_service),
) -> QuizResponse:
    started = time.perf_counter()
    context, total = await _load_context(retrieval, current_user, body.document_ids)
    result = await study.generate_quiz(
        context.context_text,
        num_questions=body.num_items,
        difficulty=body.difficulty,
    )
    logger.info("tools_quiz_done", user_id=str(current_user.id), questions=result.total_questions)
    return QuizResponse(**result.model_dump(), **_stats(context, total, started))


@router.post("/tools/flashcards", response_model=FlashcardsResponse)
async def generate_flashcards(
    body: ToolRequest,
    current_user: User = Depends(get_current_active_user),
    retrieval: RetrievalService = Depends(get_retrieval_service),
) -> FlashcardsResponse:
    started = time.perf_counter()
    context, total = await _load_context(retrieval, current_user, body.document_ids)
    result = await study.generate_flashcards(context.context_text, num_cards=body.num_items)
    logger.info("tools_flashcards_done", user_id=str(current_user.id), cards=len(result.cards))
    return FlashcardsResponse(
        **result.model_dump(),
        total=len(result.cards),
        **_stats(context, total, started),
    )
