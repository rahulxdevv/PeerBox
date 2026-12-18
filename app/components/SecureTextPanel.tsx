"use client";

import { useEffect, useState } from "react";
import { Send, Copy, Check, Flame, Trash2, Lock } from "lucide-react";
import { SecureTextMessage } from "@/lib/transfer";

type SecureTextPanelProps = {
  isSecure: boolean;
  messages: SecureTextMessage[];
  onSendMessage: (text: string, burnAfterSeconds?: number) => Promise<void>;
  onWipeMessages: () => void;
};

const BURN_OPTIONS = [
  { label: "Session only", value: 0 },
  { label: "Burn in 30s", value: 30 },
  { label: "Burn in 2m", value: 120 },
  { label: "Burn in 5m", value: 300 },
];

export default function SecureTextPanel({
  isSecure,
  messages,
  onSendMessage,
  onWipeMessages,
}: SecureTextPanelProps) {
  const [inputText, setInputText] = useState("");
  const [burnAfterSeconds, setBurnAfterSeconds] = useState<number>(0);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [now, setNow] = useState<number>(() => Date.now());

  const hasExpiring = messages.some((m) => Boolean(m.burnAfterSeconds && m.burnAfterSeconds > 0));

  useEffect(() => {
    if (!hasExpiring) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [hasExpiring]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputText.trim() || !isSecure || sending) return;

    try {
      setSending(true);
      await onSendMessage(
        inputText.trim(),
        burnAfterSeconds > 0 ? burnAfterSeconds : undefined,
      );
      setInputText("");
    } finally {
      setSending(false);
    }
  };

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {}
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-[#262830] bg-[#18191e] px-4 py-3">
        <div className="flex items-center gap-2">
          <Lock className="h-4 w-4 text-emerald-400" />
          <div>
            <p className="text-xs font-medium text-zinc-100">Encrypted notes & clipboard sync</p>
            <p className="text-[11px] text-zinc-500">
              Memory-only ephemeral notes with optional self-destruct timer.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex items-center gap-1.5 rounded-xl border border-[#262830] bg-[#131418] px-2.5 py-1.5 text-[11px]">
            <Flame className="h-3.5 w-3.5 text-amber-400" />
            <select
              value={burnAfterSeconds}
              onChange={(e) => setBurnAfterSeconds(Number(e.target.value))}
              aria-label="Self-destruct timer"
              className="bg-transparent text-zinc-200 focus:outline-none cursor-pointer"
            >
              {BURN_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value} className="bg-[#18191e]">
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {messages.length > 0 && (
            <button
              type="button"
              onClick={onWipeMessages}
              className="inline-flex items-center gap-1 rounded-xl border border-rose-500/30 bg-rose-500/10 px-2.5 py-1.5 text-[11px] text-rose-300 hover:bg-rose-500/20 transition"
            >
              <Trash2 className="h-3 w-3" />
              <span>Wipe all</span>
            </button>
          )}
        </div>
      </div>

      {/* Messages list */}
      <div className="rounded-2xl border border-[#262830] bg-[#16171c] p-4 min-h-[220px] max-h-[340px] overflow-y-auto space-y-2.5">
        {messages.length === 0 ? (
          <div className="flex h-44 flex-col items-center justify-center text-center gap-1.5">
            <p className="text-xs text-zinc-400 font-mono">
              {isSecure
                ? "Encrypted channel ready. Send a secret note or token below."
                : "Connect to a peer room first to exchange encrypted notes."}
            </p>
            <p className="text-[11px] text-zinc-600">
              Notes are never persisted to disk, cookies, or localStorage.
            </p>
          </div>
        ) : (
          messages.map((msg) => {
            const isCopied = copiedId === msg.id;
            const remainingSec = msg.burnAfterSeconds
              ? Math.max(0, Math.ceil((msg.timestamp + msg.burnAfterSeconds * 1000 - now) / 1000))
              : null;

            return (
              <div
                key={msg.id}
                className="flex items-start justify-between gap-3 rounded-xl border border-[#262830] bg-[#1a1b20] p-3"
              >
                <div className="flex-1 min-w-0">
                  <p className="font-mono text-xs text-zinc-100 whitespace-pre-wrap break-all leading-relaxed">
                    {msg.text}
                  </p>
                  <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10px] font-mono text-zinc-500">
                    <span>
                      {msg.sender === "local" ? "You" : "Peer"} ·{" "}
                      {new Date(msg.timestamp).toLocaleTimeString([], {
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </span>
                    {remainingSec !== null && (
                      <span className="inline-flex items-center gap-1 rounded bg-amber-500/10 px-1.5 py-0.5 text-amber-300">
                        <Flame className="h-2.5 w-2.5" />
                        Burns in {remainingSec}s
                      </span>
                    )}
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => copyText(msg.id, msg.text)}
                  className="flex items-center gap-1 rounded-lg border border-[#2b2e39] bg-[#22242c] px-2.5 py-1 text-[11px] text-zinc-200 hover:border-emerald-500/40 transition shrink-0"
                >
                  {isCopied ? (
                    <>
                      <Check className="h-3 w-3 text-emerald-400" />
                      <span>Copied</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3 w-3" />
                      <span>Copy</span>
                    </>
                  )}
                </button>
              </div>
            );
          })
        )}
      </div>

      {/* Input */}
      <form onSubmit={handleSubmit} className="flex flex-col sm:flex-row gap-2.5">
        <textarea
          rows={2}
          value={inputText}
          onChange={(e) => setInputText(e.target.value)}
          placeholder={
            isSecure
              ? "Paste API key, password, or secret note (Enter to send)…"
              : "Connect to a room first to send encrypted notes…"
          }
          disabled={!isSecure || sending}
          className="flex-1 resize-none rounded-xl border border-[#262830] bg-[#18191e] px-3.5 py-2.5 text-xs text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none disabled:opacity-40"
          onKeyDown={(e) => {
            if (e.key === "Enter" && !e.shiftKey) {
              e.preventDefault();
              void handleSubmit(e);
            }
          }}
        />
        <button
          type="submit"
          disabled={!isSecure || !inputText.trim() || sending}
          className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#10b981] px-5 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-[#14c98d] disabled:opacity-40 transition sm:self-end h-10"
        >
          <Send className="h-3.5 w-3.5" />
          <span>Send</span>
        </button>
      </form>
    </div>
  );
}
