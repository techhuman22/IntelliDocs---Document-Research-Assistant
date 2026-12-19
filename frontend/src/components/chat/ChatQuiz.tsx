"use client";

import { useState } from "react";
import { ArrowRight, RotateCcw } from "lucide-react";
import { QuestionCard } from "@/components/quiz/QuestionCard";
import { cn } from "@/lib/utils";
import type { QuizOutput, QuizQuestion } from "@/types/chat";

interface ChatQuizProps {
  quiz: QuizOutput;
  /** Send a message to the chat, such as a request to explain the mistakes. */
  onAsk?: (message: string) => void;
}

const isRight = (question: QuizQuestion, answer: string) =>
  question.options.find((o) => o.label === answer)?.is_correct ?? false;

/** A quiz inside the chat: one question at a time, marked as soon as you answer. */
export function ChatQuiz({ quiz, onAsk }: ChatQuizProps) {
  const [index, setIndex] = useState(0);
  // The chosen option for each question, or "" for an open question that was revealed
  const [answers, setAnswers] = useState<Record<number, string>>({});

  const { questions } = quiz;
  const scored = questions.filter((q) => q.options.length > 0);
  const position = (q: QuizQuestion) => questions.indexOf(q);
  const right = scored.filter((q) => isRight(q, answers[position(q)] ?? ""));
  const missed = scored.filter((q) => !right.includes(q));
  const answer = (value: string) => setAnswers((prev) => ({ ...prev, [index]: value }));

  if (index >= questions.length) {
    return (
      <div className="flex flex-col items-start gap-4 py-2">
        <p className="animate-pop font-display text-4xl font-extrabold">
          {scored.length > 0 ? `${right.length} out of ${scored.length}` : "All done"}
        </p>
        <p className="text-muted-foreground">
          {scored.length === 0
            ? "You went through every question."
            : missed.length === 0
              ? "Every answer was right."
              : `${missed.length} to look at again.`}
        </p>
        <div className="flex flex-wrap gap-2">
          {missed.length > 0 && onAsk && (
            <button
              className="btn btn-primary"
              onClick={() =>
                onAsk(
                  `Explain these quiz questions I got wrong:\n${missed
                    .slice(0, 5)
                    .map((q) => `- ${q.question}`)
                    .join("\n")}`
                )
              }
            >
              Explain my mistakes
            </button>
          )}
          <button
            className="btn btn-quiet"
            onClick={() => {
              setAnswers({});
              setIndex(0);
            }}
          >
            <RotateCcw className="h-4 w-4" /> Start again
          </button>
        </div>
      </div>
    );
  }

  const question = questions[index];
  const chosen = answers[index] ?? null;

  return (
    <div className="min-w-[min(28rem,60vw)]">
      <div className="mb-4 flex items-center gap-3">
        <div className="flex flex-1 gap-1.5" aria-hidden>
          {questions.map((q, i) => (
            <span
              key={i}
              className={cn(
                "h-2.5 max-w-12 flex-1 rounded-full transition-colors",
                answers[i] === undefined
                  ? i === index
                    ? "bg-foreground"
                    : "bg-muted"
                  : answers[i] === "" || isRight(q, answers[i])
                    ? "bg-tab-quiz"
                    : "bg-tab-dashboard"
              )}
            />
          ))}
        </div>
        <span className="text-sm text-muted-foreground">
          Question {index + 1} of {questions.length}
        </span>
      </div>

      <div key={index} className="animate-slide-in">
        <QuestionCard
          question={question}
          chosen={chosen}
          revealed={chosen !== null}
          onAnswer={answer}
        />
      </div>

      <div className="mt-5 flex justify-end empty:hidden">
        {chosen !== null ? (
          <button className="btn btn-primary" onClick={() => setIndex(index + 1)}>
            {index + 1 < questions.length ? "Next question" : "See my score"}
            <ArrowRight className="h-4 w-4" />
          </button>
        ) : question.options.length === 0 ? (
          <button className="btn btn-primary" onClick={() => answer("")}>
            Show the answer
          </button>
        ) : null}
      </div>
    </div>
  );
}
