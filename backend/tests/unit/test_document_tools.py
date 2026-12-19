"""Document and web tools, with search and the model replaced by fakes."""

from unittest.mock import AsyncMock, MagicMock
from uuid import uuid4

import httpx
import pytest
from ddgs.exceptions import DDGSException
from groq import BadRequestError

from app.agents.toolbox import run_tool, tool_specs
from app.config.settings import settings
from app.schemas.rag import RetrievedChunk
from app.tools import documents as docs
from app.tools import web
from app.tools.documents import Library, LibraryDocument
from app.tools.errors import ToolError
from app.tools.schemas import ExtractedItem, Extraction
from app.tools import study


def _chunk(text: str, name: str = "a.pdf") -> RetrievedChunk:
    return RetrievedChunk(
        chunk_id=uuid4(), document_id=uuid4(), original_filename=name, chunk_index=0,
        content=text, similarity_score=0.5, page_number=3, chunk_metadata={},
    )


@pytest.fixture
def library() -> Library:
    names = ["Report 2022.pdf", "Report 2023.pdf", "Contract.docx"]
    chunks = [_chunk(f"passage {i}") for i in range(10)]
    retrieval = MagicMock()
    retrieval.search = AsyncMock(side_effect=lambda **kw: (chunks[: kw["top_k"]], {}))
    retrieval.fetch_document_chunks = AsyncMock(side_effect=lambda **kw: (chunks[:2], {}))
    return Library(
        user_id="u",
        documents=[LibraryDocument(uuid4(), n) for n in names],
        retrieval=retrieval,
    )


def test_document_names_match_loosely_but_never_guess(library):
    assert library.find("contract").name == "Contract.docx"
    assert library.find("report 2022.PDF").name == "Report 2022.pdf"
    for unclear in ("report", "Report 2021.pdf", ""):
        with pytest.raises(ToolError, match="Report 2022.pdf"):
            library.find(unclear)


async def test_search_stays_inside_the_library(library):
    await docs.search_docs(library, "q")
    scope = library.retrieval.search.await_args.kwargs
    assert scope["document_ids"] == [d.id for d in library.documents]
    assert scope["user_id"] == "u"


async def test_empty_library_never_searches(library):
    library.documents = []
    for tool in (docs.search_docs(library, "q"), docs.summarize_doc(library)):
        with pytest.raises(ToolError, match="no processed documents"):
            await tool
    library.retrieval.search.assert_not_awaited()
    library.retrieval.fetch_document_chunks.assert_not_awaited()


async def test_second_search_returns_new_passages_with_new_numbers(library):
    first = await docs.search_docs(library, "q", top_k=6)
    second = await docs.search_docs(library, "other words", top_k=6)

    assert "[Source 1: a.pdf, Page 3]\npassage 0" in first
    assert "[Source 7: a.pdf, Page 3]\npassage 6" in second
    assert "passage 0" not in second
    with pytest.raises(ToolError, match="No new passages"):
        await docs.search_docs(library, "again")


def test_passages_respect_the_token_limit(library):
    text = library.passages([_chunk("word " * 100) for _ in range(5)], max_tokens=250)
    assert text.count("[Source") == len(library.sources) == 2


async def test_compare_reads_each_document(library):
    await docs.compare_docs(library, ["Report 2022.pdf", "Report 2023.pdf"], topic="revenue")
    scopes = [c.kwargs["document_ids"] for c in library.retrieval.search.await_args_list]
    assert scopes == [[library.documents[0].id], [library.documents[1].id]]

    for names in ([], ["Contract.docx"], ["contract", "Contract.docx"]):
        with pytest.raises(ToolError, match="2 to 4"):
            await docs.compare_docs(library, names)


async def test_extract_drops_made_up_sources(library, monkeypatch):
    items = [
        ExtractedItem(field="total", value="$5", source=1),
        ExtractedItem(field="date", value="May", source=99),
        ExtractedItem(field="ceo"),
    ]
    monkeypatch.setattr(docs.study, "extract", AsyncMock(return_value=Extraction(items=items)))

    output = await run_tool(library, "extract_info", {"fields": ["total", "date", "ceo"]})

    assert output.for_model == "total: $5 [Source 1]\ndate: May\nceo: not found"


@pytest.mark.parametrize(
    "failed, calls",
    [
        ('{"name": "extraction", "arguments": {"items": [{"field": "a", "value": "1"}]}}', 1),
        ('{"name": "extraction", "arguments": {"wrong": 1}}', 2),
        ("not json", 2),
    ],
)
async def test_badly_formatted_reply_is_recovered_or_retried(monkeypatch, failed, calls):
    good = Extraction(items=[ExtractedItem(field="a", value="1")])
    response = httpx.Response(400, request=httpx.Request("POST", "http://groq.test"))
    error = BadRequestError("bad", response=response, body={"error": {"failed_generation": failed}})
    llm = MagicMock()
    ainvoke = llm.return_value.with_structured_output.return_value.ainvoke = AsyncMock(
        side_effect=[error, good]
    )
    monkeypatch.setattr(study, "get_llm", llm)

    assert await study.extract("text", ["a"]) == good
    assert ainvoke.await_count == calls


async def test_wrong_arguments_are_explained(library):
    with pytest.raises(ToolError, match="query: Field required"):
        await run_tool(library, "search_docs", {})
    with pytest.raises(ToolError, match="no tool called"):
        await run_tool(library, "delete_everything", {})


async def test_web_search_can_be_turned_off(library, monkeypatch):
    assert "web_search" in [t["function"]["name"] for t in tool_specs()]
    monkeypatch.setattr(settings, "WEB_SEARCH_ENABLED", False)
    assert "web_search" not in [t["function"]["name"] for t in tool_specs()]
    with pytest.raises(ToolError):
        await run_tool(library, "web_search", {"query": "q"})


async def test_web_search_keeps_only_web_links(library, monkeypatch):
    rows = [
        {"title": "Good [1]", "href": "https://a.test", "body": "text"},
        {"title": "Bad", "href": "javascript:alert(1)", "body": "text"},
    ]
    client = MagicMock()
    client.return_value.text.side_effect = [DDGSException("first engine is empty"), rows]
    monkeypatch.setattr(web, "DDGS", client)
    output = await run_tool(library, "web_search", {"query": "q"})
    assert output.links == ["[Good (1)](https://a.test)"]
    assert output.for_model == "Cite as [Good (1)](https://a.test)\ntext"

    client.return_value.text.side_effect = DDGSException("blocked")
    with pytest.raises(ToolError, match="could not check the web"):
        await web.web_search("q")
