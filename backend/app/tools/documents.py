"""
Tools that work on a user's documents.

Plain async functions: they know nothing about chat, agents or HTTP. The caller
passes a Library, which decides which documents may be read. Tools refer to
documents by file name and can never reach outside that library.

The docstrings are also what the AI model reads when choosing a tool.
"""

from dataclasses import dataclass, field
from typing import Optional
from uuid import UUID

from sqlalchemy.ext.asyncio import AsyncSession

from app.db.repositories.document_repository import DocumentRepository
from app.schemas.rag import RetrievedChunk
from app.services.chunking_service import count_tokens
from app.services.retrieval_service import RetrievalService
from app.tools import study
from app.tools.errors import ToolError
from app.tools.schemas import Extraction, Quiz, Summary

_MAX_DOCUMENTS = 500


@dataclass
class LibraryDocument:
    id: UUID
    name: str
    pages: Optional[int] = None


@dataclass
class Library:
    """The documents one caller may use, and the passages read from them so far."""

    user_id: str
    documents: list[LibraryDocument]
    retrieval: RetrievalService
    model: Optional[str] = None
    max_tokens: int = 3000  # most document text one tool call may use
    sources: list[RetrievedChunk] = field(default_factory=list)
    searched: set[UUID] = field(default_factory=set)  # chunks search_docs already returned

    def find(self, name: str) -> LibraryDocument:
        """Match a file name. Never guesses: an unclear name is an error."""
        wanted = name.strip().lower()
        exact = [d for d in self.documents if d.name.lower() == wanted]
        matches = exact or [d for d in self.documents if wanted and wanted in d.name.lower()]
        if len(matches) == 1:
            return matches[0]
        problem = "matches several documents" if matches else "is not an available document"
        names = ", ".join(f'"{d.name}"' for d in (matches or self.documents)[:20])
        raise ToolError(f'"{name}" {problem}. Use one of: {names or "(none)"}')

    def ids(self, names: list[str]) -> list[UUID]:
        """IDs for these names, or for every document when no name is given."""
        if not self.documents:
            raise ToolError("There are no processed documents to use.")
        return [d.id for d in (map(self.find, names) if names else self.documents)]

    def passages(self, chunks: list[RetrievedChunk], max_tokens: Optional[int] = None) -> str:
        """
        Format chunks as numbered passages and remember them as sources.

        Numbers keep counting across calls, so "Source 7" means one passage only.
        """
        budget = max_tokens or self.max_tokens
        known = {c.chunk_id: i for i, c in enumerate(self.sources, 1)}
        parts: list[str] = []
        for chunk in chunks:
            number = known.get(chunk.chunk_id, len(self.sources) + 1)
            page = f", Page {chunk.page_number}" if chunk.page_number is not None else ""
            part = f"[Source {number}: {chunk.original_filename}{page}]\n{chunk.content}"
            budget -= count_tokens(part)
            if budget < 0 and parts:
                break
            if number > len(self.sources):
                self.sources.append(chunk)
                known[chunk.chunk_id] = number
            parts.append(part)
        return "\n\n".join(parts)


async def open_library(
    session: AsyncSession,
    retrieval: RetrievalService,
    user_id: str,
    document_ids: Optional[list[str]] = None,
    model: Optional[str] = None,
) -> Library:
    """Build a Library from the user's processed documents, or only the selected ones."""
    rows, _ = await DocumentRepository(session).get_documents_by_user(
        UUID(user_id), status="ready", limit=_MAX_DOCUMENTS
    )
    selected = {str(i) for i in document_ids or []}
    documents: list[LibraryDocument] = []
    used: set[str] = set()
    for row in rows:
        if selected and str(row.id) not in selected:
            continue
        # Two uploads can share a name, but each needs its own to be picked by name
        name, copy = row.original_filename, 2
        while name.lower() in used:
            name, copy = f"{row.original_filename} (copy {copy})", copy + 1
        used.add(name.lower())
        documents.append(LibraryDocument(row.id, name, row.page_count))
    return Library(user_id=user_id, documents=documents, retrieval=retrieval, model=model)


async def search_docs(
    library: Library, query: str, documents: Optional[list[str]] = None, top_k: int = 6
) -> str:
    """Find passages in the user's documents that answer one question."""
    ids = library.ids(documents or [])
    # Searching again should find something new, not repeat the same passages
    found = await _search(library, query, ids, min(top_k + len(library.searched), 20))
    new = [c for c in found if c.chunk_id not in library.searched][:top_k]
    if found and not new:
        raise ToolError("No new passages. The documents probably don't say more about this.")
    library.searched.update(c.chunk_id for c in new)
    return _require(library.passages(new))


async def summarize_doc(
    library: Library, document: Optional[str] = None, focus: Optional[str] = None
) -> Summary:
    """Summarize a whole document."""
    ids = library.ids([document] if document else [])
    text = _require(library.passages(await _sample(library, ids, library.max_tokens)))
    request = f"Summarize this, focusing on: {focus}" if focus else "Summarize this."
    return await study.summarize(text, query=request, model=library.model)


async def compare_docs(
    library: Library, documents: list[str], topic: Optional[str] = None
) -> str:
    """Compare 2 to 4 documents. Returns passages from each one, so no search is needed."""
    ids = list(dict.fromkeys(library.ids(documents))) if documents else []
    if not 2 <= len(ids) <= 4:
        raise ToolError("Give the names of 2 to 4 different documents to compare.")
    names = {d.id: d.name for d in library.documents}
    share = library.max_tokens // len(ids)
    parts = []
    for doc_id in ids:
        if topic:
            chunks = await _search(library, topic, [doc_id], top_k=5)
        else:
            chunks = await _sample(library, [doc_id], share)
        text = library.passages(chunks, share) or "(no readable text)"
        parts.append(f"=== {names[doc_id]} ===\n{text}")
    return "\n\n".join(parts)


async def extract_info(
    library: Library, fields: list[str], document: Optional[str] = None
) -> Extraction:
    """Look up several facts at once, such as names, dates and amounts."""
    fields = list(dict.fromkeys(f.strip() for f in fields if f.strip()))[:8]
    if not fields:
        raise ToolError("Say which fields to extract.")
    ids = library.ids([document] if document else [])
    per_field = [await _search(library, name, ids, top_k=4) for name in fields]
    # Take the best match for every field first, then the second best, and so on
    ranked = [c for rank in range(4) for found in per_field for c in found[rank : rank + 1]]
    unique = list({c.chunk_id: c for c in ranked}.values())
    text = _require(library.passages(unique))
    result = await study.extract(text, fields, model=library.model)
    for item in result.items:
        if item.source is not None and not 1 <= item.source <= len(library.sources):
            item.source = None
    return result


async def generate_quiz(
    library: Library,
    document: Optional[str] = None,
    topic: Optional[str] = None,
    num_questions: int = 5,
    difficulty: str = "mixed",
) -> Quiz:
    """Write quiz questions with answers from a document."""
    ids = library.ids([document] if document else [])
    if topic:
        chunks = await _search(library, topic, ids, top_k=8)
    else:
        chunks = await _sample(library, ids, library.max_tokens)
    return await study.generate_quiz(
        _require(library.passages(chunks)),
        num_questions=max(1, min(num_questions, 10)),
        difficulty=difficulty,
        query=f"Create a quiz about {topic}." if topic else "Create a quiz.",
        model=library.model,
    )


async def _search(
    library: Library, query: str, ids: list[UUID], top_k: int
) -> list[RetrievedChunk]:
    chunks, _ = await library.retrieval.search(
        query=query,
        user_id=library.user_id,
        document_ids=ids,
        top_k=top_k,
        similarity_threshold=0.0,  # the reader judges relevance, see evals/README.md
    )
    return chunks


async def _sample(library: Library, ids: list[UUID], max_tokens: int) -> list[RetrievedChunk]:
    """Passages spread evenly from start to end."""
    chunks, _ = await library.retrieval.fetch_document_chunks(
        user_id=library.user_id, document_ids=ids, max_tokens=max_tokens
    )
    return chunks


def _require(text: str) -> str:
    if not text:
        raise ToolError("No readable text was found in these documents.")
    return text
