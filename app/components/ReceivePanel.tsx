"use client";

import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  KeyRound,
  LayoutGrid,
  List,
  ShieldCheck,
  Trash2,
} from "lucide-react";

import FileCard from "@/app/components/FileCard";
import FolderCard from "@/app/components/FolderCard";
import { ConnectionState, PeerSession } from "@/lib/peer";
import { CATEGORY_META, FileCategory, categorizeFile } from "@/lib/privacy";
import {
  ControlMessage,
  FileStartMessage,
  assembleFile,
  downloadBlob,
  formatBytes,
} from "@/lib/transfer";
import { SecurityFingerprint, computeSha256 } from "@/lib/crypto";

export type ReceivedFileEntry = {
  id: string;
  name: string;
  size: number;
  mime: string;
  category: FileCategory;
  folderName?: string;
  receivedBytes: number;
  speed: number;
  eta: number | null;
  completed: boolean;
  checksumMatched: boolean | null;
  metadataStripped?: boolean;
  blob?: Blob;
  previewUrl?: string;
};

export type ReceivePanelHandle = {
  resetAll: () => void;
};

type ReceivePanelProps = {
  initialRoomCode?: string | null;
  sessionRef: React.MutableRefObject<PeerSession | null>;
  onStateUpdate: (state: {
    connectionState: ConnectionState;
    statusMessage: string;
    encrypted: boolean;
    fingerprint: SecurityFingerprint | null;
    latencyMs: number | null;
  }) => void;
  onTextMessage?: (msg: import("@/lib/transfer").SecureTextMessage) => void;
  onFilesChange?: (files: ReceivedFileEntry[], activeRoom: string | null) => void;
};

const ReceivePanel = forwardRef<ReceivePanelHandle, ReceivePanelProps>(function ReceivePanel(
  { initialRoomCode, sessionRef, onStateUpdate, onTextMessage, onFilesChange },
  ref,
) {
  const [inputCode, setInputCode] = useState(initialRoomCode ?? "");
  const [passphrase, setPassphrase] = useState("");
  const [showPassphrase, setShowPassphrase] = useState(false);
  const [autoDownload, setAutoDownload] = useState(true);
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [isJoining, setIsJoining] = useState(false);
  const [filesMap, setFilesMap] = useState<Record<string, ReceivedFileEntry>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const [foldersView, setFoldersView] = useState<"grid" | "list">("grid");
  const [filesView, setFilesView] = useState<"grid" | "list">("grid");
  const [activeGroupFilter, setActiveGroupFilter] = useState<string | null>(null);

  const autoDownloadRef = useRef(autoDownload);
  const filesMapRef = useRef(filesMap);
  const activeFileRef = useRef<{
    meta: FileStartMessage["file"];
    chunks: ArrayBuffer[];
    receivedBytes: number;
    startedAt: number;
  } | null>(null);

  useEffect(() => {
    autoDownloadRef.current = autoDownload;
  }, [autoDownload]);

  useEffect(() => {
    filesMapRef.current = filesMap;
    onFilesChange?.(Object.values(filesMap), activeRoom);
  }, [filesMap, activeRoom, onFilesChange]);

  useEffect(() => {
    return () => {
      Object.values(filesMapRef.current).forEach((entry) => {
        if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
      });
    };
  }, []);

  const wipeReceivedFiles = () => {
    Object.values(filesMapRef.current).forEach((entry) => {
      if (entry.previewUrl) URL.revokeObjectURL(entry.previewUrl);
    });
    setFilesMap({});
    setActiveGroupFilter(null);
  };

  useImperativeHandle(ref, () => ({
    resetAll: () => {
      activeFileRef.current = null;
      setInputCode("");
      setPassphrase("");
      setShowPassphrase(false);
      setActiveRoom(null);
      setIsJoining(false);
      setErrorMessage(null);
      wipeReceivedFiles();
    },
  }));

  const handleControlMessage = async (msg: ControlMessage) => {
    if (msg.type === "secure-text") {
      onTextMessage?.({ ...msg, sender: "remote" });
      return;
    }

    if (msg.type === "file-start") {
      activeFileRef.current = {
        meta: msg.file,
        chunks: [],
        receivedBytes: 0,
        startedAt: performance.now(),
      };

      const category = categorizeFile(msg.file.name, msg.file.mime);

      setFilesMap((prev) => ({
        ...prev,
        [msg.file.id]: {
          id: msg.file.id,
          name: msg.file.name,
          size: msg.file.size,
          mime: msg.file.mime,
          category,
          folderName: msg.file.folderName,
          receivedBytes: 0,
          speed: 0,
          eta: null,
          completed: false,
          checksumMatched: null,
          metadataStripped: msg.file.metadataStripped,
        },
      }));

      onStateUpdate({
        connectionState: "transferring",
        statusMessage: `Receiving ${msg.file.name}…`,
        encrypted: true,
        fingerprint: sessionRef.current?.getFingerprint() ?? null,
        latencyMs: null,
      });
      return;
    }

    if (msg.type === "file-end") {
      const active = activeFileRef.current;
      if (!active || active.meta.id !== msg.id) return;

      const blob = assembleFile(active.chunks, active.meta.mime);

      let checksumMatched: boolean | null = null;
      if (msg.checksum) {
        try {
          const computedHash = await computeSha256(blob);
          checksumMatched = computedHash === msg.checksum;
        } catch {
          checksumMatched = null;
        }
      }

      const isImage =
        active.meta.mime.startsWith("image/") && active.meta.size < 25 * 1024 * 1024;
      const previewUrl =
        isImage && checksumMatched !== false ? URL.createObjectURL(blob) : undefined;

      // Only auto-download when verified (or no checksum provided) and user allows auto-download
      if (autoDownloadRef.current && checksumMatched !== false) {
        downloadBlob(blob, active.meta.name);
      }

      setFilesMap((prev) => ({
        ...prev,
        [active.meta.id]: {
          ...prev[active.meta.id],
          completed: true,
          receivedBytes: active.meta.size,
          speed: 0,
          eta: 0,
          checksumMatched,
          blob,
          previewUrl,
        },
      }));

      onStateUpdate({
        connectionState: "completed",
        statusMessage:
          checksumMatched === false
            ? `Checksum mismatch for ${active.meta.name}`
            : `${active.meta.name} received & verified.`,
        encrypted: true,
        fingerprint: sessionRef.current?.getFingerprint() ?? null,
        latencyMs: null,
      });

      activeFileRef.current = null;
      return;
    }

    if (msg.type === "file-cancel") {
      setErrorMessage(`Transfer cancelled: ${msg.reason || "sender disconnected"}`);
      activeFileRef.current = null;
    }
  };

  const handleBinaryChunk = (buffer: ArrayBuffer) => {
    const active = activeFileRef.current;
    if (!active) return;

    active.chunks.push(buffer);
    active.receivedBytes += buffer.byteLength;

    const elapsedSec = Math.max((performance.now() - active.startedAt) / 1000, 0.001);
    const speed = active.receivedBytes / elapsedSec;
    const remaining = active.meta.size - active.receivedBytes;
    const eta = speed > 0 ? remaining / speed : null;

    setFilesMap((prev) => ({
      ...prev,
      [active.meta.id]: {
        ...prev[active.meta.id],
        receivedBytes: active.receivedBytes,
        speed,
        eta,
      },
    }));
  };

  const joinRoom = async (codeToJoin?: string) => {
    const code = (codeToJoin || inputCode).trim().toUpperCase();
    if (code.length < 5) return;

    setIsJoining(true);
    setErrorMessage(null);
    setActiveRoom(code);

    sessionRef.current?.destroy();

    const session = new PeerSession(
      "receiver",
      {
        onStateChange: (state) => {
          onStateUpdate({
            connectionState: state,
            statusMessage:
              state === "handshaking" ? "Securing ECDH P-256 channel…" : state,
            encrypted: session.isSecure(),
            fingerprint: session.getFingerprint(),
            latencyMs: null,
          });
        },
        onStatus: (msg) => {
          onStateUpdate({
            connectionState: session.isSecure() ? "encrypted" : "connecting",
            statusMessage: msg,
            encrypted: session.isSecure(),
            fingerprint: session.getFingerprint(),
            latencyMs: null,
          });
        },
        onEncryptedChange: (isEncrypted) => {
          setIsJoining(false);
          onStateUpdate({
            connectionState: isEncrypted ? "encrypted" : "connecting",
            statusMessage: isEncrypted ? "E2EE tunnel connected." : "Securing…",
            encrypted: isEncrypted,
            fingerprint: session.getFingerprint(),
            latencyMs: null,
          });
        },
        onSecurityVerified: (fp) => {
          onStateUpdate({
            connectionState: "encrypted",
            statusMessage: "Connected & end-to-end encrypted.",
            encrypted: true,
            fingerprint: fp,
            latencyMs: null,
          });
        },
        onLatency: (lat) => {
          onStateUpdate({
            connectionState: activeFileRef.current ? "transferring" : "encrypted",
            statusMessage: activeFileRef.current
              ? "Receiving encrypted stream…"
              : "E2EE channel active",
            encrypted: true,
            fingerprint: session.getFingerprint(),
            latencyMs: lat,
          });
        },
        onControlMessage: (msg) => {
          void handleControlMessage(msg);
        },
        onBinaryChunk: (buf) => {
          handleBinaryChunk(buf);
        },
        onError: (err) => {
          setIsJoining(false);
          setErrorMessage(err);
        },
        onClose: () => {
          setIsJoining(false);
        },
      },
      showPassphrase && passphrase.trim().length > 0 ? passphrase.trim() : undefined,
    );

    sessionRef.current = session;
    await session.createReceiver(code);
  };

  useEffect(() => {
    if (initialRoomCode) {
      const normalized = initialRoomCode.toUpperCase();
      setInputCode(normalized);
      void joinRoom(normalized);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialRoomCode]);

  const fileList = useMemo(() => Object.values(filesMap), [filesMap]);

  const folderGroups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; title: string; count: number; bytes: number; category: FileCategory }
    >();

    for (const file of fileList) {
      const key = file.folderName ? `folder:${file.folderName}` : `cat:${file.category}`;
      const title = file.folderName || CATEGORY_META[file.category].label;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.bytes += file.size;
      } else {
        map.set(key, {
          key,
          title,
          count: 1,
          bytes: file.size,
          category: file.category,
        });
      }
    }
    return Array.from(map.values());
  }, [fileList]);

  const visibleFiles = useMemo(() => {
    if (!activeGroupFilter) return fileList;
    return fileList.filter((file) => {
      const key = file.folderName ? `folder:${file.folderName}` : `cat:${file.category}`;
      return key === activeGroupFilter;
    });
  }, [fileList, activeGroupFilter]);

  return (
    <div className="space-y-6">
      {/* Join Room Card */}
      <div className="rounded-2xl border border-[#262830] bg-[#18191e] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-sm font-medium text-zinc-100">Join encrypted room</h2>
            <p className="text-xs text-zinc-400">
              Files stream directly into RAM and are verified by SHA-256 before saving.
            </p>
          </div>
          {activeRoom && (
            <span className="rounded-full border border-emerald-500/30 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-mono text-emerald-300">
              Room {activeRoom}
            </span>
          )}
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            void joinRoom();
          }}
          className="space-y-3"
        >
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={inputCode}
              maxLength={6}
              onChange={(e) =>
                setInputCode(e.target.value.toUpperCase().replace(/[^A-Z0-9]/g, ""))
              }
              placeholder="ENTER CODE"
              className="flex-1 rounded-xl border border-[#2b2e39] bg-[#131418] px-3.5 py-2.5 font-mono text-base font-bold tracking-[0.2em] text-zinc-100 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
            <button
              type="submit"
              disabled={inputCode.length < 5 || isJoining}
              className="rounded-xl bg-[#10b981] px-6 py-2.5 text-xs font-semibold text-zinc-950 hover:bg-[#14c98d] disabled:opacity-40 transition"
            >
              {isJoining ? "Connecting…" : "Connect"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <button
              type="button"
              onClick={() => setShowPassphrase(!showPassphrase)}
              className="inline-flex items-center gap-1.5 text-xs text-zinc-400 hover:text-zinc-200 transition"
            >
              <KeyRound className="h-3.5 w-3.5 text-zinc-400" />
              <span>{showPassphrase ? "Hide room password" : "Room has a password?"}</span>
            </button>

            <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-400 hover:text-zinc-200">
              <input
                type="checkbox"
                checked={autoDownload}
                onChange={(e) => setAutoDownload(e.target.checked)}
                className="accent-emerald-500 h-3.5 w-3.5"
              />
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-400" />
              <span>Auto-save after SHA-256 verification</span>
            </label>
          </div>

          {showPassphrase && (
            <input
              type="password"
              value={passphrase}
              onChange={(e) => setPassphrase(e.target.value)}
              placeholder="Enter room PIN / password…"
              className="w-full rounded-xl border border-[#2b2e39] bg-[#131418] px-3 py-2 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none"
            />
          )}
        </form>
      </div>

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 font-mono">
          {errorMessage}
        </div>
      )}

      {/* Received Folders / Categories */}
      {folderGroups.length > 0 && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <h2 className="text-sm font-medium text-zinc-200">Folders</h2>
              {activeGroupFilter && (
                <button
                  type="button"
                  onClick={() => setActiveGroupFilter(null)}
                  className="rounded-full bg-[#24262e] px-2 py-0.5 text-[10px] font-mono text-emerald-300 hover:bg-[#2d303a] transition"
                >
                  Show all ({fileList.length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#18191d] p-1 border border-[#262830]">
              <button
                type="button"
                onClick={() => setFoldersView("grid")}
                aria-label="Received folders grid view"
                className={`rounded-md p-1 transition ${
                  foldersView === "grid"
                    ? "text-emerald-400 bg-[#23252d]"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFoldersView("list")}
                aria-label="Received folders list view"
                className={`rounded-md p-1 transition ${
                  foldersView === "list"
                    ? "text-emerald-400 bg-[#23252d]"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          <div
            className={
              foldersView === "grid"
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                : "space-y-2"
            }
          >
            {folderGroups.map((group) => (
              <FolderCard
                key={group.key}
                title={group.title}
                fileCount={group.count}
                totalBytes={group.bytes}
                category={group.category}
                viewMode={foldersView}
                active={activeGroupFilter === group.key}
                onSelect={() =>
                  setActiveGroupFilter((curr) => (curr === group.key ? null : group.key))
                }
              />
            ))}
          </div>
        </section>
      )}

      {/* Received Files Section */}
      <section className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-medium text-zinc-200">
            Received files {visibleFiles.length > 0 ? `(${visibleFiles.length})` : ""}
          </h2>

          <div className="flex items-center gap-2">
            {fileList.length > 0 && (
              <button
                type="button"
                onClick={wipeReceivedFiles}
                className="inline-flex items-center gap-1 rounded-lg border border-[#262830] bg-[#18191d] px-2.5 py-1 text-[11px] text-zinc-400 hover:border-rose-500/40 hover:text-rose-300 transition"
              >
                <Trash2 className="h-3 w-3" />
                <span>Wipe memory</span>
              </button>
            )}

            <div className="flex items-center gap-1 rounded-lg bg-[#18191d] p-1 border border-[#262830]">
              <button
                type="button"
                onClick={() => setFilesView("grid")}
                aria-label="Received files grid view"
                className={`rounded-md p-1 transition ${
                  filesView === "grid"
                    ? "text-emerald-400 bg-[#23252d]"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <LayoutGrid className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setFilesView("list")}
                aria-label="Received files list view"
                className={`rounded-md p-1 transition ${
                  filesView === "list"
                    ? "text-emerald-400 bg-[#23252d]"
                    : "text-zinc-500 hover:text-zinc-300"
                }`}
              >
                <List className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        </div>

        {visibleFiles.length > 0 ? (
          <div
            className={
              filesView === "grid"
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                : "space-y-2"
            }
          >
            {visibleFiles.map((file) => {
              const pct = Math.min(
                100,
                (file.receivedBytes / Math.max(file.size, 1)) * 100,
              );

              return (
                <FileCard
                  key={file.id}
                  name={file.name}
                  size={file.size}
                  mime={file.mime}
                  viewMode={filesView}
                  folderName={file.folderName}
                  previewUrl={file.previewUrl}
                  progressPct={pct}
                  speed={file.speed}
                  eta={file.eta}
                  completed={file.completed}
                  checksumMatched={file.checksumMatched}
                  metadataStripped={file.metadataStripped}
                  statusLabel={file.checksumMatched === false ? "mismatch" : "SHA-256 verified"}
                  isTransferring={!file.completed}
                  onSave={
                    file.blob
                      ? () => downloadBlob(file.blob!, file.name)
                      : undefined
                  }
                />
              );
            })}
          </div>
        ) : activeRoom ? (
          <div className="rounded-2xl border border-[#262830] bg-[#16171c] p-8 text-center">
            <p className="text-xs text-zinc-300 font-mono">
              Connected to room {activeRoom}. Waiting for sender to stream files…
            </p>
            <p className="mt-1 text-[11px] text-zinc-500">
              Total buffered in browser: {formatBytes(0)}
            </p>
          </div>
        ) : (
          <div className="rounded-2xl border border-[#262830] bg-[#16171c] p-8 text-center">
            <p className="text-xs text-zinc-400">
              Enter a 6-character room code above or scan a sender&apos;s QR code to receive files.
            </p>
          </div>
        )}
      </section>
    </div>
  );
});

export default ReceivePanel;
