"use client";

import {
  Compass,
  Files,
  Globe,
  GraduationCap,
  ListChecks,
  Loader2,
  PenLine,
  ScrollText,
  Search,
  X,
  type LucideIcon,
} from "lucide-react";
import { cn, formatLatency, getAgentLabel } from "@/lib/utils";
import type { AgentTraceEntry } from "@/types/chat";

interface AgentStep {
  name: string;
  status: "waiting" | "running" | "success" | "error" | "skipped";
  latency_ms?: number;
  detail?: string;
}

const ICONS: Record<string, LucideIcon> = {
  router: Compass,
  agent: Compass,
  retrieval: Search,
  search_docs: Search,
  summary: ScrollText,
  summarize_doc: ScrollText,
  compare_docs: Files,
  extract_info: ListChecks,
  quiz: GraduationCap,
  generate_quiz: GraduationCap,
  web_search: Globe,
  final_response: PenLine,
};

/** Convert the backend's trace to steps for display. */
export function traceToSteps(trace: AgentTraceEntry[]): AgentStep[] {
  return trace.map((t) => ({
    name: t.agent_name,
    status: t.status,
    latency_ms: t.latency_ms ?? undefined,
    detail: t.detail ?? undefined,
  }));
}

interface AgentActivityPanelProps {
  steps: AgentStep[];
  isStreaming: boolean;
  className?: string;
}

/** The steps taken to answer a question, live while it is being answered. */
export function AgentActivityPanel({ steps, isStreaming, className }: AgentActivityPanelProps) {
  if (steps.length === 0 && !isStreaming) return null;
  const rows: AgentStep[] =
    isStreaming && steps.every((s) => s.status !== "running")
      ? [...steps, { name: "Thinking", status: "running" }]
      : steps;

  return (
    <ol className={cn("flex flex-col gap-1 bg-card p-3", className)}>
      {rows.map((step, i) => {
        const Icon =
          step.status === "running" ? Loader2 : step.status === "error" ? X : ICONS[step.name] ?? Compass;
        return (
          <li key={step.name + i} className="flex animate-slide-in items-start gap-3 rounded-xl p-1.5">
            <span
              className={cn(
                "flex h-7 w-7 flex-shrink-0 items-center justify-center rounded-lg text-ink",
                step.status === "running"
                  ? "bg-tab-chat"
                  : step.status === "error"
                    ? "bg-tab-dashboard"
                    : "bg-tab-quiz"
              )}
            >
              <Icon
                className={cn("h-4 w-4", step.status === "running" && "animate-spin")}
                strokeWidth={2.4}
              />
            </span>
            <span className="min-w-0 flex-1 pt-1 text-sm leading-tight">
              <span className={cn("block", step.status === "running" && "font-semibold")}>
                {getAgentLabel(step.name)}
              </span>
              {step.detail && (
                <span className="mt-0.5 block truncate text-muted-foreground" title={step.detail}>
                  {step.detail}
                </span>
              )}
            </span>
            {step.latency_ms != null && (
              <span className="flex-shrink-0 pt-1 text-xs tabular-nums leading-tight text-muted-foreground">
                {formatLatency(step.latency_ms)}
              </span>
            )}
          </li>
        );
      })}
    </ol>
  );
}
