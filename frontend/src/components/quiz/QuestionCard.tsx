import { Check, X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { QuizQuestion } from "@/lib/api/tools";

interface QuestionCardProps {
  question: QuizQuestion;
  chosen: string | null;
  /** Show which option is right, and why. */
  revealed: boolean;
  onAnswer: (label: string) => void;
}

/** One quiz question. Used by the quiz page, the chat and the landing page. */
export function QuestionCard({ question, chosen, revealed, onAnswer }: QuestionCardProps) {
  return (
    <div>
      <p className="font-display text-lg font-bold leading-snug">{question.question}</p>

      {question.options.length > 0 ? (
        <div className="mt-4 grid gap-2">
          {question.options.map((option) => {
            const isChosen = chosen === option.label;
            const isRight = revealed && option.is_correct;
            const isWrong = revealed && isChosen && !option.is_correct;
            return (
              <button
                key={option.label}
                type="button"
                disabled={revealed}
                aria-pressed={isChosen}
                onClick={() => onAnswer(option.label)}
                className={cn(
                  "flex w-full items-center gap-3 rounded-xl border-2 px-3 py-2.5 text-left text-[0.95rem] transition-all duration-150",
                  !revealed && "hover:translate-x-1 hover:border-primary",
                  isChosen && !revealed && "border-primary bg-accent",
                  isRight && "animate-pop border-transparent bg-tab-quiz text-ink",
                  isWrong && "animate-shake border-transparent bg-tab-dashboard text-ink",
                  revealed && !isRight && !isWrong && "opacity-60"
                )}
              >
                <span
                  className={cn(
                    "flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg font-display text-sm font-bold",
                    isRight || isWrong ? "bg-paper text-ink" : "bg-muted"
                  )}
                >
                  {isRight ? (
                    <Check className="h-4 w-4" strokeWidth={3} aria-label="Correct answer" />
                  ) : isWrong ? (
                    <X className="h-4 w-4" strokeWidth={3} aria-label="Wrong answer" />
                  ) : (
                    option.label
                  )}
                </span>
                {option.text}
              </button>
            );
          })}
        </div>
      ) : (
        revealed && <p className="mt-3 rounded-xl bg-muted px-4 py-3 text-[0.95rem]">{question.answer}</p>
      )}

      {revealed && question.explanation && (
        <p className="mt-4 animate-slide-in text-[0.95rem] leading-relaxed text-muted-foreground">
          {question.explanation}
        </p>
      )}
    </div>
  );
}
