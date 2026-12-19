"use client";

import { useState } from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import { Check, ChevronDown, Copy, RotateCcw } from "lucide-react";
import toast from "react-hot-toast";
import { cn, formatLatency } from "@/lib/utils";
import type { ClientMessage } from "@/types/chat";
import { ThinkingDots } from "@/components/common/LoadingSpinner";
import { AgentActivityPanel, traceToSteps } from "./AgentActivityPanel";
import { ChatQuiz } from "./ChatQuiz";
import { SourcePanel } from "./SourcePanel";
import { asQuiz, followUps, linkSources, splitQuiz } from "./messageText";

interface ChatMessageProps {
  message: ClientMessage;
  isStreaming?: boolean;
  /** The newest message gets suggestions and a retry button. */
  isLast?: boolean;
  onAsk?: (message: string) => void;
  onRetry?: () => void;
}

export function ChatMessage({ message, isStreaming, isLast, onAsk, onRetry }: ChatMessageProps) {
  if (message.role === "user") {
    return (
      <div className="flex max-w-[85%] animate-slide-in flex-col items-end gap-2 self-end">
        <div className="chat-bubble-user">{message.content}</div>
        {onRetry && (
          <button onClick={onRetry} className="message-action">
            <RotateCcw className="h-4 w-4" /> No answer yet. Try again
          </button>
        )}
      </div>
    );
  }
  return (
    <Answer
      message={message}
      isStreaming={isStreaming}
      isLast={isLast}
      onAsk={onAsk}
      onRetry={onRetry}
    />
  );
}

function Answer({ message, isStreaming, isLast, onAsk, onRetry }: ChatMessageProps) {
  const [showSteps, setShowSteps] = useState(false);
  const [openSource, setOpenSource] = useState<number | null>(null);
  const [copied, setCopied] = useState(false);

  const citations = message.citations ?? [];
  const steps = message.agent_trace ?? [];
  const quiz = asQuiz(message.structured_data);
  const { before, after } = quiz ? splitQuiz(message.content, quiz) : { before: message.content, after: "" };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast.error("Your browser blocked copying");
    }
  };

  const markdown = (text: string) =>
    text && (
      <div className="prose max-w-none">
        <ReactMarkdown
          remarkPlugins={[remarkGfm]}
          components={{
            a: ({ href, children }) => {
              const number = href?.match(/^#source-(\d+)$/)?.[1];
              if (!number) {
                return (
                  <a href={href} target="_blank" rel="noopener noreferrer">
                    {children}
                  </a>
                );
              }
              const source = citations.find((c) => c.position === Number(number));
              return source ? (
                <button
                  className="source-chip"
                  onClick={() => setOpenSource(source.position)}
                  title={source.original_filename}
                  aria-label={`Read source ${number}`}
                >
                  {number}
                </button>
              ) : (
                <span className="source-chip">{number}</span>
              );
            },
            table: ({ children }) => (
              <div className="overflow-x-auto">
                <table>{children}</table>
              </div>
            ),
          }}
        >
          {linkSources(text)}
        </ReactMarkdown>
      </div>
    );

  return (
    <div className="flex max-w-[min(100%,46rem)] animate-slide-in flex-col items-start gap-2 self-start">
      <div className="chat-bubble-assistant">
        {isStreaming && !message.content ? (
          <ThinkingDots />
        ) : (
          <div className="flex flex-col gap-5">
            {markdown(before)}
            {quiz && <ChatQuiz quiz={quiz} onAsk={onAsk} />}
            {markdown(after)}
          </div>
        )}

        {citations.length > 0 && (
          <ul className="mt-4 flex flex-wrap gap-2 border-t pt-3">
            {citations.map((c) => (
              <li key={c.position} className="max-w-full">
                <button
                  onClick={() => setOpenSource(c.position)}
                  className="flex max-w-full items-center gap-2 rounded-lg bg-muted py-1 pl-1 pr-2.5 text-sm transition-colors hover:bg-accent"
                >
                  <span className="source-chip mx-0">{c.position}</span>
                  <span className="max-w-[14rem] truncate">{c.original_filename}</span>
                  {c.page_number && (
                    <span className="flex-shrink-0 text-muted-foreground">page {c.page_number}</span>
                  )}
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      {!isStreaming && (
        <div className="flex flex-wrap items-center gap-1">
          {/* Copying a quiz would paste its answers, so it has no copy button */}
          {!quiz && (
            <button onClick={copy} className="message-action">
              {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
              {copied ? "Copied" : "Copy"}
            </button>
          )}
          {onRetry && (
            <button onClick={onRetry} className="message-action">
              <RotateCcw className="h-4 w-4" /> Ask again
            </button>
          )}
          {steps.length > 0 && (
            <button
              onClick={() => setShowSteps(!showSteps)}
              aria-expanded={showSteps}
              className="message-action"
            >
              <ChevronDown className={cn("h-4 w-4 transition-transform", showSteps && "rotate-180")} />
              How it got there
              {message.latency_ms ? ` (${formatLatency(message.latency_ms)})` : ""}
            </button>
          )}
        </div>
      )}

      {showSteps && (
        <AgentActivityPanel steps={traceToSteps(steps)} isStreaming={false} className="w-full rounded-2xl" />
      )}

      {isLast && onAsk && !isStreaming && (
        <ul className="mt-1 flex flex-wrap gap-2">
          {followUps(message).map((text) => (
            <li key={text}>
              <button onClick={() => onAsk(text)} className="suggestion">
                {text}
              </button>
            </li>
          ))}
        </ul>
      )}

      {openSource !== null && (
        <SourcePanel
          citations={citations}
          position={openSource}
          onSelect={setOpenSource}
          onClose={() => setOpenSource(null)}
        />
      )}
    </div>
  );
}
