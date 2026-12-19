"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { documentsApi } from "@/lib/api/documents";
import { toolsApi, QuizResult } from "@/lib/api/tools";
import { queryKeys } from "@/lib/queryClient";
import { Loader2, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DocumentPicker } from "@/components/documents/DocumentPicker";
import { QuestionCard } from "@/components/quiz/QuestionCard";
import toast from "react-hot-toast";

type AnswerState = Record<number, string | null>;

export default function QuizPage() {
  const [selectedDocId, setSelectedDocId] = useState("");
  const [numQuestions, setNumQuestions] = useState(5);
  const [difficulty, setDifficulty] = useState("mixed");
  const [result, setResult] = useState<QuizResult | null>(null);
  const [answers, setAnswers] = useState<AnswerState>({});
  const [submitted, setSubmitted] = useState(false);

  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: queryKeys.documents.list({ limit: 100 }),
    queryFn: () => documentsApi.list({ limit: 100 }),
  });
  const allDocs = docsData?.items ?? [];

  const mutation = useMutation({
    mutationFn: () =>
      toolsApi.quiz({
        document_ids: selectedDocId ? [selectedDocId] : [],
        num_items: numQuestions,
        difficulty,
      }),
    onSuccess: (data) => { setResult(data); setAnswers({}); setSubmitted(false); },
    onError: () => toast.error("Failed to generate quiz. Please try again."),
  });

  const handleAnswer = (questionNumber: number, label: string) => {
    if (submitted) return;
    setAnswers((prev) => ({ ...prev, [questionNumber]: label }));
  };

  const score = result
    ? result.questions.filter((q) => {
        if (q.options.length === 0) return false;
        return answers[q.question_number] === q.options.find((o) => o.is_correct)?.label;
      }).length
    : 0;

  const totalMCQ = result?.questions.filter((q) => q.options.length > 0).length ?? 0;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-5 py-8 sm:p-8 lg:py-12">
      <PageHeader
        title="Quiz"
        subtitle={result ? result.topic : "Questions written from your own documents."}
      />

      {!result && (
        <div className="card-base flex flex-col gap-5">
          <DocumentPicker
            documents={allDocs}
            isLoading={docsLoading}
            value={selectedDocId}
            onChange={setSelectedDocId}
          />
          <div className="grid grid-cols-2 gap-4">
            <label className="flex flex-col gap-1.5 font-display font-bold">
              Questions
              <select
                className="field font-sans font-normal"
                value={numQuestions}
                onChange={(e) => setNumQuestions(Number(e.target.value))}
              >
                {[3, 5, 8, 10, 15].map((n) => (
                  <option key={n} value={n}>
                    {n}
                  </option>
                ))}
              </select>
            </label>
            <label className="flex flex-col gap-1.5 font-display font-bold">
              Difficulty
              <select
                className="field font-sans font-normal"
                value={difficulty}
                onChange={(e) => setDifficulty(e.target.value)}
              >
                <option value="mixed">Mixed</option>
                <option value="easy">Easy</option>
                <option value="medium">Medium</option>
                <option value="hard">Hard</option>
              </select>
            </label>
          </div>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || allDocs.length === 0}
            className="btn btn-primary !py-3"
          >
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {mutation.isPending ? "Writing your questions" : "Make my quiz"}
          </button>
        </div>
      )}

      {result && submitted && totalMCQ > 0 && (
        <p className="animate-pop font-display text-5xl font-extrabold">
          {score} out of {totalMCQ}
        </p>
      )}

      {result && (
        <>
          <ol className="flex flex-col gap-4">
            {result.questions.map((q) => (
              <li key={q.question_number} className="card-base">
                <p className="mb-1 text-sm text-muted-foreground">
                  Question {q.question_number}, {q.difficulty}
                </p>
                <QuestionCard
                  question={q}
                  chosen={answers[q.question_number] ?? null}
                  revealed={submitted}
                  onAnswer={(label) => handleAnswer(q.question_number, label)}
                />
                {q.options.length === 0 && !submitted && (
                  <p className="mt-2 text-muted-foreground">
                    Answer this one in your head. The model answer appears when you check your answers.
                  </p>
                )}
              </li>
            ))}
          </ol>
          <div className="flex flex-wrap gap-3">
            {!submitted && (
              <button
                onClick={() => setSubmitted(true)}
                disabled={totalMCQ > 0 && Object.keys(answers).length === 0}
                className="btn btn-ink !px-6 !py-3"
              >
                Check my answers
              </button>
            )}
            <button
              onClick={() => {
                setResult(null);
                setAnswers({});
                setSubmitted(false);
              }}
              className="btn bg-card"
            >
              <RotateCcw className="h-4 w-4" /> New quiz
            </button>
          </div>
        </>
      )}
    </div>
  );
}
