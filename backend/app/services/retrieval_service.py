"""
Retrieval service — converts a natural language query into ranked chunks.

Pipeline:
  1. Embed the query using EmbeddingService (task_type=retrieval_query)
  2. Run cosine similarity search via VectorRepository
  3. Filter by similarity_threshold
  4. Rerank the candidates and keep top_k
  5. Convert DB rows to RetrievedChunk Pydantic models

This service is stateless and has no awareness of context building —
that is ContextBuilderService's responsibility.
"""

import time
from typing import Optional
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import defer

from app.config.settings import settings
from app.core.logging import get_logger
from app.db.models import Document, DocumentChunk
from app.db.repositories.vector_repository import VectorRepository
from app.schemas.rag import RetrievedChunk
from app.services.context_builder_service import spread_evenly
from app.services.embedding_service import EmbeddingService
from app.services import reranker_service

logger = get_logger(__name__)


class RetrievalService:
    """
    Embeds a query and retrieves the most relevant document chunks.

    Designed for use by:
      - The /retrieval/search API endpoint directly
      - The LangGraph retrieval agent (Phase 5)
      - The ContextBuilderService
    """

    def __init__(
        self,
        session: AsyncSession,
        embedding_service: EmbeddingService,
    ) -> None:
        self._session = session
        self._vector_repo = VectorRepository(session)
        self._embedder = embedding_service

    async def search(
        self,
        *,
        query: str,
        user_id: str,
        document_ids: Optional[list[UUID]] = None,
        top_k: int = 8,
        similarity_threshold: float = 0.70,
    ) -> tuple[list[RetrievedChunk], dict]:
        """
        Embed query and retrieve similar chunks.

        Args:
            query:                Natural language query.
            user_id:              Restricts search to user's own documents.
            document_ids:         Optional scope — UUIDs of documents to search within.
            top_k:                Maximum number of chunks to return (1–20).
            similarity_threshold: Minimum similarity score to include a result.

        Returns:
            Tuple of:
              - list[RetrievedChunk]: Most relevant first.
              - dict: retrieval_metadata (timing, counts) for the API response.
        """
        t_start = time.perf_counter()

        # ── 1. Embed query ────────────────────────────────────────────────────
        t_embed_start = time.perf_counter()
        query_vector = await self._embedder.embed_query(query)
        embedding_ms = round((time.perf_counter() - t_embed_start) * 1000, 2)

        # ── 2. Vector search ──────────────────────────────────────────────────
        t_search_start = time.perf_counter()
        doc_id_strings = (
            [str(did) for did in document_ids] if document_ids else None
        )
        raw_results = await self._vector_repo.similarity_search(
            query_embedding=query_vector,
            user_id=user_id,
            document_ids=doc_id_strings,
            top_k=max(top_k, settings.RERANK_CANDIDATES) if settings.RERANKER_MODEL else top_k,
            similarity_threshold=similarity_threshold,
        )
        search_ms = round((time.perf_counter() - t_search_start) * 1000, 2)

        # ── 3. Rerank ─────────────────────────────────────────────────────────
        candidates = len(raw_results)
        t_rerank_start = time.perf_counter()
        if settings.RERANKER_MODEL:
            scores = await reranker_service.score(query, [row[0].content for row in raw_results])
            ranked = sorted(zip(scores, raw_results), key=lambda pair: pair[0], reverse=True)
            raw_results = [row for _, row in ranked[:top_k]]
        rerank_ms = round((time.perf_counter() - t_rerank_start) * 1000, 2)

        # ── 4. Map to Pydantic models ─────────────────────────────────────────
        retrieved: list[RetrievedChunk] = []
        for chunk_orm, similarity, original_filename in raw_results:
            retrieved.append(
                RetrievedChunk(
                    chunk_id=chunk_orm.id,
                    document_id=chunk_orm.document_id,
                    original_filename=original_filename,
                    chunk_index=chunk_orm.chunk_index,
                    content=chunk_orm.content,
                    similarity_score=round(similarity, 4),
                    page_number=chunk_orm.page_number,
                    chunk_metadata=chunk_orm.chunk_metadata or {},
                )
            )

        total_ms = round((time.perf_counter() - t_start) * 1000, 2)

        metadata = {
            "total_latency_ms": total_ms,
            "embedding_ms": embedding_ms,
            "search_ms": search_ms,
            "rerank_ms": rerank_ms,
            "candidates_searched": candidates,
            "chunks_returned": len(retrieved),
            "query_length": len(query),
            "document_scope": len(document_ids) if document_ids else "all",
        }

        logger.info(
            "retrieval_search_complete",
            user_id=user_id,
            query_len=len(query),
            returned=len(retrieved),
            **{f"meta_{k}": v for k, v in metadata.items()},
        )

        return retrieved, metadata

    async def fetch_document_chunks(
        self,
        *,
        user_id: str,
        document_ids: Optional[list[UUID]] = None,
        max_tokens: Optional[int] = None,
    ) -> tuple[list[RetrievedChunk], dict]:
        """
        Fetch chunks spread evenly across whole documents (no similarity search).

        Used for summaries, quizzes and flashcards, where a query like "summarize
        this" matches nothing in particular. Short documents come back complete;
        long ones are sampled from start to end to fit max_tokens.
        An empty document_ids means all of the user's documents.
        """
        t_start = time.perf_counter()

        stmt = (
            select(DocumentChunk, Document.original_filename)
            .join(Document, DocumentChunk.document_id == Document.id)
            .options(defer(DocumentChunk.embedding))
            .where(DocumentChunk.user_id == UUID(user_id))
            .order_by(Document.original_filename, Document.id, DocumentChunk.chunk_index)
        )
        if document_ids:
            stmt = stmt.where(DocumentChunk.document_id.in_(document_ids))

        result = await self._session.execute(stmt)
        rows = result.all()

        retrieved: list[RetrievedChunk] = []
        for chunk_orm, original_filename in rows:
            retrieved.append(
                RetrievedChunk(
                    chunk_id=chunk_orm.id,
                    document_id=chunk_orm.document_id,
                    original_filename=original_filename,
                    chunk_index=chunk_orm.chunk_index,
                    content=chunk_orm.content,
                    similarity_score=1.0,  # direct fetch — treat as perfectly relevant
                    page_number=chunk_orm.page_number,
                    chunk_metadata=chunk_orm.chunk_metadata or {},
                )
            )

        retrieved = spread_evenly(retrieved, max_tokens or settings.CONTEXT_MAX_TOKENS)

        total_ms = round((time.perf_counter() - t_start) * 1000, 2)
        metadata = {
            "total_latency_ms": total_ms,
            "embedding_ms": 0,
            "search_ms": total_ms,
            "candidates_searched": len(rows),
            "chunks_returned": len(retrieved),
            "chunks_total": len(rows),
            "query_length": 0,
            "document_scope": len(document_ids) if document_ids else "all",
            "mode": "direct_fetch",
        }

        logger.info(
            "retrieval_direct_fetch_complete",
            user_id=user_id,
            returned=len(retrieved),
            total=len(rows),
        )

        return retrieved, metadata
