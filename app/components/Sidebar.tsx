"use client";

import {
  LayoutGrid,
  Download,
  MessageSquareLock,
  ShieldCheck,
  UploadCloud,
  FolderPlus,
  Trash2,
  Lock,
} from "lucide-react";

import { ConnectionState } from "@/lib/peer";
import { CATEGORY_META, FileCategory } from "@/lib/privacy";
import { formatBytes } from "@/lib/transfer";

export type ViewMode = "send" | "receive" | "text";

export type CategoryBreakdown = Record<FileCategory, number>;

type SidebarProps = {
  mode: ViewMode;
  onChangeMode: (mode: ViewMode) => void;
  connectionState: ConnectionState;
  encrypted: boolean;
  roomCode: string | null;
  breakdown: CategoryBreakdown;
  totalBytes: number;
  notesCount: number;
  receivedCount: number;
  queuedCount: number;
  hasSessionData: boolean;
  onOpenSecurity: () => void;
  onPrimaryAction: () => void;
  onAddFolderAction: () => void;
  onPanicWipe: () => void;
};

export default function Sidebar({
  mode,
  onChangeMode,
  connectionState,
  encrypted,
  roomCode,
  breakdown,
  totalBytes,
  notesCount,
  receivedCount,
  queuedCount,
  hasSessionData,
  onOpenSecurity,
  onPrimaryAction,
  onAddFolderAction,
  onPanicWipe,
}: SidebarProps) {
  const categories: FileCategory[] = ["photos", "video", "docs", "other"];
  const hasPayload = totalBytes > 0;

  return (
    <aside className="flex w-full shrink-0 flex-col justify-between border-b border-[#262830] bg-[#18191d] p-4 lg:w-[260px] lg:border-b-0 lg:border-r lg:p-5">
      <div className="space-y-6">
        {/* Session Payload Breakdown Widget (inspired by reference top-left storage bar) */}
        <div className="space-y-2.5">
          <div className="flex items-baseline justify-between gap-2">
            <span className="text-sm font-medium text-zinc-100">Session payload</span>
            <span className="text-[11px] font-mono text-zinc-400">
              {hasPayload ? `${formatBytes(totalBytes)} · 0 B cloud` : "0 B on cloud"}
            </span>
          </div>

          {/* Multi-segment rounded progress bar */}
          <div className="flex h-3.5 w-full overflow-hidden rounded-md bg-[#262830] p-0.5 gap-0.5">
            {hasPayload ? (
              categories.map((cat) => {
                const bytes = breakdown[cat] || 0;
                if (bytes <= 0) return null;
                const pct = Math.max((bytes / totalBytes) * 100, 3);
                return (
                  <div
                    key={cat}
                    title={`${CATEGORY_META[cat].label}: ${formatBytes(bytes)}`}
                    className={`h-full rounded-[3px] transition-all duration-300 ${CATEGORY_META[cat].tabClass}`}
                    style={{ width: `${pct}%` }}
                  />
                );
              })
            ) : (
              <div className="h-full w-0" />
            )}
          </div>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-zinc-400">
            {categories.map((cat) => (
              <span key={cat} className="inline-flex items-center gap-1.5">
                <span className={`h-2 w-2 rounded-full ${CATEGORY_META[cat].dotClass}`} />
                <span>{CATEGORY_META[cat].label}</span>
              </span>
            ))}
          </div>
        </div>

        {/* Navigation Links */}
        <nav className="grid grid-cols-2 gap-1.5 sm:grid-cols-4 lg:grid-cols-1 lg:space-y-1">
          <button
            type="button"
            onClick={() => onChangeMode("send")}
            className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition ${
              mode === "send"
                ? "bg-[#24262e] text-white shadow-sm"
                : "text-zinc-400 hover:bg-[#202229] hover:text-zinc-200"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <LayoutGrid className="h-4 w-4 shrink-0" />
              <span>Overview & Send</span>
            </span>
            {queuedCount > 0 && (
              <span className="rounded-full bg-[#2e313b] px-1.5 py-0.5 text-[10px] font-mono text-zinc-200">
                {queuedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeMode("receive")}
            className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition ${
              mode === "receive"
                ? "bg-[#24262e] text-white shadow-sm"
                : "text-zinc-400 hover:bg-[#202229] hover:text-zinc-200"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <Download className="h-4 w-4 shrink-0" />
              <span>Receive</span>
            </span>
            {receivedCount > 0 && (
              <span className="rounded-full bg-emerald-500/20 px-1.5 py-0.5 text-[10px] font-mono text-emerald-300">
                {receivedCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => onChangeMode("text")}
            className={`flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium transition ${
              mode === "text"
                ? "bg-[#24262e] text-white shadow-sm"
                : "text-zinc-400 hover:bg-[#202229] hover:text-zinc-200"
            }`}
          >
            <span className="flex items-center gap-2.5">
              <MessageSquareLock className="h-4 w-4 shrink-0" />
              <span>Encrypted notes</span>
            </span>
            {notesCount > 0 && (
              <span className="rounded-full bg-[#2e313b] px-1.5 py-0.5 text-[10px] font-mono text-zinc-200">
                {notesCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenSecurity}
            className="flex items-center justify-between rounded-xl px-3 py-2.5 text-xs font-medium text-zinc-400 transition hover:bg-[#202229] hover:text-zinc-200"
          >
            <span className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" />
              <span>Privacy & audit</span>
            </span>
            {encrypted && (
              <span className="h-2 w-2 rounded-full bg-emerald-400" title="Channel encrypted" />
            )}
          </button>
        </nav>

        {/* Active Room / E2EE Pill */}
        {roomCode && (
          <div className="hidden lg:block rounded-xl border border-[#262830] bg-[#141519] p-3 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-400 flex items-center gap-1.5">
                <Lock className="h-3 w-3 text-emerald-400" />
                Active room
              </span>
              <span className="font-mono text-emerald-400 capitalize">{connectionState}</span>
            </div>
            <p className="font-mono text-sm font-bold tracking-widest text-zinc-100">
              {roomCode}
            </p>
          </div>
        )}
      </div>

      {/* Bottom Stacked Action Buttons (inspired by reference bottom-left Upload / Create folder) */}
      <div className="mt-5 grid grid-cols-2 gap-2 lg:mt-6 lg:flex lg:flex-col lg:gap-2">
        <button
          type="button"
          onClick={onPrimaryAction}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#10b981] px-3.5 py-2.5 text-xs font-semibold text-zinc-950 shadow-sm hover:bg-[#14c98d] transition"
        >
          <UploadCloud className="h-4 w-4" />
          <span>{queuedCount > 0 && !roomCode ? "Create Room & Send" : "Upload files"}</span>
        </button>

        <button
          type="button"
          onClick={onAddFolderAction}
          className="flex w-full items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-transparent px-3.5 py-2.5 text-xs font-medium text-zinc-200 hover:border-emerald-400 hover:bg-emerald-500/5 transition"
        >
          <FolderPlus className="h-4 w-4 text-emerald-400" />
          <span>Add folder</span>
        </button>

        {hasSessionData && (
          <button
            type="button"
            onClick={onPanicWipe}
            className="col-span-2 lg:col-span-1 flex w-full items-center justify-center gap-1.5 rounded-xl border border-rose-500/25 bg-rose-500/5 px-3 py-2 text-[11px] font-medium text-rose-300 hover:bg-rose-500/15 transition"
          >
            <Trash2 className="h-3.5 w-3.5" />
            <span>Panic wipe session</span>
          </button>
        )}
      </div>
    </aside>
  );
}
