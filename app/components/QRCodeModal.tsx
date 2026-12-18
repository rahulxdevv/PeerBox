"use client";

import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { Copy, Check, X } from "lucide-react";

type QRCodeModalProps = {
  isOpen: boolean;
  onClose: () => void;
  roomCode: string;
  shareUrl: string;
};

export default function QRCodeModal({
  isOpen,
  onClose,
  roomCode,
  shareUrl,
}: QRCodeModalProps) {
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  if (!isOpen) return null;

  const copyCode = async () => {
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  };

  const copyUrl = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {}
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-xs rounded-2xl border border-[#262830] bg-[#18191d] p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#262830]">
          <span className="text-xs font-semibold text-zinc-100">
            Room QR & Direct Link
          </span>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-500 hover:bg-[#23252d] hover:text-zinc-200 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="my-4 flex flex-col items-center">
          <div className="rounded-xl border border-[#262830] bg-white p-3">
            <QRCodeSVG
              value={shareUrl}
              size={160}
              bgColor="#ffffff"
              fgColor="#111215"
              level="M"
            />
          </div>
          <span className="mt-2.5 text-[11px] text-zinc-400 font-mono">
            Scan to join encrypted room
          </span>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between rounded-xl border border-[#262830] bg-[#131418] p-2.5 text-xs">
            <span className="font-mono font-bold tracking-[0.18em] text-zinc-100 text-sm">
              {roomCode}
            </span>
            <button
              type="button"
              onClick={copyCode}
              className="flex items-center gap-1 rounded-lg bg-[#23252d] px-2.5 py-1 text-[11px] text-zinc-200 hover:bg-[#2b2e38] transition"
            >
              {copiedCode ? <Check className="h-3 w-3 text-emerald-400" /> : <Copy className="h-3 w-3" />}
              <span>{copiedCode ? "Copied" : "Copy"}</span>
            </button>
          </div>

          <button
            type="button"
            onClick={copyUrl}
            className="w-full rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-2 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition"
          >
            {copiedUrl ? "Direct link copied" : "Copy direct URL"}
          </button>
        </div>
      </div>
    </div>
  );
}
