"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { FileText, GraduationCap, MessageSquare, Upload } from "lucide-react";
import { DashboardCard } from "@/components/dashboard/DashboardCard";
import { PageHeader } from "@/components/common/PageHeader";
import { PageLoader } from "@/components/common/LoadingSpinner";
import { useAuthContext } from "@/contexts/AuthContext";
import { documentsApi } from "@/lib/api/documents";
import { chatApi } from "@/lib/api/chat";
import { queryKeys } from "@/lib/queryClient";
import { cn, formatRelativeTime, getStatusBadgeClass } from "@/lib/utils";

const count = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

function greeting() {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  return "Good evening";
}

export default function DashboardPage() {
  const { user } = useAuthContext();

  const { data: stats, isLoading: statsLoading } = useQuery({
    queryKey: queryKeys.documents.stats,
    queryFn: documentsApi.getStorageStats,
  });

  const { data: chats, isLoading: chatsLoading } = useQuery({
    queryKey: queryKeys.sessions.list({ limit: 5 }),
    queryFn: () => chatApi.listSessions({ limit: 5 }),
  });

  const { data: documents, isLoading: documentsLoading } = useQuery({
    queryKey: queryKeys.documents.list({ limit: 5 }),
    queryFn: () => documentsApi.list({ limit: 5 }),
  });

  if (statsLoading || chatsLoading || documentsLoading) {
    return <PageLoader label="Loading your binder" />;
  }

  const name = user?.full_name?.split(" ")[0];
  const recentChats = chats?.sessions ?? [];
  const recentDocuments = documents?.items ?? [];

  return (
    <div className="mx-auto flex max-w-6xl flex-col gap-8 p-5 py-8 sm:p-8 lg:py-12">
      <PageHeader
        title={name ? `${greeting()}, ${name}` : greeting()}
        subtitle={`You have ${count(stats?.document_count ?? 0, "document")} and ${count(chats?.total ?? 0, "chat")}.`}
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <DashboardCard
          title="Start a chat"
          subtitle="Ask about anything you uploaded"
          href="/chat"
          icon={MessageSquare}
          color="bg-tab-chat"
          className="lg:col-span-2"
        />
        <DashboardCard
          title="Upload"
          subtitle="PDF, DOCX or TXT"
          href="/documents"
          icon={Upload}
          color="bg-tab-documents"
        />
        <DashboardCard
          title="Take a quiz"
          subtitle="Test what you remember"
          href="/quiz"
          icon={GraduationCap}
          color="bg-tab-quiz"
        />
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <RecentList title="Recent documents" href="/documents" empty="Nothing uploaded yet.">
          {recentDocuments.map((doc) => (
            <li key={doc.id} className="flex items-center gap-3 px-3 py-2.5">
              <FileText className="h-5 w-5 flex-shrink-0 text-primary" />
              <span className="min-w-0 flex-1 truncate font-medium">{doc.original_filename}</span>
              {doc.status === "ready" ? (
                <span className="flex-shrink-0 text-sm text-muted-foreground">
                  {formatRelativeTime(doc.created_at)}
                </span>
              ) : (
                <span
                  className={cn(
                    "rounded-md px-2 py-0.5 text-xs font-semibold",
                    getStatusBadgeClass(doc.status)
                  )}
                >
                  {doc.status}
                </span>
              )}
            </li>
          ))}
        </RecentList>

        <RecentList title="Recent chats" href="/history" empty="No chats yet.">
          {recentChats.map((session) => (
            <li key={session.id}>
              <Link
                href={`/chat?session=${session.id}`}
                className="flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-accent"
              >
                <MessageSquare className="h-5 w-5 flex-shrink-0 text-primary" />
                <span className="min-w-0 flex-1 truncate font-medium">
                  {session.title ?? "Untitled conversation"}
                </span>
                <span className="flex-shrink-0 text-sm text-muted-foreground">
                  {formatRelativeTime(session.last_active_at)}
                </span>
              </Link>
            </li>
          ))}
        </RecentList>
      </div>
    </div>
  );
}

function RecentList({
  title,
  href,
  empty,
  children,
}: {
  title: string;
  href: string;
  empty: string;
  children: React.ReactNode[];
}) {
  return (
    <section className="card-base min-w-0 !p-4">
      <div className="flex items-baseline justify-between px-3 pb-2 pt-1">
        <h2 className="text-xl font-bold">{title}</h2>
        <Link href={href} className="text-link text-sm">
          See all
        </Link>
      </div>
      {children.length > 0 ? (
        <ul>{children}</ul>
      ) : (
        <p className="px-3 py-4 text-muted-foreground">{empty}</p>
      )}
    </section>
  );
}
