"""Which documents the tools may use, checked against a real database."""

from unittest.mock import MagicMock
from uuid import UUID, uuid4

from app.db.models import Document
from app.services.retrieval_service import RetrievalService
from app.tools.documents import open_library


async def test_only_the_users_processed_documents(
    db_session, test_user, ready_document_id, uploaded_document_id
):
    library = await open_library(db_session, MagicMock(), str(test_user.id))
    assert [str(d.id) for d in library.documents] == [ready_document_id]


async def test_selecting_someone_elses_document_gives_nothing(db_session, ready_document_id):
    library = await open_library(db_session, MagicMock(), str(uuid4()), [ready_document_id])
    assert library.documents == []


async def test_documents_with_the_same_name_can_be_told_apart(
    db_session, test_user, ready_document_id, uploaded_document_id
):
    first = await db_session.get(Document, UUID(ready_document_id))
    second = await db_session.get(Document, UUID(uploaded_document_id))
    second.status, second.original_filename = "ready", first.original_filename
    await db_session.flush()

    library = await open_library(db_session, MagicMock(), str(test_user.id))

    names = {d.name for d in library.documents}
    assert names == {first.original_filename, f"{first.original_filename} (copy 2)"}
    assert {str(library.find(n).id) for n in names} == {ready_document_id, uploaded_document_id}


async def test_whole_document_is_sampled_from_the_database(
    db_session, test_user, ready_document_id
):
    retrieval = RetrievalService(session=db_session, embedding_service=MagicMock())
    library = await open_library(db_session, retrieval, str(test_user.id))
    chunks, _ = await retrieval.fetch_document_chunks(
        user_id=library.user_id, document_ids=library.ids([]), max_tokens=library.max_tokens
    )
    assert library.passages(chunks)
    pages = [c.page_number for c in library.sources]
    assert pages[0] == 1 and pages[-1] == 40
