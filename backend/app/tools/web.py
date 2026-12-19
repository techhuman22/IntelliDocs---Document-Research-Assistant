"""
Web search through the ddgs package: free, no API key.

It reads public search pages, so an engine can stop answering at any time. They are
tried one by one: asked together, an empty reply from one can hide good results.
"""

import asyncio
from textwrap import shorten

from ddgs import DDGS
from ddgs.exceptions import DDGSException
from pydantic import BaseModel

from app.tools.errors import ToolError

_ENGINES = ("yahoo", "google", "duckduckgo", "brave")


class WebResult(BaseModel):
    title: str
    url: str
    snippet: str


async def web_search(query: str, max_results: int = 5) -> list[WebResult]:
    """Search the public web. Use only for current or outside information."""
    # ddgs is synchronous, so keep it off the event loop
    return await asyncio.to_thread(_search, query, max_results)


def _search(query: str, max_results: int) -> list[WebResult]:
    for engine in _ENGINES:
        try:
            rows = DDGS(timeout=8).text(query, max_results=max_results, backend=engine)
        except DDGSException:
            continue
        results = [
            WebResult(
                title=shorten(r["title"], 70, placeholder="..."),
                url=r["href"],
                snippet=r["body"][:500],
            )
            for r in rows
            if r["href"].startswith(("http://", "https://"))
        ]
        if results:
            return results
    raise ToolError(
        "Web search is not working right now. Do not try it again. "
        "Tell the user you could not check the web, and do not guess current facts."
    )
