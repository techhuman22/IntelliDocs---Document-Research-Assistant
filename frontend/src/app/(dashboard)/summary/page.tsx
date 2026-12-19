"use client";

import { useState } from "react";
import { useQuery, useMutation } from "@tanstack/react-query";
import { documentsApi } from "@/lib/api/documents";
import { toolsApi, SummaryResult } from "@/lib/api/tools";
import { queryKeys } from "@/lib/queryClient";
import { Loader2 } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { DocumentPicker } from "@/components/documents/DocumentPicker";
import toast from "react-hot-toast";

export default function SummaryPage() {
  const [selectedDocId, setSelectedDocId] = useState<string>("");
  const [result, setResult] = useState<SummaryResult | null>(null);

  const { data: docsData, isLoading: docsLoading } = useQuery({
    queryKey: queryKeys.documents.list({ limit: 100 }),
    queryFn: () => documentsApi.list({ limit: 100 }),
  });

  const allDocs = docsData?.items ?? [];
  const readyDocs = allDocs.filter((d) => d.status === "ready");
  const selectedDoc = allDocs.find((d) => d.id === selectedDocId);
  const selectedNotReady = selectedDoc && selectedDoc.status !== "ready";
  const noReadyDocs = allDocs.length > 0 && readyDocs.length === 0;

  const mutation = useMutation({
    mutationFn: () =>
      toolsApi.summary({
        document_ids: selectedDocId ? [selectedDocId] : [],
      }),
    onSuccess: (data) => setResult(data),
    onError: (err: any) => {
      const msg = err?.response?.data?.detail || "Failed to generate summary. Please try again.";
      toast.error(msg);
    },
  });

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-6 p-5 py-8 sm:p-8 lg:py-12">
      <PageHeader title="Summary" subtitle="The short version first, then as much detail as you want." />

      <div className="card-base flex flex-col gap-5">
        <DocumentPicker
          documents={allDocs}
          isLoading={docsLoading}
          value={selectedDocId}
          onChange={(id) => {
            setSelectedDocId(id);
            setResult(null);
          }}
        />
        {selectedNotReady && (
          <p className="text-destructive">
            This document is not processed yet. Open Documents and process it first.
          </p>
        )}
        <button
          onClick={() => mutation.mutate()}
          disabled={mutation.isPending || allDocs.length === 0}
          className="btn btn-primary !py-3"
        >
          {mutation.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          {mutation.isPending ? "Reading your document" : "Summarize it"}
        </button>
      </div>

      {result && (
        <article className="card-base flex animate-slide-in flex-col gap-7 sm:!p-9">
          <p className="font-display text-2xl font-semibold leading-snug">{result.short_summary}</p>

          <ul className="flex flex-wrap gap-2">
            {result.key_topics.map((topic) => (
              <li key={topic} className="rounded-lg bg-tab-summary px-3 py-1 font-semibold text-ink">
                {topic}
              </li>
            ))}
          </ul>

          <section>
            <h2 className="mb-3 text-xl font-bold">What to remember</h2>
            <ul className="prose max-w-none list-disc pl-5">
              {result.bullet_points.map((point) => (
                <li key={point}>{point}</li>
              ))}
            </ul>
          </section>

          <section>
            <h2 className="mb-3 text-xl font-bold">In detail</h2>
            <p className="max-w-[68ch] whitespace-pre-line leading-relaxed">{result.detailed_summary}</p>
          </section>
        </article>
      )}
    </div>
  );
}
