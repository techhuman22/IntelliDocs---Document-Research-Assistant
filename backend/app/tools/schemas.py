"""Structured outputs produced by the study tools."""

from typing import Optional

from pydantic import BaseModel, Field


class Summary(BaseModel):
    short_summary: str = Field(description="2-3 sentence executive summary.")
    detailed_summary: str = Field(description="Comprehensive multi-paragraph summary.")
    bullet_points: list[str] = Field(description="5-8 key takeaways as bullet items.")
    key_topics: list[str] = Field(description="3-6 main topics discussed.")
    word_count: int = Field(description="Approximate word count of the detailed summary.")


class QuizOption(BaseModel):
    label: str = Field(description="Option label: A, B, C, or D")
    text: str = Field(description="Option text")
    is_correct: bool = Field(description="True if this is the correct answer")


class QuizQuestion(BaseModel):
    question_number: int
    question_type: str = Field(description="'mcq', 'conceptual', or 'interview'")
    difficulty: str = Field(description="'easy', 'medium', or 'hard'")
    question: str
    options: list[QuizOption] = Field(
        default_factory=list,
        description="Options for MCQ only; empty for open-ended questions",
    )
    answer: str = Field(description="Correct answer or model answer for open-ended")
    explanation: str = Field(description="Why this answer is correct / teaching note")


class Quiz(BaseModel):
    topic: str = Field(description="Main subject of the questions")
    difficulty: str = Field(description="Overall difficulty: easy, medium, hard, or mixed")
    total_questions: int
    questions: list[QuizQuestion]


class ExtractedItem(BaseModel):
    field: str = Field(description="The requested field, worded as it was asked")
    value: Optional[str] = Field(None, description="The value as written, or null if not there")
    source: Optional[int] = Field(None, description="Number of the source it came from")


class Extraction(BaseModel):
    items: list[ExtractedItem]


class Flashcard(BaseModel):
    front: str = Field(description="The question or term, short and specific")
    back: str = Field(description="The answer or definition, 1-3 sentences")
    topic: str = Field(description="Topic this card belongs to, 1-3 words")


class Flashcards(BaseModel):
    cards: list[Flashcard]
