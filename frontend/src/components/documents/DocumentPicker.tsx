import Link from "next/link";
import { Loader2 } from "lucide-react";
import { cn, getStatusBadgeClass } from "@/lib/utils";
import type { Document } from "@/types/document";

interface DocumentPickerProps {
  documents: Document[];
  isLoading: boolean;
  /** A document id, or "" for all of them. */
  value: string;
  onChange: (id: string) => void;
}

/** Choose one document, or all of them, for a summary, quiz or deck. */
export function DocumentPicker({ documents, isLoading, value, onChange }: DocumentPickerProps) {
  if (isLoading) {
    return (
      <p className="flex items-center gap-2 py-2 text-muted-foreground">
        <Loader2 className="h-4 w-4 animate-spin" /> Loading documents
      </p>
    );
  }
  if (documents.length === 0) {
    return (
      <p>
        You have no documents yet.{" "}
        <Link href="/documents" className="text-link">
          Upload one
        </Link>
      </p>
    );
  }

  const options = [
    { id: "", name: "All documents", status: "ready" },
    ...documents.map((d) => ({ id: d.id, name: d.original_filename, status: d.status })),
  ];
  return (
    <fieldset>
      <legend className="mb-2 font-display font-bold">Which document?</legend>
      <div className="grid max-h-72 gap-1 overflow-y-auto">
        {options.map((option) => (
          <label
            key={option.id}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition-colors",
              value === option.id ? "bg-accent font-semibold" : "hover:bg-muted"
            )}
          >
            <input
              type="radio"
              name="document"
              checked={value === option.id}
              onChange={() => onChange(option.id)}
              className="h-4 w-4 flex-shrink-0 accent-primary"
            />
            <span className="min-w-0 flex-1 truncate">{option.name}</span>
            {option.status !== "ready" && (
              <span
                className={cn(
                  "rounded-md px-2 py-0.5 text-xs font-semibold",
                  getStatusBadgeClass(option.status)
                )}
              >
                {option.status}
              </span>
            )}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
