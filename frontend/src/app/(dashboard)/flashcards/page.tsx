"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { documentsApi } from "@/lib/api/documents";
import { toolsApi, Flashcard, FlashcardsResult } from "@/lib/api/tools";
import { queryKeys } from "@/lib/queryClient";
import { ChevronLeft, ChevronRight, Loader2, RotateCcw } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DocumentPicker } from "@/components/documents/DocumentPicker";
import toast from "react-hot-toast";

export default function FlashcardsPage() {
  const [selectedDocId, setSelectedDocId] = useState("");
  const [numCards, setNumCards] = useState(10);
  const [result, setResult] = useState<FlashcardsResult | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [known, setKnown] = useState<Set<number>>(new Set());
  const [unknown, setUnknown] = useState<Set<number>>(new Set());

  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: queryKeys.documents.list({ limit: 100 }),
    queryFn: () => documentsApi.list({ limit: 100 }),
  });
  const allDocs = docsData?.items ?? [];

  const mutation = useMutation({
    mutationFn: () =>
      toolsApi.flashcards({
        document_ids: selectedDocId ? [selectedDocId] : [],
        num_items: numCards,
      }),
    onSuccess: (data) => {
      setResult(data);
      setCurrentIndex(0);
      setFlipped(false);
      setKnown(new Set());
      setUnknown(new Set());
    },
    onError: () => toast.error("Failed to generate flashcards. Please try again."),
  });

  const card: Flashcard | null = result?.cards[currentIndex] ?? null;
  const total = result?.cards.length ?? 0;

  const goNext = () => { setFlipped(false); setTimeout(() => setCurrentIndex((i) => Math.min(i + 1, total - 1)), 150); };
  const goPrev = () => { setFlipped(false); setTimeout(() => setCurrentIndex((i) => Math.max(i - 1, 0)), 150); };

  const markKnown = () => {
    setKnown((s) => new Set([...s, currentIndex]));
    setUnknown((s) => { const n = new Set(s); n.delete(currentIndex); return n; });
    if (currentIndex < total - 1) goNext();
  };
  const markUnknown = () => {
    setUnknown((s) => new Set([...s, currentIndex]));
    setKnown((s) => { const n = new Set(s); n.delete(currentIndex); return n; });
    if (currentIndex < total - 1) goNext();
  };

  const progress = total > 0 ? ((known.size + unknown.size) / total) * 100 : 0;

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-5 py-8 sm:p-8 lg:py-12">
      <PageHeader
        title="Flashcards"
        subtitle={
          result
            ? `${known.size} known, ${unknown.size} to review`
            : "Read the front, say the answer, then flip it."
        }
      />

      {!result && (
        <div className="card-base flex flex-col gap-5">
          <DocumentPicker
            documents={allDocs}
            isLoading={docsLoading}
            value={selectedDocId}
            onChange={setSelectedDocId}
          />
          <label className="flex flex-col gap-1.5 font-display font-bold">
            Cards
            <select
              className="field font-sans font-normal"
              value={numCards}
              onChange={(e) => setNumCards(Number(e.target.value))}
            >
              {[5, 10, 15, 20].map((n) => (
                <option key={n} value={n}>
                  {n}
                </option>
              ))}
            </select>
          </label>
          <button
            onClick={() => mutation.mutate()}
            disabled={mutation.isPending || allDocs.length === 0}
            className="btn btn-primary !py-3"
          >
            {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
            {mutation.isPending ? "Writing your cards" : "Make my deck"}
          </button>
        </div>
      )}

      {result && card && (
        <div className="flex flex-col gap-5">
          <div className="flex items-center gap-3">
            <div className="h-3 flex-1 overflow-hidden rounded-full bg-foreground/20">
              <div
                className="h-full rounded-full bg-foreground transition-all duration-300"
                style={{ width: `${progress}%` }}
              />
            </div>
            <span className="font-display font-semibold">
              {currentIndex + 1} of {total}
            </span>
          </div>

          <button
            onClick={() => setFlipped((f) => !f)}
            aria-label={flipped ? "Show the question" : "Show the answer"}
            className="block w-full"
            style={{ perspective: "1400px" }}
          >
            {/* Both faces share one grid cell, so the card grows to fit the longer one */}
            <span
              className="grid w-full transition-transform duration-500"
              style={{
                transformStyle: "preserve-3d",
                transform: flipped ? "rotateY(180deg)" : undefined,
              }}
            >
              <span
                aria-hidden={flipped}
                className="col-start-1 row-start-1 flex min-h-72 flex-col items-center justify-center gap-5 rounded-3xl bg-card p-8"
                style={{ backfaceVisibility: "hidden" }}
              >
                <span className="text-muted-foreground">{card.topic}</span>
                <span className="font-display text-2xl font-bold leading-snug sm:text-3xl">
                  {card.front}
                </span>
              </span>
              <span
                aria-hidden={!flipped}
                className="col-start-1 row-start-1 flex min-h-72 items-center justify-center rounded-3xl bg-tab-quiz p-8 text-xl leading-relaxed text-ink"
                style={{ backfaceVisibility: "hidden", transform: "rotateY(180deg)" }}
              >
                {card.back}
              </span>
            </span>
          </button>

          <div className="flex flex-wrap items-center justify-center gap-3">
            <button
              onClick={goPrev}
              disabled={currentIndex === 0}
              aria-label="Previous card"
              className="btn bg-card"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            {flipped ? (
              <>
                <button onClick={markUnknown} className="btn bg-card !px-6">
                  Still learning
                </button>
                <button onClick={markKnown} className="btn btn-ink !px-6">
                  Got it
                </button>
              </>
            ) : (
              <button onClick={() => setFlipped(true)} className="btn btn-ink !px-8">
                Flip the card
              </button>
            )}
            <button
              onClick={goNext}
              disabled={currentIndex === total - 1}
              aria-label="Next card"
              className="btn bg-card"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>

          {known.size + unknown.size === total && (
            <div className="card-base flex animate-pop flex-wrap items-center justify-between gap-4">
              <p className="font-display text-2xl font-bold">
                Deck finished. You knew {known.size} of {total}.
              </p>
              <button
                onClick={() => {
                  setResult(null);
                  setKnown(new Set());
                  setUnknown(new Set());
                }}
                className="btn btn-primary"
              >
                <RotateCcw className="h-4 w-4" /> New deck
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
