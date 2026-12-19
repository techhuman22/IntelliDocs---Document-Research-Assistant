"use client";

import {
  useState,
  useRef,
  useEffect,
  useCallback,
  Suspense,
} from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import toast from "react-hot-toast";
import { ChatSidebar } from "@/components/chat/ChatSidebar";
import { ChatMessage } from "@/components/chat/ChatMessage";
import { ChatInput } from "@/components/chat/ChatInput";
import { AgentActivityPanel, traceToSteps } from "@/components/chat/AgentActivityPanel";
import { chatApi } from "@/lib/api/chat";
import { queryKeys } from "@/lib/queryClient";
import { cn, generateId } from "@/lib/utils";
import type {
  ClientMessage,
  AgentTraceEntry,
  StreamEvent,
  ChatResponse,
  ChatSession,
  QuizOutput,
} from "@/types/chat";
import { ChevronDown, FileText, ListTree, PanelLeft } from "lucide-react";
import { documentsApi } from "@/lib/api/documents";

const STARTERS = [
  "What are the main ideas in my documents?",
  "Quiz me with 5 questions",
  "Summarize my newest document",
  "Explain the hardest part in simple words",
];

function ChatPageInner() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const queryClient = useQueryClient();

  const [activeSessionId, setActiveSessionId] = useState<string | null>(
    searchParams.get("session")
  );
  const [messages, setMessages] = useState<ClientMessage[]>([]);
  // The answer being written. It keeps its id once finished, so a quiz you have
  // started answering is not reset.
  const [draft, setDraft] = useState<ClientMessage | null>(null);
  const [isStreaming, setIsStreaming] = useState(false);
  const [agentTrace, setAgentTrace] = useState<AgentTraceEntry[]>([]);
  const [showAgentPanel, setShowAgentPanel] = useState(true);
  // Until it is toggled, the list shows on wide screens only
  const [isSidebarOpen, setIsSidebarOpen] = useState<boolean | null>(null);
  const [selectedDocIds, setSelectedDocIds] = useState<string[]>([]);
  const [showDocPicker, setShowDocPicker] = useState(false);
  const [selectedModel, setSelectedModel] = useState<string>();
  const docPickerRef = useRef<HTMLDivElement>(null);

  // Close doc picker on outside click
  useEffect(() => {
    if (!showDocPicker) return;
    const handler = (e: MouseEvent) => {
      if (docPickerRef.current && !docPickerRef.current.contains(e.target as Node)) {
        setShowDocPicker(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [showDocPicker]);

  const abortRef = useRef<AbortController | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const streamGenRef = useRef<AsyncGenerator<StreamEvent> | null>(null);

  // Sessions list
  const { data: sessionsData, isLoading: sessionsLoading } = useQuery({
    queryKey: queryKeys.sessions.list(),
    queryFn: () => chatApi.listSessions({ limit: 50 }),
  });

  // All ready documents for the doc picker
  const { data: docsData } = useQuery({
    queryKey: queryKeys.documents.list({ status: "ready" }),
    queryFn: () => documentsApi.list({ limit: 100 }),
  });

  const { data: models = [] } = useQuery({
    queryKey: queryKeys.models,
    queryFn: chatApi.listModels,
  });

  // Message history for active session
  const { data: historyData } = useQuery({
    queryKey: activeSessionId
      ? queryKeys.sessions.messages(activeSessionId)
      : ["noop"],
    queryFn: () => chatApi.getMessages(activeSessionId!),
    enabled: !!activeSessionId,
  });

  // Populate messages from history
  useEffect(() => {
    // While an answer is streaming, saved history is behind what's on screen
    if (!historyData || abortRef.current) return;
    const mapped: ClientMessage[] = historyData.messages.map((m) => ({
      id: m.id,
      role: m.role as "user" | "assistant",
      content: m.content,
      intent: m.intent ?? undefined,
      structured_data: m.structured_data,
      latency_ms: m.latency_ms ?? undefined,
      citations: (m.sources as ClientMessage["citations"]) ?? [],
      agent_trace: (m.agent_path ?? []).map((name) => ({
        agent_name: name,
        status: "success" as const,
        latency_ms: null,
        token_input: null,
        token_output: null,
      })),
      created_at: m.created_at,
    }));
    // Keep messages already on screen, so their quizzes and open panels stay as they are
    setMessages((prev) =>
      mapped.map((m, i) =>
        prev[i]?.role === m.role && prev[i].content === m.content ? prev[i] : m
      )
    );
  }, [historyData]);

  // Scroll to bottom on new message
  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, draft, agentTrace]);

  // Create session mutation
  const createSessionMutation = useMutation({
    mutationFn: chatApi.createSession,
    onSuccess: (session: ChatSession) => {
      setActiveSessionId(session.id);
      router.replace(`/chat?session=${session.id}`, { scroll: false });
      queryClient.invalidateQueries({ queryKey: queryKeys.sessions.lists });
    },
  });

  // Archive / delete session
  const archiveMutation = useMutation({
    mutationFn: chatApi.archiveSession,
    onSuccess: (_, id) => {
      queryClient.invalidateQueries({ queryKey: queryKeys.sessions.lists });
      if (id === activeSessionId) {
        setActiveSessionId(null);
        setMessages([]);
        router.replace("/chat", { scroll: false });
      }
      toast.success("Session archived");
    },
  });

  const closeSidebarOnPhone = () => {
    if (!window.matchMedia("(min-width: 1024px)").matches) setIsSidebarOpen(false);
  };

  const handleNewChat = useCallback(async () => {
    stopStreaming();
    setMessages([]);
    setDraft(null);
    setAgentTrace([]);
    setActiveSessionId(null);
    router.replace("/chat", { scroll: false });
  }, [router]);

  const handleSelectSession = useCallback(
    (id: string) => {
      if (id === activeSessionId) return;
      stopStreaming();
      setMessages([]);
      setDraft(null);
      setAgentTrace([]);
      setActiveSessionId(id);
      router.replace(`/chat?session=${id}`, { scroll: false });
    },
    [activeSessionId, router]
  );

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const handleSend = useCallback(
    async (text: string) => {
      if (!text.trim() || isStreaming) return;

      // Optimistic user message
      const userMsg: ClientMessage = {
        id: generateId(),
        role: "user",
        content: text,
        citations: [],
        agent_trace: [],
        created_at: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setAgentTrace([]);
      setIsStreaming(true);

      let answer: ClientMessage = {
        id: generateId(),
        role: "assistant",
        content: "",
        created_at: new Date().toISOString(),
      };
      const update = (changes: Partial<ClientMessage>) => {
        answer = { ...answer, ...changes };
        setDraft(answer);
      };
      update({});

      const abort = new AbortController();
      abortRef.current = abort;

      try {
        // Create session on first message
        let sessionId = activeSessionId;
        if (!sessionId) {
          const session = await chatApi.createSession({ title: text.slice(0, 60) });
          sessionId = session.id;
          setActiveSessionId(sessionId);
          router.replace(`/chat?session=${sessionId}`, { scroll: false });
          queryClient.invalidateQueries({ queryKey: queryKeys.sessions.lists });
        }

        const gen = chatApi.stream(
          {
            session_id: sessionId,
            query: text,
            document_ids: selectedDocIds.length > 0 ? selectedDocIds : undefined,
            model: selectedModel,
          },
          abort.signal
        );
        streamGenRef.current = gen;

        let finalTrace: AgentTraceEntry[] = [];

        for await (const event of gen) {
          if (abort.signal.aborted) break;

          // Backend sends event_type (not type), map to frontend actions:
          // "token"     → append to streaming text
          // "answer"    → replace the streaming text
          // "agent_start" / "agent_end" → show the step in the trace panel
          // "final"     → full response with citations + trace
          // "error"     → show toast
          if (event.event_type === "token") {
            update({ content: answer.content + (event.data as { token: string }).token });
          } else if (event.event_type === "answer") {
            const { text: content, quiz } = event.data as { text: string; quiz?: QuizOutput };
            update(quiz ? { content, structured_data: quiz } : { content });
          } else if (event.event_type === "agent_start") {
            const step = event.data as { agent: string; detail?: string };
            setAgentTrace((prev) => [
              ...prev.filter((s) => s.status !== "running"),
              {
                agent_name: step.agent,
                status: "running",
                detail: step.detail,
                latency_ms: null,
                token_input: null,
                token_output: null,
              },
            ]);
          } else if (event.event_type === "agent_end") {
            const step = event.data as {
              agent?: string;
              status?: string;
              latency_ms?: number;
              detail?: string | null;
            };
            const traceEntry: AgentTraceEntry = {
              agent_name: step.agent ?? "unknown",
              status: (step.status as AgentTraceEntry["status"]) ?? "success",
              latency_ms: step.latency_ms ?? null,
              detail: step.detail,
              token_input: null,
              token_output: null,
            };
            setAgentTrace((prev) => [
              ...prev.filter((s) => s.status !== "running"),
              traceEntry,
            ]);
            finalTrace = [...finalTrace, traceEntry];
          } else if (event.event_type === "final") {
            const payload = event.data as unknown as ChatResponse;
            update({
              content: payload.response || answer.content,
              intent: payload.intent,
              structured_data: payload.structured_data,
              citations: payload.citations,
              latency_ms: payload.latency_ms,
            });
            finalTrace = payload.agent_trace ?? finalTrace;
          } else if (event.event_type === "error") {
            toast.error((event.data as { message?: string })?.message ?? "Stream error");
            break;
          }
        }

        // Commit assistant message
        if (!abort.signal.aborted && answer.content) {
          const finished = { ...answer, agent_trace: finalTrace };
          setMessages((prev) => [...prev, finished]);
          queryClient.invalidateQueries({
            queryKey: queryKeys.sessions.messages(sessionId!),
          });
          queryClient.invalidateQueries({ queryKey: queryKeys.sessions.lists });
        }
      } catch (err: unknown) {
        if ((err as { name?: string })?.name !== "AbortError") {
          toast.error("Failed to send message");
        }
      } finally {
        setDraft(null);
        setIsStreaming(false);
        setAgentTrace((prev) => prev.filter((s) => s.status !== "running"));
        abortRef.current = null;
      }
    },
    [activeSessionId, isStreaming, queryClient, router, selectedDocIds, selectedModel]
  );

  // Ask the last question again. One that never got an answer was not saved, so it
  // is sent in place of the copy on screen.
  const lastQuestion = messages.findLast((m) => m.role === "user")?.content;
  const unanswered = messages[messages.length - 1]?.role === "user";
  const retry = () => {
    if (!lastQuestion) return;
    if (unanswered) setMessages((prev) => prev.slice(0, -1));
    handleSend(lastQuestion);
  };

  const sessions = sessionsData?.sessions ?? [];
  const documents = docsData?.items ?? [];
  const shown = draft ? [...messages, draft] : messages;

  return (
    <div className="relative flex h-full min-h-0">
      <ChatSidebar
        sessions={sessions}
        activeSessionId={activeSessionId}
        onSelect={(id) => {
          handleSelectSession(id);
          closeSidebarOnPhone();
        }}
        onNew={() => {
          handleNewChat();
          closeSidebarOnPhone();
        }}
        onDelete={(id) => archiveMutation.mutate(id)}
        isLoading={sessionsLoading}
        className={cn(
          "absolute inset-y-0 left-0 z-20 lg:static",
          isSidebarOpen === null ? "hidden lg:flex" : isSidebarOpen ? "flex" : "hidden"
        )}
      />
      {isSidebarOpen && (
        <button
          aria-label="Close chat list"
          onClick={() => setIsSidebarOpen(false)}
          className="absolute inset-0 z-10 bg-ink/50 lg:hidden"
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center gap-2 px-4 pt-4">
          <button
            onClick={() =>
              setIsSidebarOpen((open) => !(open ?? window.matchMedia("(min-width: 1024px)").matches))
            }
            className="rounded-xl p-2 transition-colors hover:bg-foreground hover:text-background"
            aria-label="Show or hide chat list"
          >
            <PanelLeft className="h-5 w-5" />
          </button>

          <div ref={docPickerRef} className="relative min-w-0">
            <button
              onClick={() => setShowDocPicker((v) => !v)}
              aria-expanded={showDocPicker}
              className="flex h-10 max-w-full items-center gap-2 rounded-xl bg-card px-3 text-sm font-semibold"
            >
              <FileText className="h-4 w-4 flex-shrink-0" />
              <span className="truncate">
                {selectedDocIds.length === 0
                  ? "All documents"
                  : `${selectedDocIds.length} document${selectedDocIds.length > 1 ? "s" : ""}`}
              </span>
              <ChevronDown className="h-4 w-4 flex-shrink-0" />
            </button>

            {showDocPicker && (
              <div className="absolute left-0 top-full z-30 mt-2 w-[min(20rem,75vw)] animate-slide-in rounded-2xl bg-card p-2 shadow-xl">
                <div className="max-h-64 overflow-y-auto">
                  {documents.length === 0 ? (
                    <p className="p-3 text-sm text-muted-foreground">
                      Upload a document first, then pick it here.
                    </p>
                  ) : (
                    documents.map((doc) => (
                      <label
                        key={doc.id}
                        className="flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2 text-sm hover:bg-accent"
                      >
                        <input
                          type="checkbox"
                          checked={selectedDocIds.includes(doc.id)}
                          onChange={(e) => {
                            setSelectedDocIds((prev) =>
                              e.target.checked
                                ? [...prev, doc.id]
                                : prev.filter((id) => id !== doc.id)
                            );
                          }}
                          className="h-4 w-4 accent-primary"
                        />
                        <span className="min-w-0 flex-1 truncate">{doc.original_filename}</span>
                        {doc.status !== "ready" && (
                          <span className="text-xs text-muted-foreground">{doc.status}</span>
                        )}
                      </label>
                    ))
                  )}
                </div>
                {selectedDocIds.length > 0 && (
                  <button onClick={() => setSelectedDocIds([])} className="btn btn-quiet mt-2 w-full text-sm">
                    Search all documents
                  </button>
                )}
              </div>
            )}
          </div>

          <select
            aria-label="Model"
            value={selectedModel ?? models.find((m) => m.is_default)?.id ?? ""}
            onChange={(e) => setSelectedModel(e.target.value)}
            disabled={isStreaming}
            className="ml-auto h-10 min-w-0 rounded-xl bg-card px-3 text-sm font-semibold disabled:opacity-60"
          >
            {models.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name}
              </option>
            ))}
          </select>

          <button
            onClick={() => setShowAgentPanel((v) => !v)}
            aria-pressed={showAgentPanel}
            className={cn(
              "rounded-xl p-2 transition-colors",
              showAgentPanel ? "bg-foreground text-background" : "hover:bg-foreground/10"
            )}
            aria-label="Show steps while answering"
            title="Show steps while answering"
          >
            <ListTree className="h-5 w-5" />
          </button>
        </div>

        <div className="flex min-h-0 flex-1">
          <div className="flex-1 overflow-y-auto px-4 py-6">
            <div className="mx-auto flex min-h-full max-w-3xl flex-col gap-6">
              {shown.length === 0 ? (
                <div className="my-auto flex flex-col gap-8">
                  <h1 className="max-w-xl text-[clamp(2.5rem,6vw,4.5rem)] font-extrabold leading-[0.95]">
                    What are we studying today?
                  </h1>
                  <ul className="flex max-w-xl flex-wrap gap-2">
                    {STARTERS.map((text) => (
                      <li key={text}>
                        <button onClick={() => handleSend(text)} className="suggestion">
                          {text}
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                shown.map((msg, i) => {
                  const isLast = i === shown.length - 1 && !isStreaming;
                  if (msg === draft && !msg.content && showAgentPanel) return null;
                  return (
                    <ChatMessage
                      key={msg.id}
                      message={msg}
                      isStreaming={msg === draft}
                      isLast={isLast}
                      onAsk={handleSend}
                      onRetry={isLast ? retry : undefined}
                    />
                  );
                })
              )}
              {showAgentPanel && isStreaming && (
                <AgentActivityPanel
                  steps={traceToSteps(agentTrace)}
                  isStreaming
                  className="w-full max-w-md animate-slide-in self-start rounded-3xl rounded-bl-md"
                />
              )}
              <div ref={bottomRef} />
            </div>
          </div>
        </div>

        <div className="mx-auto w-full max-w-3xl px-4 pb-4">
          <ChatInput onSend={handleSend} onStop={stopStreaming} isStreaming={isStreaming} />
        </div>
      </div>
    </div>
  );
}

export default function ChatPage() {
  return (
    <Suspense fallback={<div className="flex flex-1 items-center justify-center text-muted-foreground text-sm">Loading…</div>}>
      <ChatPageInner />
    </Suspense>
  );
}
