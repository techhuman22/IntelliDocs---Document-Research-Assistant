"use client";

import { useState, useCallback } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { RefreshCw, Search } from "lucide-react";
import toast from "react-hot-toast";
import { UploadArea } from "@/components/documents/UploadArea";
import { DocumentCard } from "@/components/documents/DocumentCard";
import { PageHeader } from "@/components/common/PageHeader";
import { PageLoader } from "@/components/common/LoadingSpinner";
import { documentsApi } from "@/lib/api/documents";
import { queryKeys } from "@/lib/queryClient";
import type { Document } from "@/types/document";

export default function DocumentsPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const { data, isLoading, refetch, isFetching } = useQuery({
    queryKey: queryKeys.documents.list({ search }),
    queryFn: () => documentsApi.list({ search: search || undefined }),
    // Auto-poll every 3s while any document is still processing
    refetchInterval: (query) => {
      const items = (query.state.data as any)?.items ?? [];
      const hasActive = items.some((d: any) => d.status === "pending" || d.status === "processing");
      return hasActive ? 3000 : false;
    },
  });

  const { data: stats } = useQuery({
    queryKey: queryKeys.documents.stats,
    queryFn: documentsApi.getStorageStats,
  });

  const deleteMutation = useMutation({
    mutationFn: documentsApi.delete,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.all });
      toast.success("Document deleted");
    },
    onError: () => toast.error("Failed to delete document"),
  });

  const processMutation = useMutation({
    mutationFn: ({ id, force }: { id: string; force: boolean }) =>
      documentsApi.triggerProcessing(id, force),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.all });
      toast.success("Processing started");
    },
    onError: () => toast.error("Failed to start processing"),
  });

  const handleUpload = useCallback(
    async (file: File, onProgress: (p: number) => void) => {
      await documentsApi.upload(file, onProgress);
      queryClient.invalidateQueries({ queryKey: queryKeys.documents.all });
    },
    [queryClient]
  );

  const documents: Document[] = data?.items ?? [];
  const filtered = search
    ? documents.filter((d) =>
        d.original_filename.toLowerCase().includes(search.toLowerCase())
      )
    : documents;

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-6 p-5 py-8 sm:p-8 lg:py-12">
      <PageHeader
        title="Documents"
        subtitle={`Everything you upload here can be searched, summarized and quizzed. ${stats?.total_mb ?? 0} MB used.`}
      />

      {/* Upload area */}
      <UploadArea onUpload={handleUpload} />

      {/* Search + refresh bar */}
      <div className="flex items-center gap-3">
        <div className="relative flex-1">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search documents"
            placeholder="Search documents"
            className="field !border-transparent !pl-10 focus:!border-foreground"
          />
        </div>
        <button
          onClick={() => refetch()}
          disabled={isFetching}
          className="btn btn-ink !px-3.5 !py-3.5"
          aria-label="Refresh"
        >
          <RefreshCw className={`h-4 w-4 ${isFetching ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Document list */}
      {isLoading ? (
        <PageLoader label="Loading documents" />
      ) : filtered.length === 0 ? (
        <p className="font-display text-2xl font-bold">
          {search ? "No documents match that." : "Your first upload will show up here."}
        </p>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((doc) => (
            <DocumentCard
              key={doc.id}
              document={doc}
              onDelete={() => deleteMutation.mutate(doc.id)}
              onProcess={(id, force) => processMutation.mutate({ id, force })}
              isDeleting={deleteMutation.isPending && deleteMutation.variables === doc.id}
              isProcessing={processMutation.isPending && processMutation.variables?.id === doc.id}
            />
          ))}
        </div>
      )}
    </div>
  );
}
