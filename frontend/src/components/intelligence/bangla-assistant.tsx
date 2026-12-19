"use client";

import * as React from "react";
import { Loader2, MessageSquareText, Send, X } from "lucide-react";
import { apiRequest, ApiError } from "@/lib/api";
import { useLanguage } from "@/components/providers/language-context";
import { cn } from "@/lib/utils";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  text: string;
  source?: string;
}

export function BanglaAssistantWidget() {
  const { locale } = useLanguage();
  const [open, setOpen] = React.useState(false);
  const [input, setInput] = React.useState("");
  const [sending, setSending] = React.useState(false);
  const [messages, setMessages] = React.useState<ChatMessage[]>([
    {
      id: "welcome",
      role: "assistant",
      text:
        locale === "bn"
          ? "স্বাগতম! আমি CivicLens বাংলা/ইংরেজি সহায়ক। রিপোর্ট করার নিয়ম, ৫টি বিভাগ, স্ট্যাটাস বা গোপনীয়তা নীতি সম্পর্কে জিজ্ঞাসা করুন।"
          : "Welcome! I am the CivicLens bilingual guide. Ask about how to report an issue, the 5 categories, status meanings, or privacy rules.",
      source: "CivicLens Documentation",
    },
  ]);

  const sendMessage = async (textToSend?: string) => {
    const content = (textToSend ?? input).trim();
    if (!content || sending) return;
    setInput("");
    setMessages((prev) => [
      ...prev,
      { id: `${Date.now()}-u`, role: "user", text: content },
    ]);
    setSending(true);
    try {
      const res = await apiRequest<{ answer: string; source: string }>(
        "/intelligence/assistant/chat",
        {
          method: "POST",
          body: JSON.stringify({ message: content, language: locale }),
        }
      );
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-a`,
          role: "assistant",
          text: res.answer,
          source: res.source,
        },
      ]);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `${Date.now()}-e`,
          role: "assistant",
          text:
            err instanceof ApiError
              ? err.message
              : "Unable to reach the assistant service right now.",
        },
      ]);
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed bottom-4 right-4 z-40">
      {open ? (
        <div className="surface-card flex h-[440px] w-[calc(100vw-2rem)] max-w-sm flex-col overflow-hidden rounded-2xl shadow-2xl border-teal-500/30">
          <div className="flex items-center justify-between border-b border-slate-800 bg-navy-900 px-4 py-3">
            <div className="flex items-center gap-2 min-w-0">
              <MessageSquareText className="h-4 w-4 text-teal-400 shrink-0" />
              <div className="min-w-0">
                <p className="text-xs font-semibold text-slate-100 truncate">
                  {locale === "bn" ? "CivicLens সহায়ক" : "CivicLens Assistant"}
                </p>
                <p className="text-[10px] text-slate-400">
                  {locale === "bn" ? "বাংলা ও ইংরেজি গাইড" : "Docs-grounded BN / EN guide"}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-lg p-1 text-slate-400 hover:bg-slate-800 hover:text-white"
              aria-label="Close assistant"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3.5 space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className={cn(
                  "rounded-xl px-3 py-2 text-xs leading-relaxed max-w-[90%]",
                  m.role === "user"
                    ? "ml-auto bg-teal-500/20 text-teal-100 border border-teal-500/30"
                    : "bg-navy-900 text-slate-200 border border-slate-800"
                )}
              >
                <p>{m.text}</p>
                {m.source && (
                  <p className="mt-1 text-[10px] text-slate-500">{m.source}</p>
                )}
              </div>
            ))}
            {sending && (
              <div className="inline-flex items-center gap-1.5 text-xs text-slate-400">
                <Loader2 className="h-3.5 w-3.5 animate-spin text-teal-400" />
                {locale === "bn" ? "উত্তর প্রস্তুত হচ্ছে..." : "Checking docs..."}
              </div>
            )}
          </div>

          <div className="border-t border-slate-800 bg-navy-900/70 p-2.5 flex items-center gap-2">
            <input
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  sendMessage();
                }
              }}
              placeholder={
                locale === "bn"
                  ? "বাংলা বা ইংরেজিতে লিখুন..."
                  : "Ask in English or Bangla..."
              }
              className="flex-1 rounded-lg border border-slate-700 bg-navy-950 px-3 py-2 text-xs text-slate-100 placeholder:text-slate-500 focus:border-teal-500 focus:outline-none"
            />
            <button
              type="button"
              onClick={() => sendMessage()}
              disabled={sending || !input.trim()}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-teal-500 text-slate-950 hover:bg-teal-400 disabled:opacity-50"
              aria-label="Send message"
            >
              <Send className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      ) : (
        <button
          type="button"
          onClick={() => setOpen(true)}
          className="inline-flex items-center gap-2 rounded-full border border-teal-400/40 bg-navy-900/95 px-4 py-2.5 text-xs font-semibold text-teal-200 shadow-xl hover:bg-navy-800 transition-colors cursor-pointer"
        >
          <MessageSquareText className="h-4 w-4 text-teal-400" />
          <span>{locale === "bn" ? "সহায়ক (বাংলা)" : "BN / EN Guide"}</span>
        </button>
      )}
    </div>
  );
}
