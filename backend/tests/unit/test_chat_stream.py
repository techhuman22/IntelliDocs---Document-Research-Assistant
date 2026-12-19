"""
Chat streaming, run through the real LangGraph workflow with a fake LLM.

Guards against the old bug where streaming ran the whole pipeline twice.
"""

from types import SimpleNamespace
from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import pytest
from langchain_core.language_models import GenericFakeChatModel
from langchain_core.messages import AIMessage

from app.config.settings import settings
from app.schemas.rag import RetrievedChunk
from app.services.chat_service import ChatService, cited_sources
from app.tools.schemas import Summary

SUMMARY = Summary(
    short_summary="Short.",
    detailed_summary="Detailed.",
    bullet_points=["Point"],
    key_topics=["Topic"],
    word_count=1,
)


@pytest.fixture
def chunk() -> RetrievedChunk:
    return RetrievedChunk(
        chunk_id=uuid4(),
        document_id=uuid4(),
        original_filename="notes.pdf",
        chunk_index=0,
        content="Revenue grew 12%.",
        similarity_score=0.9,
        page_number=4,
        chunk_metadata={},
    )


@pytest.fixture
def service(chunk, monkeypatch) -> ChatService:
    monkeypatch.setattr(settings, "AGENT_ENABLED", False)  # test the pipeline, not the agent
    retrieval = MagicMock()
    retrieval.search = AsyncMock(return_value=([chunk], {}))
    retrieval.fetch_document_chunks = AsyncMock(return_value=([chunk], {"chunks_total": 1}))

    svc = ChatService(session=AsyncMock(), retrieval_service=retrieval)
    repo = AsyncMock()
    repo.create_session.return_value = SimpleNamespace(id=uuid4(), message_count=0)
    repo.get_recent_messages.return_value = []
    repo.create_assistant_message.return_value = SimpleNamespace(id=uuid4())
    svc._chat_repo = repo
    return svc


def _fake_llm(monkeypatch, module: str, reply: str) -> AsyncMock:
    ainvoke = AsyncMock(return_value=AIMessage(content=reply))
    monkeypatch.setattr(f"{module}.get_llm", lambda **_: SimpleNamespace(ainvoke=ainvoke))
    return ainvoke


async def _collect(service: ChatService, **kwargs):
    return [e async for e in service.stream(user_id=str(uuid4()), **kwargs)]


async def test_question_runs_pipeline_once(monkeypatch, service):
    router = _fake_llm(monkeypatch, "app.agents.router_agent", "qa")
    answer = _fake_llm(monkeypatch, "app.agents.final_response_agent", "12% [Source 1]")

    events = await _collect(service, query="How much did revenue grow?", document_ids=[])

    assert router.await_count == 1
    assert answer.await_count == 1
    service._retrieval_service.search.assert_awaited_once()

    assert [e.data["agent"] for e in events[:-1]] == ["router", "retrieval", "final_response"]
    final = events[-1]
    assert final.event_type == "final"
    assert final.data["response"] == "12% [Source 1]"
    assert final.data["citations"][0]["page_number"] == 4
    assert final.data["citations"][0]["content"] == "Revenue grew 12%."
    assert len(final.data["agent_trace"]) == 3


async def test_summary_uses_shared_tool_and_whole_document(monkeypatch, service):
    _fake_llm(monkeypatch, "app.agents.router_agent", "summary")
    summarize = AsyncMock(return_value=SUMMARY)
    monkeypatch.setattr("app.agents.summary_agent.summarize", summarize)

    events = await _collect(service, query="Summarize this", document_ids=[str(uuid4())])

    summarize.assert_awaited_once()
    service._retrieval_service.fetch_document_chunks.assert_awaited_once()
    assert events[-1].data["intent"] == "summary"
    assert events[-1].data["structured_data"] == SUMMARY.model_dump()


async def test_failure_is_reported_as_error_event(service):
    service._chat_repo.create_session.side_effect = RuntimeError("db down")

    events = await _collect(service, query="Hello", document_ids=[])

    assert [e.event_type for e in events] == ["error"]
    assert "db down" not in str(events[0].data)


async def test_answer_streams_word_by_word_with_chosen_model(monkeypatch, service):
    _fake_llm(monkeypatch, "app.agents.router_agent", "qa")
    used = []

    def get_llm(**kwargs):
        used.append(kwargs["model"])
        return GenericFakeChatModel(messages=iter([AIMessage(content="Revenue grew [Source 1]")]))

    monkeypatch.setattr("app.agents.final_response_agent.get_llm", get_llm)

    events = await _collect(service, query="Revenue?", document_ids=[], model="picked-model")

    tokens = [e.data["token"] for e in events if e.event_type == "token"]
    assert len(tokens) > 1
    assert "".join(tokens) == events[-1].data["response"] == "Revenue grew [Source 1]"
    assert used == ["picked-model"]


async def test_uncited_sources_are_not_shown(monkeypatch, service):
    _fake_llm(monkeypatch, "app.agents.router_agent", "qa")
    _fake_llm(monkeypatch, "app.agents.final_response_agent", "Hello! How can I help?")

    events = await _collect(service, query="Hi", document_ids=[])

    assert events[-1].data["citations"] == []


@pytest.mark.parametrize(
    "answer, expected",
    [
        ("Yes [Source 2].", {2}),
        ("Both [Source 1, 3] and [Sources 4 and 5]", {1, 3, 4, 5}),
        ("[Source 2: report.pdf, Page 9, Chunk 7]", {2}),
        ("\u3010Source 6\u3011 [Source 1][Source 2]", {1, 2, 6}),
        ("The source was closed in 1999.", set()),
    ],
)
def test_cited_sources(answer, expected):
    assert cited_sources(answer) == expected


async def test_latest_question_comes_after_the_history(monkeypatch, service):
    _fake_llm(monkeypatch, "app.agents.router_agent", "qa")
    answer = _fake_llm(monkeypatch, "app.agents.final_response_agent", "ready")
    service._chat_repo.get_recent_messages.return_value = [
        SimpleNamespace(role="user", content="What if it fails?"),
        SimpleNamespace(role="assistant", content="Status is failed."),
    ]

    await _collect(service, query="And if it succeeds?", document_ids=[])

    prompt = answer.await_args.args[0][-1].content
    positions = [
        prompt.index(t) for t in ("What if it fails?", "Status is failed.", "And if it succeeds?")
    ]
    assert positions == sorted(positions)
