"use client";

import { CheckCircle2, Download, AlertTriangle, ShieldCheck, EyeOff, X } from "lucide-react";

import ProgressBar from "@/app/components/ProgressBar";
import { getFileBadgeInfo } from "@/lib/privacy";
import { formatBytes, formatEta, formatSpeed } from "@/lib/transfer";

export type FileCardProps = {
  name: string;
  size: number;
  mime: string;
  viewMode: "grid" | "list";
  folderName?: string;
  progressPct?: number;
  speed?: number;
  eta?: number | null;
  completed?: boolean;
  checksumMatched?: boolean | null;
  metadataStripped?: boolean;
  anonymizedName?: string;
  previewUrl?: string;
  onRemove?: () => void;
  onSave?: () => void;
  statusLabel?: string;
  isTransferring?: boolean;
};

function WireframePreview({
  variant,
  previewUrl,
  name,
}: {
  variant: "doc" | "sheet" | "slide" | "media" | "code";
  previewUrl?: string;
  name: string;
}) {
  if (previewUrl) {
    return (
      <div className="mt-3 h-16 w-full overflow-hidden rounded-lg border border-white/[0.04] bg-[#131418]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={previewUrl}
          alt={name}
          className="h-full w-full object-cover opacity-85"
        />
      </div>
    );
  }

  if (variant === "sheet") {
    return (
      <div className="mt-3 grid grid-cols-3 gap-1.5 opacity-60">
        {Array.from({ length: 9 }).map((_, idx) => (
          <div key={idx} className="h-2.5 rounded-sm bg-[#252730]" />
        ))}
      </div>
    );
  }

  if (variant === "slide") {
    return (
      <div className="mt-3 flex items-center justify-between gap-3 opacity-65">
        <div className="flex-1 space-y-2">
          <div className="h-2 w-4/5 rounded-sm bg-[#252730]" />
          <div className="h-2 w-3/5 rounded-sm bg-[#252730]" />
          <div className="h-2 w-2/3 rounded-sm bg-[#252730]" />
        </div>
        <div className="relative h-10 w-10 shrink-0 rounded-full bg-[#252730] overflow-hidden">
          <div className="absolute right-0 top-0 h-5 w-5 bg-[#1a1b20]" />
        </div>
      </div>
    );
  }

  if (variant === "media") {
    return (
      <div className="mt-3 flex h-12 items-end gap-1 rounded-lg bg-[#14151a] px-3 py-2 opacity-75">
        {[38, 65, 48, 88, 56, 74, 40, 82, 52, 68, 44, 60].map((h, idx) => (
          <div
            key={idx}
            className="flex-1 rounded-full bg-[#2b2e3a]"
            style={{ height: `${h}%` }}
          />
        ))}
      </div>
    );
  }

  return (
    <div className="mt-3 space-y-2 opacity-60">
      <div className="h-2 w-11/12 rounded-sm bg-[#252730]" />
      <div className="h-2 w-4/5 rounded-sm bg-[#252730]" />
      <div className="h-2 w-3/5 rounded-sm bg-[#252730]" />
    </div>
  );
}

export default function FileCard({
  name,
  size,
  mime,
  viewMode,
  folderName,
  progressPct,
  speed = 0,
  eta = null,
  completed = false,
  checksumMatched = null,
  metadataStripped = false,
  anonymizedName,
  previewUrl,
  onRemove,
  onSave,
  statusLabel,
  isTransferring = false,
}: FileCardProps) {
  const badge = getFileBadgeInfo(name, mime);
  const showProgress = typeof progressPct === "number" && (isTransferring || progressPct > 0) && !completed;

  const integrityBadge = completed ? (
    checksumMatched === false ? (
      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-rose-400">
        <AlertTriangle className="h-3 w-3" /> mismatch
      </span>
    ) : (
      <span className="inline-flex items-center gap-1 text-[11px] font-mono text-emerald-400">
        <CheckCircle2 className="h-3 w-3" /> {statusLabel || "verified"}
      </span>
    )
  ) : null;

  if (viewMode === "list") {
    return (
      <div className="rounded-xl border border-[#262830] bg-[#1a1b20] px-3.5 py-2.5 transition hover:border-[#343744]">
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full text-[10px] font-bold tracking-tight ${badge.bgClass} ${badge.textClass}`}
            >
              {badge.code}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span className="truncate text-xs font-medium text-zinc-100">{name}</span>
                {folderName && (
                  <span className="hidden sm:inline-block rounded bg-[#23252d] px-1.5 py-0.5 text-[10px] text-zinc-400 font-mono">
                    {folderName}
                  </span>
                )}
              </div>
              <div className="flex flex-wrap items-center gap-2 text-[11px] text-zinc-500 font-mono">
                <span>{formatBytes(size)}</span>
                {metadataStripped && (
                  <span className="inline-flex items-center gap-1 text-emerald-400/90">
                    <ShieldCheck className="h-3 w-3" /> EXIF stripped
                  </span>
                )}
                {anonymizedName && (
                  <span className="inline-flex items-center gap-1 text-violet-300/90">
                    <EyeOff className="h-3 w-3" /> {anonymizedName}
                  </span>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            {integrityBadge}
            {typeof progressPct === "number" && !completed && isTransferring && (
              <span className="font-mono text-[11px] text-zinc-300">
                {progressPct.toFixed(0)}%
              </span>
            )}
            {onSave && completed && (
              <button
                type="button"
                onClick={onSave}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition"
              >
                <Download className="h-3 w-3" /> Save
              </button>
            )}
            {onRemove && !isTransferring && (
              <button
                type="button"
                onClick={onRemove}
                aria-label={`Remove ${name}`}
                className="rounded-md p-1 text-zinc-500 hover:bg-[#252730] hover:text-zinc-200 transition"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>
        </div>

        {showProgress && (
          <ProgressBar
            value={progressPct ?? 0}
            speed={speed > 0 ? formatSpeed(speed) : undefined}
            eta={eta !== null ? formatEta(eta) : undefined}
          />
        )}
      </div>
    );
  }

  return (
    <div className="group flex flex-col justify-between rounded-xl border border-[#262830] bg-[#1a1b20] p-3.5 transition hover:border-[#343744]">
      <div>
        <div className="flex items-start justify-between gap-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div
              className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-[11px] font-bold tracking-tight ${badge.bgClass} ${badge.textClass}`}
            >
              {badge.code}
            </div>
            <div className="min-w-0">
              <p className="truncate text-xs font-medium text-zinc-100" title={name}>
                {name}
              </p>
              <p className="text-[11px] text-zinc-500 font-mono">
                {badge.extension || "file"} · {formatBytes(size)}
              </p>
            </div>
          </div>

          {onRemove && !isTransferring && (
            <button
              type="button"
              onClick={onRemove}
              aria-label={`Remove ${name}`}
              className="rounded-md p-1 text-zinc-500 opacity-80 hover:bg-[#252730] hover:text-zinc-200 hover:opacity-100 transition shrink-0"
            >
              <X className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        <WireframePreview variant={badge.preview} previewUrl={previewUrl} name={name} />
      </div>

      <div className="mt-3 space-y-1.5">
        {(metadataStripped || anonymizedName || folderName) && (
          <div className="flex flex-wrap items-center gap-1.5">
            {folderName && (
              <span className="rounded bg-[#23252d] px-1.5 py-0.5 text-[10px] text-zinc-400 font-mono truncate max-w-[120px]">
                {folderName}
              </span>
            )}
            {metadataStripped && (
              <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 text-[10px] font-mono text-emerald-400">
                <ShieldCheck className="h-2.5 w-2.5" /> EXIF clean
              </span>
            )}
            {anonymizedName && (
              <span
                className="inline-flex items-center gap-1 rounded bg-violet-500/10 px-1.5 py-0.5 text-[10px] font-mono text-violet-300 truncate max-w-[140px]"
                title={`Sent as ${anonymizedName}`}
              >
                <EyeOff className="h-2.5 w-2.5" /> {anonymizedName}
              </span>
            )}
          </div>
        )}

        {showProgress && (
          <ProgressBar
            value={progressPct ?? 0}
            speed={speed > 0 ? formatSpeed(speed) : undefined}
            eta={eta !== null ? formatEta(eta) : undefined}
          />
        )}

        {completed && (
          <div className="flex items-center justify-between pt-1">
            {integrityBadge}
            {onSave && (
              <button
                type="button"
                onClick={onSave}
                className="inline-flex items-center gap-1 rounded-lg border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[11px] font-medium text-emerald-300 hover:bg-emerald-500/20 transition"
              >
                <Download className="h-3 w-3" /> Save
              </button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
