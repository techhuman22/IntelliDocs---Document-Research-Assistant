"""
Study tools: summary, quiz and flashcards.

Each takes document text and returns a structured result. They know nothing
about HTTP, the database or LangGraph, so any caller can reuse them.
"""

import json
from typing import Optional, TypeVar

from groq import BadRequestError
from langchain_core.messages import HumanMessage, SystemMessage
from pydantic import BaseModel

from app.agents.prompts import (
    EXTRACT_HUMAN,
    EXTRACT_SYSTEM,
    FLASHCARD_HUMAN,
    FLASHCARD_SYSTEM,
    QUIZ_HUMAN,
    QUIZ_SYSTEM,
    SUMMARY_HUMAN,
    SUMMARY_SYSTEM,
)
from app.services.llm import get_llm
from app.tools.schemas import Extraction, Flashcards, Quiz, Summary

T = TypeVar("T", bound=BaseModel)


async def _generate(
    schema: type[T], system: str, human: str, temperature: float, model: Optional[str]
) -> T:
    llm = get_llm(model=model, temperature=temperature).with_structured_output(schema)
    messages = [SystemMessage(content=system), HumanMessage(content=human)]
    try:
        return await llm.ainvoke(messages)
    except BadRequestError as exc:
        # Free models sometimes get the format slightly wrong, such as "quiz" for
        # "Quiz". The content is usually fine, so use it if it fits the schema.
        return _recover(schema, exc) or await llm.ainvoke(messages)


def _recover(schema: type[T], exc: BadRequestError) -> Optional[T]:
    """Read the result out of a rejected reply, or return None."""
    try:
        return schema.model_validate(
            json.loads(exc.body["error"]["failed_generation"])["arguments"]
        )
    except (KeyError, TypeError, ValueError):
        return None


async def summarize(
    context: str,
    query: str = "Generate a comprehensive summary of this document.",
    model: Optional[str] = None,
) -> Summary:
    """Summarize document text."""
    human = SUMMARY_HUMAN.format(query=query, context=context)
    return await _generate(Summary, SUMMARY_SYSTEM, human, 0.3, model)


async def generate_quiz(
    context: str,
    num_questions: int = 5,
    difficulty: str = "mixed",
    query: str = "Create a quiz.",
    model: Optional[str] = None,
) -> Quiz:
    """Write quiz questions from document text."""
    request = f"{query} [Generate {num_questions} questions, difficulty: {difficulty}]"
    human = QUIZ_HUMAN.format(query=request, context=context)
    quiz = await _generate(Quiz, QUIZ_SYSTEM, human, 0.4, model)
    quiz.total_questions = len(quiz.questions)  # count them; don't trust the LLM
    return quiz


async def extract(
    context: str, fields: list[str], model: Optional[str] = None
) -> Extraction:
    """Find the value of each field in document text."""
    human = EXTRACT_HUMAN.format(context=context, fields="\n".join(f"- {f}" for f in fields))
    return await _generate(Extraction, EXTRACT_SYSTEM, human, 0.0, model)


async def generate_flashcards(
    context: str, num_cards: int = 5, model: Optional[str] = None
) -> Flashcards:
    """Write flashcards from document text."""
    human = FLASHCARD_HUMAN.format(context=context, num_cards=num_cards)
    return await _generate(Flashcards, FLASHCARD_SYSTEM, human, 0.4, model)
