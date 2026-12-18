"use client";

import { MoreHorizontal } from "lucide-react";

import { CategoryIcon } from "@/app/components/CategoryIcon";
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
        className={`flex cursor-pointer items-center justify-between rounded-xl px-3.5 py-2.5 transition ${
          active
            ? "bg-[#22252e] ring-1 ring-emerald-500/60"
            : "bg-[#18191e] hover:bg-[#1e2027]"
        }`}
      >
        <div className="flex items-center gap-2.5 min-w-0">
          <CategoryIcon category={category} className="h-4 w-4" />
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
              className="p-1 text-zinc-500 hover:text-zinc-200 transition"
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
      className={`group relative cursor-pointer overflow-hidden rounded-xl transition ${
        active
          ? "bg-[#22252e] ring-1 ring-emerald-500/70"
          : "bg-[#18191e] hover:bg-[#1e2027]"
      }`}
    >
      {/* Colored folder-tab strip */}
      <div className="relative h-7 bg-[#141519] px-2.5 pt-2">
        <div className="relative flex h-5 items-end">
          <div className={`h-3.5 w-3/4 rounded-tl-md rounded-tr-sm ${meta.tabClass}`} />
          <div
            className={`h-2.5 w-1/4 rounded-tr-md ${meta.tabClass}`}
            style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 14% 100%)" }}
          />
        </div>
      </div>

      <div className="flex items-end justify-between gap-2 px-3.5 pb-3.5 pt-4">
        <div className="min-w-0 flex items-center gap-2">
          <CategoryIcon category={category} className="h-4 w-4" />
          <div className="min-w-0">
            <p className="truncate text-xs font-medium text-zinc-100">{title}</p>
            <p className="mt-0.5 text-[10px] font-mono text-zinc-500">{formatBytes(totalBytes)}</p>
          </div>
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
              className="p-0.5 text-zinc-500 hover:text-zinc-200 transition"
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
