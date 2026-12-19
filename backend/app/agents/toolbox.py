"""
The tools as the chat agent sees them.

Each entry pairs a plain function from app/tools with the arguments the model may
send, and turns the result into text. The work itself happens in app/tools.
"""

from dataclasses import dataclass, field
from typing import Any, Literal, Optional

from pydantic import BaseModel, Field, ValidationError

from app.agents.final_response_agent import _format_quiz, _format_summary
from app.config.settings import settings
from app.tools import documents as docs
from app.tools import web
from app.tools.errors import ToolError

_NO_BRACKETS = str.maketrans("[]", "()")  # brackets in a title would break the link
_ONE_NAME = "Exact file name. Leave out to use all documents."


class SearchArgs(BaseModel):
    query: str = Field(description="A specific question or phrase, not single words.")
    documents: Optional[list[str]] = Field(
        None, description="Exact file names. Leave out to search all documents."
    )


class SummarizeArgs(BaseModel):
    document: Optional[str] = Field(None, description=_ONE_NAME)
    focus: Optional[str] = Field(None, description="What to focus on, if the user said.")


class CompareArgs(BaseModel):
    documents: list[str] = Field(description="Exact file names of 2 to 4 documents.")
    topic: Optional[str] = Field(None, description="What to compare, if the user said.")


class ExtractArgs(BaseModel):
    fields: list[str] = Field(description='Facts to find, such as ["invoice date", "total"].')
    document: Optional[str] = Field(None, description=_ONE_NAME)


class QuizArgs(BaseModel):
    document: Optional[str] = Field(None, description=_ONE_NAME)
    topic: Optional[str] = Field(None, description="Topic to cover, if the user said.")
    num_questions: int = Field(5, description="1 to 10.")
    difficulty: Literal["easy", "medium", "hard", "mixed"] = "mixed"


class WebArgs(BaseModel):
    query: str = Field(description="Search words. Never include private document text.")


@dataclass
class ToolOutput:
    """What a tool gives back: text for the model, and sometimes text for the user."""

    for_model: str
    for_user: Optional[str] = None
    summary: Optional[dict[str, Any]] = None
    quiz: Optional[dict[str, Any]] = None
    links: list[str] = field(default_factory=list)  # web pages, as markdown links


_TOOLS = {
    "search_docs": (SearchArgs, docs.search_docs),
    "summarize_doc": (SummarizeArgs, docs.summarize_doc),
    "compare_docs": (CompareArgs, docs.compare_docs),
    "extract_info": (ExtractArgs, docs.extract_info),
    "generate_quiz": (QuizArgs, docs.generate_quiz),
    "web_search": (WebArgs, web.web_search),
}


def _available(name: str) -> bool:
    return name in _TOOLS and (name != "web_search" or settings.WEB_SEARCH_ENABLED)


def tool_specs(web: bool = True) -> list[dict[str, Any]]:
    """Tool descriptions in the format models expect. web=False leaves out web search."""
    return [
        {
            "type": "function",
            "function": {
                "name": name,
                "description": function.__doc__,
                "parameters": args.model_json_schema(),
            },
        }
        for name, (args, function) in _TOOLS.items()
        if _available(name) and (web or name != "web_search")
    ]


# Not a real tool: the only way to answer the first message without documents. Having
# to choose it on purpose stops models from answering document questions from memory.
CHAT_TOOL = "reply_without_documents"
CHAT_TOOL_SPEC = {
    "type": "function",
    "function": {
        "name": CHAT_TOOL,
        "description": (
            "Only for greetings, thanks, questions about this conversation, or rewriting text "
            "the user gave. Never for questions about facts or advice: use search_docs."
        ),
        "parameters": {
            "type": "object",
            "properties": {"message": {"type": "string", "description": "Your full reply."}},
            "required": ["message"],
        },
    },
}


async def run_tool(library: docs.Library, name: str, raw_args: dict[str, Any]) -> ToolOutput:
    """Check the model's arguments, run the tool and format its result."""
    if not _available(name):
        raise ToolError(f"There is no tool called {name}.")
    args_type, function = _TOOLS[name]
    try:
        args = args_type.model_validate(raw_args).model_dump(exclude_none=True)
    except ValidationError as exc:
        problems = "; ".join(f"{e['loc'][0]}: {e['msg']}" for e in exc.errors())
        raise ToolError(f"Wrong arguments. {problems}") from exc

    if name == "web_search":
        results = await function(**args)
        links = [f"[{r.title.translate(_NO_BRACKETS)}]({r.url})" for r in results]
        pages = [f"Cite as {link}\n{r.snippet}" for link, r in zip(links, results)]
        return ToolOutput("\n\n".join(pages), links=links)

    result = await function(library, **args)
    if name == "summarize_doc":
        data = result.model_dump()
        return ToolOutput(
            f"The full summary is now on the user's screen. In short: {result.short_summary}",
            for_user=_format_summary(data),
            summary=data,
        )
    if name == "generate_quiz":
        data = result.model_dump()
        return ToolOutput(
            f"A quiz with {len(result.questions)} questions on {result.topic} "
            "is now on the user's screen, with answers.",
            for_user=_format_quiz(data),
            quiz=data,
        )
    if name == "extract_info":
        return ToolOutput(
            "\n".join(
                f"{i.field}: {i.value or 'not found'}"
                + (f" [Source {i.source}]" if i.value and i.source else "")
                for i in result.items
            )
        )
    return ToolOutput(result)
