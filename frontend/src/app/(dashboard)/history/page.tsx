"use client";

import { useState } from "react";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { Search, Trash2 } from "lucide-react";
import toast from "react-hot-toast";
import { chatApi } from "@/lib/api/chat";
import { queryKeys } from "@/lib/queryClient";
import { formatRelativeTime, formatDateTime } from "@/lib/utils";
import { PageHeader } from "@/components/common/PageHeader";
import { PageLoader } from "@/components/common/LoadingSpinner";

export default function HistoryPage() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");

  const { data, isLoading } = useQuery({
    queryKey: queryKeys.sessions.list(),
    queryFn: () => chatApi.listSessions({ limit: 100 }),
  });

  const archiveMutation = useMutation({
    mutationFn: chatApi.archiveSession,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sessions.lists });
      toast.success("Session deleted");
    },
    onError: () => toast.error("Failed to delete session"),
  });

  const sessions = (data?.sessions ?? []).filter((s) =>
    search
      ? (s.title ?? "Untitled conversation")
          .toLowerCase()
          .includes(search.toLowerCase())
      : true
  );

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6 p-5 py-8 sm:p-8 lg:py-12">
      <PageHeader title="History" subtitle="Every chat you have had, newest first.">
        <div className="relative w-full sm:w-72">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search chats"
            placeholder="Search chats"
            className="field !border-transparent !pl-10 focus:!border-foreground"
          />
        </div>
      </PageHeader>

      {isLoading ? (
        <PageLoader label="Loading history…" />
      ) : sessions.length === 0 ? (
        <div className="card-base flex flex-col items-start gap-4 !p-8">
          <p className="font-display text-2xl font-bold">
            {search ? "No chats match that" : "No chats yet"}
          </p>
          {!search && (
            <Link href="/chat" className="btn btn-primary">
              Start a chat
            </Link>
          )}
        </div>
      ) : (
        <ul className="card-base divide-y !p-2">
          {sessions.map((session) => (
            <li key={session.id} className="flex items-center gap-2">
              <Link
                href={`/chat?session=${session.id}`}
                className="min-w-0 flex-1 rounded-xl px-4 py-3.5 transition-colors hover:bg-accent"
              >
                <span className="block truncate font-display text-lg font-semibold">
                  {session.title ?? "Untitled conversation"}
                </span>
                <span
                  className="text-sm text-muted-foreground"
                  title={formatDateTime(session.created_at)}
                >
                  {session.message_count} messages, {formatRelativeTime(session.last_active_at)}
                </span>
              </Link>
              <button
                onClick={() => archiveMutation.mutate(session.id)}
                disabled={archiveMutation.isPending && archiveMutation.variables === session.id}
                className="rounded-lg p-2.5 text-muted-foreground transition-colors hover:bg-destructive hover:text-destructive-foreground"
                aria-label={`Delete ${session.title ?? "chat"}`}
              >
                <Trash2 className="h-5 w-5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
