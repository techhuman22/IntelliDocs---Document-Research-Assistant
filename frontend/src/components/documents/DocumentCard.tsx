"use client";

import { useState } from "react";
import { Loader2, RefreshCw, Trash2 } from "lucide-react";
import { cn, formatBytes, formatRelativeTime, getStatusBadgeClass } from "@/lib/utils";
import type { Document } from "@/types/document";

interface DocumentCardProps {
  document: Document;
  onDelete: (id: string) => void;
  onProcess: (id: string, force: boolean) => void;
  isDeleting?: boolean;
  isProcessing?: boolean;
}

const FILE_COLORS: Record<string, string> = {
  pdf: "bg-tab-dashboard",
  docx: "bg-tab-documents",
  txt: "bg-tab-quiz",
};

export function DocumentCard({
  document,
  onDelete,
  onProcess,
  isDeleting,
  isProcessing,
}: DocumentCardProps) {
  const [confirmDelete, setConfirmDelete] = useState(false);

  const handleDelete = () => {
    if (confirmDelete) {
      onDelete(document.id);
      setConfirmDelete(false);
    } else {
      setConfirmDelete(true);
      setTimeout(() => setConfirmDelete(false), 3000);
    }
  };

  return (
    <article className="flex flex-col gap-4 rounded-3xl bg-card p-5 transition-transform duration-200 hover:-translate-y-1">
      <div className="flex items-start gap-3">
        {/* A little page in the file type's colour */}
        <span
          className={cn(
            "flex h-14 w-11 flex-shrink-0 items-end justify-center rounded-lg rounded-tr-2xl pb-1.5 font-display text-xs font-extrabold uppercase text-ink",
            FILE_COLORS[document.file_type.toLowerCase()] ?? "bg-tab-history"
          )}
        >
          {document.file_type}
        </span>
        <div className="min-w-0 flex-1">
          <h2
            className="line-clamp-2 break-words text-lg font-bold leading-tight"
            title={document.original_filename}
          >
            {document.original_filename}
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            {[
              document.page_count && `${document.page_count} pages`,
              document.word_count && `${document.word_count.toLocaleString()} words`,
              formatBytes(document.file_size_bytes),
            ]
              .filter(Boolean)
              .join(", ")}
          </p>
        </div>
      </div>

      {document.error_message && (
        <p className="text-sm font-medium text-destructive">{document.error_message}</p>
      )}

      <div className="mt-auto flex items-center gap-2">
        <span
          className={cn(
            "flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-sm font-semibold capitalize",
            getStatusBadgeClass(document.status)
          )}
        >
          {document.status === "processing" && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
          {document.status}
        </span>
        <span className="text-sm text-muted-foreground">
          {formatRelativeTime(document.created_at)}
        </span>
        <div className="ml-auto flex items-center">
          {document.status !== "processing" && (
            <button
              onClick={() => onProcess(document.id, document.status === "ready")}
              disabled={isProcessing}
              className="rounded-lg p-2 text-muted-foreground transition-colors hover:bg-accent hover:text-foreground disabled:opacity-50"
              title={document.status === "ready" ? "Process again" : "Process document"}
            >
              <RefreshCw className={cn("h-4 w-4", isProcessing && "animate-spin")} />
            </button>
          )}
          <button
            onClick={handleDelete}
            disabled={isDeleting}
            className={cn(
              "flex items-center gap-1.5 rounded-lg p-2 text-sm font-semibold transition-colors",
              confirmDelete
                ? "bg-destructive text-destructive-foreground"
                : "text-muted-foreground hover:bg-accent hover:text-foreground"
            )}
            title="Delete"
          >
            <Trash2 className="h-4 w-4" />
            {confirmDelete && "Delete?"}
          </button>
        </div>
      </div>
    </article>
  );
}
