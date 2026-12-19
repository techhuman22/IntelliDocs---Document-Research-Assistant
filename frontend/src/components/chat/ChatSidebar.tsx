"use client";

import { Plus, Trash2 } from "lucide-react";
import { cn, formatRelativeTime } from "@/lib/utils";
import type { ChatSession } from "@/types/chat";

interface ChatSidebarProps {
  sessions: ChatSession[];
  activeSessionId: string | null;
  onSelect: (sessionId: string) => void;
  onNew: () => void;
  onDelete: (sessionId: string) => void;
  isLoading?: boolean;
  className?: string;
}

export function ChatSidebar({
  sessions,
  activeSessionId,
  onSelect,
  onNew,
  onDelete,
  isLoading,
  className,
}: ChatSidebarProps) {
  return (
    <aside className={cn("w-60 flex-shrink-0 flex-col bg-card", className)}>
      <div className="p-3">
        <button onClick={onNew} className="btn btn-ink w-full">
          <Plus className="h-4 w-4" strokeWidth={2.6} />
          New chat
        </button>
      </div>

      <div className="flex-1 overflow-y-auto px-2 pb-3">
        {isLoading ? (
          <div className="flex flex-col gap-2 p-1">
            {[...Array(5)].map((_, i) => (
              <div key={i} className="h-12 animate-pulse rounded-xl bg-muted" />
            ))}
          </div>
        ) : sessions.length === 0 ? (
          <p className="p-4 text-sm text-muted-foreground">Your chats will be listed here.</p>
        ) : (
          <ul className="space-y-0.5">
            {sessions.map((session) => {
              const isActive = session.id === activeSessionId;
              return (
                <li key={session.id} className="group relative">
                  <button
                    onClick={() => onSelect(session.id)}
                    aria-current={isActive ? "true" : undefined}
                    className={cn(
                      "block w-full rounded-xl py-2 pl-3 pr-9 text-left transition-colors",
                      isActive ? "bg-tab-chat text-ink" : "hover:bg-accent"
                    )}
                  >
                    <span className="block truncate text-sm font-semibold">
                      {session.title ?? "Untitled conversation"}
                    </span>
                    <span className={cn("text-xs", !isActive && "text-muted-foreground")}>
                      {formatRelativeTime(session.last_active_at)}
                    </span>
                  </button>
                  <button
                    onClick={() => onDelete(session.id)}
                    aria-label={`Delete ${session.title ?? "chat"}`}
                    className={cn(
                      "absolute right-1.5 top-1/2 -translate-y-1/2 rounded-md p-1.5 opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100 [@media(hover:none)]:opacity-70",
                      isActive && "text-ink"
                    )}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </aside>
  );
}
