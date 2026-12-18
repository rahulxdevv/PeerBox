"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, Trash2, X } from "lucide-react";

import { SecurityFingerprint } from "@/lib/crypto";
import { hasTurnConfigured } from "@/lib/peer";
import { StorageAuditSnapshot, auditBrowserStorage } from "@/lib/privacy";

type SecurityDrawerProps = {
  isOpen: boolean;
  onClose: () => void;
  fingerprint: SecurityFingerprint | null;
  encrypted: boolean;
  onPanicWipe?: () => void;
};

export default function SecurityDrawer({
  isOpen,
  onClose,
  fingerprint,
  encrypted,
  onPanicWipe,
}: SecurityDrawerProps) {
  const [audit, setAudit] = useState<StorageAuditSnapshot | null>(null);

  useEffect(() => {
    if (isOpen) {
      setAudit(auditBrowserStorage());
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const turnConfigured = hasTurnConfigured();

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />

      <div className="relative w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-2xl border border-[#262830] bg-[#18191d] p-5 shadow-2xl">
        <div className="flex items-center justify-between pb-3 border-b border-[#262830]">
          <div className="flex items-center gap-2.5">
            <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h3 className="text-sm font-semibold text-zinc-100">
                Privacy & Security Audit
              </h3>
              <p className="text-[11px] text-zinc-400">
                Live zero-trace verification & cryptographic inspection
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-md p-1 text-zinc-500 hover:bg-[#23252d] hover:text-zinc-200 transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Short authentication string */}
        <div className="my-4 rounded-xl border border-[#262830] bg-[#131418] p-3.5 space-y-2.5">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400 font-mono text-[11px]">Safety code (SAS)</span>
            <span className={`font-mono text-[11px] ${encrypted ? "text-emerald-400" : "text-zinc-500"}`}>
              {encrypted ? "Channel encrypted" : "Awaiting peer connection"}
            </span>
          </div>

          {fingerprint ? (
            <div className="space-y-3 pt-1">
              <div className="flex items-center justify-center gap-4 py-2.5 rounded-xl bg-[#1a1b20] border border-[#262830]">
                {fingerprint.emojis.map((emoji, idx) => (
                  <span key={idx} className="text-xl">
                    {emoji}
                  </span>
                ))}
              </div>
              <div className="flex items-center justify-between font-mono text-xs px-1">
                <div>
                  <span className="text-[10px] text-zinc-500 block">Verification code</span>
                  <span className="text-zinc-100 font-semibold">{fingerprint.code}</span>
                </div>
                <div className="text-right">
                  <span className="text-[10px] text-zinc-500 block">Session digest</span>
                  <span className="text-zinc-400 text-[11px]">{fingerprint.hex}</span>
                </div>
              </div>
              <p className="text-[11px] text-zinc-400 leading-normal">
                Compare these 4 emojis or 6-digit code with your peer to confirm no intermediary altered public keys during signaling.
              </p>
            </div>
          ) : (
            <p className="text-xs text-zinc-500 py-3 text-center font-mono">
              Connect to a room to calculate session safety fingerprint.
            </p>
          )}
        </div>

        {/* Live Zero-Trace Storage Audit */}
        {audit && (
          <div className="mb-4 rounded-xl border border-[#262830] bg-[#131418] p-3.5 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-mono text-[11px] text-zinc-300">
                Zero-Trace Browser Audit
              </span>
              <span className="rounded-full bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] text-emerald-400">
                {audit.localStorageKeys === 0 && audit.sessionStorageKeys === 0 && audit.cookiesCount === 0
                  ? "0 bytes persisted"
                  : "Storage detected"}
              </span>
            </div>

            <div className="grid grid-cols-3 gap-2 text-center font-mono">
              <div className="rounded-lg border border-[#262830] bg-[#1a1b20] p-2">
                <span className="block text-xs font-semibold text-emerald-400">
                  {audit.localStorageKeys}
                </span>
                <span className="text-[10px] text-zinc-500">localStorage</span>
              </div>
              <div className="rounded-lg border border-[#262830] bg-[#1a1b20] p-2">
                <span className="block text-xs font-semibold text-emerald-400">
                  {audit.sessionStorageKeys}
                </span>
                <span className="text-[10px] text-zinc-500">sessionStorage</span>
              </div>
              <div className="rounded-lg border border-[#262830] bg-[#1a1b20] p-2">
                <span className="block text-xs font-semibold text-emerald-400">
                  {audit.cookiesCount}
                </span>
                <span className="text-[10px] text-zinc-500">Cookies</span>
              </div>
            </div>

            <p className="text-[11px] text-zinc-400 leading-relaxed">
              {turnConfigured
                ? "Custom TURN relay configured for strict NAT traversal."
                : "Direct WebRTC ICE mode active: peers exchange IP candidates directly for P2P speed (use a VPN or custom TURN relay to mask IP addresses)."}
            </p>
          </div>
        )}

        {/* Technical specs table */}
        <div className="space-y-2 text-xs">
          <div className="rounded-xl border border-[#262830] bg-[#131418] p-3 space-y-1">
            <span className="font-mono text-[11px] text-zinc-200 block">
              Asymmetric Key Agreement & Derivation
            </span>
            <p className="text-[11px] text-zinc-400">
              Ephemeral ECDH (P-256) keys generated in RAM, combined via HKDF SHA-256 with deterministic key-pair salt and optional room PIN.
            </p>
          </div>

          <div className="rounded-xl border border-[#262830] bg-[#131418] p-3 space-y-1">
            <span className="font-mono text-[11px] text-zinc-200 block">
              Authenticated Encryption & Integrity
            </span>
            <p className="text-[11px] text-zinc-400">
              AES-256-GCM with fresh 96-bit random IV per frame, paired with SHA-256 file integrity checks before saving.
            </p>
          </div>

          <div className="rounded-xl border border-[#262830] bg-[#131418] p-3 space-y-1">
            <span className="font-mono text-[11px] text-zinc-200 block">
              Client-Side Privacy Sanitization
            </span>
            <p className="text-[11px] text-zinc-400">
              Optional raster image EXIF/GPS stripping, filename anonymization, SAS approval gate, and self-destructing notes.
            </p>
          </div>
        </div>

        <div className="mt-4 pt-3 border-t border-[#262830] flex items-center justify-between gap-2">
          {onPanicWipe ? (
            <button
              type="button"
              onClick={() => {
                onPanicWipe();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/35 bg-rose-500/10 px-3 py-1.5 text-xs font-medium text-rose-300 hover:bg-rose-500/20 transition"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Panic wipe session</span>
            </button>
          ) : (
            <span />
          )}

          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-[#2b2e39] bg-[#22242c] px-4 py-1.5 text-xs text-zinc-200 hover:bg-[#2a2d37] transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}
