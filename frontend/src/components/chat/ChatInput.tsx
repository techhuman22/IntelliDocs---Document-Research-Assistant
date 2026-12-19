"use client";

import { useRef, useState, KeyboardEvent } from "react";
import { ArrowUp, Square } from "lucide-react";

interface ChatInputProps {
  onSend: (message: string) => void;
  onStop?: () => void;
  isStreaming?: boolean;
  placeholder?: string;
}

export function ChatInput({
  onSend,
  onStop,
  isStreaming = false,
  placeholder = "Ask about your documents",
}: ChatInputProps) {
  const [value, setValue] = useState("");
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  const handleSend = () => {
    const trimmed = value.trim();
    if (!trimmed || isStreaming) return;
    onSend(trimmed);
    setValue("");
    if (textareaRef.current) textareaRef.current.style.height = "auto";
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      e.preventDefault();
      handleSend();
    }
  };

  const handleInput = () => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = `${Math.min(el.scrollHeight, 200)}px`;
  };

  return (
    <div className="flex items-end gap-2 rounded-3xl bg-card p-2 pl-5 outline outline-2 outline-transparent transition-[outline-color] focus-within:outline-foreground">
      <textarea
        ref={textareaRef}
        value={value}
        onChange={(e) => setValue(e.target.value)}
        onInput={handleInput}
        onKeyDown={handleKeyDown}
        rows={1}
        aria-label="Your question"
        title="Enter to send, Shift+Enter for a new line"
        placeholder={placeholder}
        className="max-h-[200px] flex-1 resize-none bg-transparent py-2.5 leading-relaxed placeholder:text-muted-foreground"
      />
      {isStreaming ? (
        <button onClick={onStop} className="btn btn-ink h-11 w-11 flex-shrink-0 !p-0" aria-label="Stop">
          <Square className="h-4 w-4 fill-current" />
        </button>
      ) : (
        <button
          onClick={handleSend}
          disabled={!value.trim()}
          className="btn btn-primary h-11 w-11 flex-shrink-0 !p-0"
          aria-label="Send"
        >
          <ArrowUp className="h-5 w-5" strokeWidth={2.6} />
        </button>
      )}
    </div>
  );
}
