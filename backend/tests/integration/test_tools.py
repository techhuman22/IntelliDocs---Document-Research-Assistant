"""Summary, quiz and flashcard endpoints, with the LLM call mocked."""

from unittest.mock import AsyncMock
from uuid import uuid4

import pytest

from app.tools.schemas import Flashcard, Flashcards, Quiz, QuizQuestion, Summary

RESULTS = {
    "summary": Summary(
        short_summary="S", detailed_summary="D", bullet_points=[], key_topics=[], word_count=1
    ),
    "quiz": Quiz(
        topic="T",
        difficulty="easy",
        total_questions=99,  # wrong on purpose: the tool must count for itself
        questions=[
            QuizQuestion(
                question_number=1,
                question_type="conceptual",
                difficulty="easy",
                question="Q",
                answer="A",
                explanation="E",
            )
        ],
    ),
    "flashcards": Flashcards(cards=[Flashcard(front="F", back="B", topic="T")]),
}


@pytest.fixture
def generate(monkeypatch):
    async def fake(schema, system, human, temperature, model):
        return next(r for r in RESULTS.values() if isinstance(r, schema)).model_copy()

    mock = AsyncMock(side_effect=fake)
    monkeypatch.setattr("app.tools.study._generate", mock)
    return mock


@pytest.mark.parametrize("tool", ["summary", "quiz", "flashcards"])
async def test_tool_covers_whole_document_in_one_llm_call(
    tool, client, auth_headers, ready_document_id, generate
):
    response = await client.post(
        f"/api/v1/tools/{tool}",
        json={"document_ids": [ready_document_id]},
        headers=auth_headers,
    )

    assert response.status_code == 200, response.text
    data = response.json()
    assert data["chunks_total"] == 40
    assert 1 < data["chunks_used"] < 40
    generate.assert_awaited_once()
    prompt = generate.await_args.args[2]
    assert "Section 0." in prompt and "Section 39." in prompt
    if tool == "quiz":
        assert data["total_questions"] == 1
    if tool == "flashcards":
        assert data["total"] == 1


async def test_no_content_returns_422(client, auth_headers, generate):
    response = await client.post(
        "/api/v1/tools/summary", json={"document_ids": [str(uuid4())]}, headers=auth_headers
    )
    assert response.status_code == 422
    generate.assert_not_awaited()


async def test_cannot_read_another_users_document(
    client, db_session, ready_document_id, generate
):
    from app.core.security import create_access_token
    from app.db.models import User

    other = User(email="other@example.com", password_hash="unused")
    db_session.add(other)
    await db_session.flush()

    response = await client.post(
        "/api/v1/tools/summary",
        json={"document_ids": [ready_document_id]},
        headers={"Authorization": f"Bearer {create_access_token(str(other.id))}"},
    )
    assert response.status_code == 422
    generate.assert_not_awaited()
