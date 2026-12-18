"use client";

import { MoreHorizontal } from "lucide-react";
import { CATEGORY_META, FileCategory } from "@/lib/privacy";
import { formatBytes } from "@/lib/transfer";

type FolderCardProps = {
  title: string;
  fileCount: number;
  totalBytes: number;
  category: FileCategory;
  active?: boolean;
  viewMode: "grid" | "list";
  onSelect?: () => void;
  onClear?: () => void;
};

export default function FolderCard({
  title,
  fileCount,
  totalBytes,
  category,
  active = false,
  viewMode,
  onSelect,
  onClear,
}: FolderCardProps) {
  const meta = CATEGORY_META[category];

  if (viewMode === "list") {
    return (
      <div
        onClick={onSelect}
        className={`flex cursor-pointer items-center justify-between rounded-xl border px-3.5 py-2.5 transition ${
          active
            ? "border-emerald-500/60 bg-[#20232b]"
            : "border-[#262830] bg-[#1a1b20] hover:border-[#343744]"
        }`}
      >
        <div className="flex items-center gap-3 min-w-0">
          <span className={`h-3 w-3 rounded-sm shrink-0 ${meta.tabClass}`} />
          <span className="truncate text-xs font-medium text-zinc-100">{title}</span>
        </div>

        <div className="flex items-center gap-3 shrink-0 text-[11px] text-zinc-400 font-mono">
          <span>
            {fileCount} {fileCount === 1 ? "file" : "files"} · {formatBytes(totalBytes)}
          </span>
          {onClear && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              title="Clear group"
              className="rounded p-1 text-zinc-500 hover:bg-[#272933] hover:text-zinc-200 transition"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      onClick={onSelect}
      className={`group relative cursor-pointer overflow-hidden rounded-xl border transition ${
        active
          ? "border-emerald-500/70 bg-[#20232b] shadow-[0_0_0_1px_rgba(16,185,129,0.2)]"
          : "border-[#262830] bg-[#1a1b20] hover:border-[#343744]"
      }`}
    >
      {/* Signature folder-tab colored header strip inspired by reference */}
      <div className="relative h-7 bg-[#15161a] px-2.5 pt-2">
        <div className="relative flex h-5 items-end">
          <div className={`h-3.5 w-3/4 rounded-tl-md rounded-tr-sm ${meta.tabClass}`} />
          <div
            className={`h-2.5 w-1/4 rounded-tr-md ${meta.tabClass}`}
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 14% 100%)" }}
          />
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 px-3.5 pb-3.5 pt-4">
        <div className="min-w-0">
          <p className="truncate text-xs font-medium text-zinc-100">{title}</p>
          <p className="mt-0.5 text-[10px] font-mono text-zinc-500">{formatBytes(totalBytes)}</p>
        </div>

        <div className="flex flex-col items-end gap-1 shrink-0">
          {onClear && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onClear();
              }}
              title="Remove files in this group"
              className="rounded p-0.5 text-zinc-500 hover:bg-[#272933] hover:text-zinc-200 transition"
            >
              <MoreHorizontal className="h-3.5 w-3.5" />
            </button>
          )}
          <span className="text-[11px] font-mono text-zinc-400">
            {fileCount} {fileCount === 1 ? "file" : "files"}
          </span>
        </div>
      </div>
    </div>
  );
}
