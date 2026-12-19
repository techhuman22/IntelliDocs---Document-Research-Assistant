"use client";

import { useEffect, useRef } from "react";
import { X } from "lucide-react";
import { cn } from "@/lib/utils";
import type { Citation } from "@/types/chat";

interface SourcePanelProps {
  citations: Citation[];
  /** The source number to read first. */
  position: number;
  onSelect: (position: number) => void;
  onClose: () => void;
}

/** Slides in from the side with the passage an answer was based on. */
export function SourcePanel({ citations, position, onSelect, onClose }: SourcePanelProps) {
  const ref = useRef<HTMLDialogElement>(null);
  const source = citations.find((c) => c.position === position);

  useEffect(() => {
    ref.current?.showModal();
  }, []);

  if (!source) return null;

  return (
    <dialog
      ref={ref}
      aria-label={`Source ${position}`}
      onClose={onClose}
      onClick={(e) => e.target === e.currentTarget && ref.current?.close()}
      className="source-panel"
    >
      <div className="flex h-full flex-col">
        <div className="flex items-start gap-3 bg-tab-chat p-5 text-ink">
          <div className="min-w-0 flex-1">
            <p className="break-words font-display text-lg font-bold leading-snug">
              {source.original_filename}
            </p>
            {source.page_number && <p className="mt-0.5 text-sm">Page {source.page_number}</p>}
          </div>
          <button
            onClick={() => ref.current?.close()}
            aria-label="Close"
            className="rounded-lg p-1.5 transition-colors hover:bg-ink/10"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {citations.length > 1 && (
          <div className="flex flex-wrap gap-1.5 px-5 pt-4">
            {citations.map((c) => (
              <button
                key={c.position}
                onClick={() => onSelect(c.position)}
                aria-pressed={c.position === position}
                aria-label={`Source ${c.position}`}
                className={cn(
                  "h-9 min-w-9 rounded-lg px-2 font-display text-sm font-bold transition-colors",
                  c.position === position ? "bg-foreground text-background" : "bg-muted hover:bg-accent"
                )}
              >
                {c.position}
              </button>
            ))}
          </div>
        )}

        <div key={position} className="flex-1 animate-slide-in overflow-y-auto p-5">
          {source.content ? (
            <p className="whitespace-pre-line break-words leading-relaxed">{source.content}</p>
          ) : (
            <p className="text-muted-foreground">
              This answer was saved before passages were kept with it. Ask the question again to
              read its sources.
            </p>
          )}
        </div>
      </div>
    </dialog>
  );
}
