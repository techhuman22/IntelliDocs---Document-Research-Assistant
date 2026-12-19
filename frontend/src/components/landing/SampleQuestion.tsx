"use client";

import { useState } from "react";
import { QuestionCard } from "@/components/quiz/QuestionCard";

const QUESTION = {
  question_number: 1,
  question_type: "mcq",
  difficulty: "easy",
  question: "Why do most leaves look green?",
  options: [
    { label: "A", text: "Chlorophyll soaks up green light", is_correct: false },
    { label: "B", text: "Chlorophyll reflects green light", is_correct: true },
    { label: "C", text: "Leaves make their own green light", is_correct: false },
  ],
  answer: "B",
  explanation:
    "Chlorophyll absorbs mostly red and blue light. The green that is left over bounces back to your eyes.",
};

/** A real question to try before signing up. */
export function SampleQuestion() {
  const [chosen, setChosen] = useState<string | null>(null);
  return (
    <div className="rotate-1 rounded-3xl bg-card p-6 transition-transform duration-300 hover:rotate-0 sm:p-7">
      <p className="mb-3 text-sm text-muted-foreground">Try one. This is how quizzes work here.</p>
      <QuestionCard
        question={QUESTION}
        chosen={chosen}
        revealed={chosen !== null}
        onAnswer={setChosen}
      />
      {chosen && (
        <button onClick={() => setChosen(null)} className="btn btn-quiet mt-4">
          Try again
        </button>
      )}
    </div>
  );
}
