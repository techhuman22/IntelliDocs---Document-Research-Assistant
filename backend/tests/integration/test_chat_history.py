"""Chat history must alternate question, answer, question, answer."""

from app.db.repositories.chat_repository import ChatRepository


async def test_question_is_loaded_before_its_answer(db_session, test_user):
    repo = ChatRepository(db_session)
    user_id = str(test_user.id)
    session = await repo.create_session(user_id=user_id, document_ids=[])
    ids = {"session_id": str(session.id), "user_id": user_id}
    # One transaction, so both get the same created_at. Saved answer first on purpose.
    await repo.create_assistant_message(**ids, content="answer")
    await repo.create_user_message(**ids, content="question")

    recent = await repo.get_recent_messages(**ids)
    listed, _ = await repo.list_messages(**ids)
    latest_only = await repo.get_recent_messages(**ids, limit=1)

    assert [m.content for m in recent] == ["question", "answer"]
    assert [m.content for m in listed] == ["question", "answer"]
    assert [m.content for m in latest_only] == ["answer"]
