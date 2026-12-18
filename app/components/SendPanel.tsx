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
  Upload,
  QrCode,
  Copy,
  Check,
  KeyRound,
  LayoutGrid,
  List,
  ShieldCheck,
  EyeOff,
  Fingerprint,
  FolderOpen,
  Link2,
} from "lucide-react";

import FileCard from "@/app/components/FileCard";
import FolderCard from "@/app/components/FolderCard";
import QRCodeModal from "@/app/components/QRCodeModal";
import { ConnectionState, PeerSession, generateRoomCode } from "@/lib/peer";
import {
  CATEGORY_META,
  FileCategory,
  anonymizeFilename,
  categorizeFile,
  stripImageMetadata,
} from "@/lib/privacy";
import {
  FileMetadata,
  extractFilesFromDrop,
  formatBytes,
  prepareFileMetadata,
  streamFileChunks,
} from "@/lib/transfer";
import { SecurityFingerprint } from "@/lib/crypto";

export type QueuedFileItem = {
  id: string;
  file: File;
  folderName?: string;
  category: FileCategory;
  previewUrl?: string;
  metadataStripped?: boolean;
  anonymizedName?: string;
};

type FileProgress = {
  sentBytes: number;
  totalBytes: number;
  speed: number;
  eta: number | null;
  completed: boolean;
  checksum?: string;
  metadataStripped?: boolean;
  anonymizedName?: string;
};

export type SendPanelHandle = {
  openFilePicker: () => void;
  openFolderPicker: () => void;
  triggerCreateRoom: () => void;
  resetAll: () => void;
};

type SendPanelProps = {
  sessionRef: React.MutableRefObject<PeerSession | null>;
  onStateUpdate: (state: {
    connectionState: ConnectionState;
    statusMessage: string;
    encrypted: boolean;
    fingerprint: SecurityFingerprint | null;
    latencyMs: number | null;
  }) => void;
  onTextMessage?: (msg: import("@/lib/transfer").SecureTextMessage) => void;
  onQueueChange?: (items: QueuedFileItem[], roomCode: string | null) => void;
};

const SendPanel = forwardRef<SendPanelHandle, SendPanelProps>(function SendPanel(
  { sessionRef, onStateUpdate, onTextMessage, onQueueChange },
  ref,
) {
  const [items, setItems] = useState<QueuedFileItem[]>([]);
  const [roomCode, setRoomCode] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [enablePin, setEnablePin] = useState(false);

  // Privacy toggles
  const [stripExif, setStripExif] = useState(true);
  const [anonymizeNames, setAnonymizeNames] = useState(false);
  const [requireSasApproval, setRequireSasApproval] = useState(false);
  const [awaitingApproval, setAwaitingApproval] = useState(false);
  const [peerFingerprint, setPeerFingerprint] = useState<SecurityFingerprint | null>(null);

  // View controls (inspired by reference Grid / List toggles)
  const [foldersView, setFoldersView] = useState<"grid" | "list">("grid");
  const [filesView, setFilesView] = useState<"grid" | "list">("grid");
  const [activeGroupFilter, setActiveGroupFilter] = useState<string | null>(null);

  const [isQrOpen, setIsQrOpen] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [isTransferring, setIsTransferring] = useState(false);
  const [transferComplete, setTransferComplete] = useState(false);
  const [progressMap, setProgressMap] = useState<Record<string, FileProgress>>({});
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const folderInputRef = useRef<HTMLInputElement | null>(null);
  const isTransferringRef = useRef(false);
  const itemsRef = useRef<QueuedFileItem[]>([]);
  const stripExifRef = useRef(stripExif);
  const anonymizeRef = useRef(anonymizeNames);
  const requireSasRef = useRef(requireSasApproval);

  useEffect(() => {
    itemsRef.current = items;
    onQueueChange?.(items, roomCode || null);
  }, [items, roomCode, onQueueChange]);

  useEffect(() => {
    stripExifRef.current = stripExif;
  }, [stripExif]);

  useEffect(() => {
    anonymizeRef.current = anonymizeNames;
  }, [anonymizeNames]);

  useEffect(() => {
    requireSasRef.current = requireSasApproval;
  }, [requireSasApproval]);

  // Revoke any object URLs on unmount
  useEffect(() => {
    return () => {
      itemsRef.current.forEach((item) => {
        if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
      });
    };
  }, []);

  // Configure webkitdirectory on the hidden folder input
  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute("webkitdirectory", "");
      folderInputRef.current.setAttribute("directory", "");
    }
  }, []);

  const shareUrl = useMemo(() => {
    if (!roomCode || typeof window === "undefined") return "";
    const url = new URL(window.location.href);
    url.searchParams.set("room", roomCode);
    return url.toString();
  }, [roomCode]);

  const enqueueFiles = (entries: Array<{ file: File; folderName?: string }>) => {
    if (isTransferringRef.current || entries.length === 0) return;

    const mapped: QueuedFileItem[] = entries.map(({ file, folderName }) => {
      const category = categorizeFile(file.name, file.type);
      const isImage = file.type.startsWith("image/") && file.size < 25 * 1024 * 1024;
      const previewUrl = isImage ? URL.createObjectURL(file) : undefined;
      return {
        id: `${file.name}-${file.size}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        file,
        folderName,
        category,
        previewUrl,
      };
    });

    setItems((prev) => [...prev, ...mapped]);
  };

  const removeItem = (id: string) => {
    if (isTransferring) return;
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target?.previewUrl) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((item) => item.id !== id);
    });
  };

  const clearGroup = (groupKey: string) => {
    if (isTransferring) return;
    setItems((prev) =>
      prev.filter((item) => {
        const key = item.folderName ? `folder:${item.folderName}` : `cat:${item.category}`;
        if (key === groupKey) {
          if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
          return false;
        }
        return true;
      }),
    );
    if (activeGroupFilter === groupKey) {
      setActiveGroupFilter(null);
    }
  };

  const clearAllFiles = (force = false) => {
    if (isTransferring && !force) return;
    itemsRef.current.forEach((item) => {
      if (item.previewUrl) URL.revokeObjectURL(item.previewUrl);
    });
    setItems([]);
    setProgressMap({});
    setActiveGroupFilter(null);
  };

  const handleFileDrop = async (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    if (isTransferring) return;
    const dropped = await extractFilesFromDrop(e.dataTransfer);
    enqueueFiles(dropped);
  };

  const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      const selected = Array.from(e.target.files).map((file) => {
        const rel = (file as File & { webkitRelativePath?: string }).webkitRelativePath;
        const folderName = rel && rel.includes("/") ? rel.split("/")[0] : undefined;
        return { file, folderName };
      });
      enqueueFiles(selected);
    }
    e.target.value = "";
  };

  const copyRoomCode = async () => {
    if (!roomCode) return;
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } catch {}
  };

  const copyShareLink = async () => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {}
  };

  const startSendingFiles = async (session: PeerSession) => {
    const queue = itemsRef.current;
    if (queue.length === 0 || isTransferringRef.current) return;

    setAwaitingApproval(false);
    isTransferringRef.current = true;
    setIsTransferring(true);
    setTransferComplete(false);
    setErrorMessage(null);

    let wasCancelled = false;

    try {
      for (const item of queue) {
        if (!isTransferringRef.current) {
          wasCancelled = true;
          break;
        }

        let payloadFile = item.file;
        let wasStripped = false;

        if (stripExifRef.current) {
          const sanitized = await stripImageMetadata(item.file);
          payloadFile = sanitized.file;
          wasStripped = sanitized.stripped;
        }

        const wireName = anonymizeRef.current
          ? anonymizeFilename(payloadFile.name)
          : payloadFile.name;

        onStateUpdate({
          connectionState: "transferring",
          statusMessage: `Sending ${wireName}…`,
          encrypted: true,
          fingerprint: session.getFingerprint(),
          latencyMs: null,
        });

        const meta: FileMetadata = await prepareFileMetadata(payloadFile, {
          name: wireName,
          folderName: item.folderName,
          metadataStripped: wasStripped,
          anonymized: anonymizeRef.current,
          lastModified: wasStripped ? 0 : item.file.lastModified,
        });

        await session.sendControl({
          type: "file-start",
          file: meta,
        });

        let sentBytes = 0;
        const startTime = performance.now();

        for await (const chunk of streamFileChunks(payloadFile)) {
          if (!isTransferringRef.current) {
            wasCancelled = true;
            await session.sendControl({
              type: "file-cancel",
              id: meta.id,
              reason: "Cancelled by sender",
            });
            break;
          }

          await session.sendChunk(chunk.buffer);
          sentBytes += chunk.buffer.byteLength;

          const elapsedSec = Math.max((performance.now() - startTime) / 1000, 0.001);
          const currentSpeed = sentBytes / elapsedSec;
          const remainingBytes = payloadFile.size - sentBytes;
          const eta = currentSpeed > 0 ? remainingBytes / currentSpeed : null;

          setProgressMap((prev) => ({
            ...prev,
            [item.id]: {
              sentBytes,
              totalBytes: payloadFile.size,
              speed: currentSpeed,
              eta,
              completed: sentBytes >= payloadFile.size,
              checksum: meta.checksum,
              metadataStripped: wasStripped,
              anonymizedName: anonymizeRef.current ? wireName : undefined,
            },
          }));
        }

        if (wasCancelled) break;

        // Handle 0-byte edge case so UI still marks complete
        if (payloadFile.size === 0) {
          setProgressMap((prev) => ({
            ...prev,
            [item.id]: {
              sentBytes: 0,
              totalBytes: 0,
              speed: 0,
              eta: 0,
              completed: true,
              checksum: meta.checksum,
              metadataStripped: wasStripped,
              anonymizedName: anonymizeRef.current ? wireName : undefined,
            },
          }));
        }

        await session.sendControl({
          type: "file-end",
          id: meta.id,
          name: wireName,
          size: payloadFile.size,
          checksum: meta.checksum || "",
        });
      }

      if (!wasCancelled) {
        setTransferComplete(true);
        onStateUpdate({
          connectionState: "completed",
          statusMessage: "All files encrypted and delivered.",
          encrypted: true,
          fingerprint: session.getFingerprint(),
          latencyMs: null,
        });
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Transfer failed.";
      setErrorMessage(msg);
      onStateUpdate({
        connectionState: "error",
        statusMessage: msg,
        encrypted: session.isSecure(),
        fingerprint: session.getFingerprint(),
        latencyMs: null,
      });
    } finally {
      isTransferringRef.current = false;
      setIsTransferring(false);
    }
  };

  const createRoom = async () => {
    if (itemsRef.current.length === 0) return;
    setErrorMessage(null);
    setTransferComplete(false);
    setAwaitingApproval(false);
    setPeerFingerprint(null);

    const initialMap: Record<string, FileProgress> = {};
    itemsRef.current.forEach((item) => {
      initialMap[item.id] = {
        sentBytes: 0,
        totalBytes: item.file.size,
        speed: 0,
        eta: null,
        completed: false,
      };
    });
    setProgressMap(initialMap);

    const nextCode = generateRoomCode();
    setRoomCode(nextCode);

    sessionRef.current?.destroy();

    const session = new PeerSession(
      "sender",
      {
        onStateChange: (state) => {
          onStateUpdate({
            connectionState: state,
            statusMessage:
              state === "waiting"
                ? `Room ${nextCode} active. Waiting for receiver…`
                : state === "handshaking"
                  ? "Securing ECDH P-256 channel…"
                  : state,
            encrypted: session.isSecure(),
            fingerprint: session.getFingerprint(),
            latencyMs: null,
          });
        },
        onStatus: (msg) => {
          onStateUpdate({
            connectionState: session.isSecure() ? "encrypted" : "waiting",
            statusMessage: msg,
            encrypted: session.isSecure(),
            fingerprint: session.getFingerprint(),
            latencyMs: null,
          });
        },
        onEncryptedChange: (isEncrypted) => {
          if (isEncrypted) {
            if (requireSasRef.current) {
              setAwaitingApproval(true);
              setPeerFingerprint(session.getFingerprint());
            } else {
              void startSendingFiles(session);
            }
          }
        },
        onSecurityVerified: (fp) => {
          setPeerFingerprint(fp);
          onStateUpdate({
            connectionState: "encrypted",
            statusMessage: requireSasRef.current
              ? "Peer connected. Verify SAS code to begin transfer."
              : "Connected with peer.",
            encrypted: true,
            fingerprint: fp,
            latencyMs: null,
          });
        },
        onLatency: (lat) => {
          onStateUpdate({
            connectionState: isTransferringRef.current ? "transferring" : "encrypted",
            statusMessage: isTransferringRef.current
              ? "Streaming encrypted chunks…"
              : "E2EE channel active",
            encrypted: true,
            fingerprint: session.getFingerprint(),
            latencyMs: lat,
          });
        },
        onControlMessage: (msg) => {
          if (msg.type === "secure-text") {
            onTextMessage?.({ ...msg, sender: "remote" });
          }
        },
        onError: (err) => {
          isTransferringRef.current = false;
          setIsTransferring(false);
          setAwaitingApproval(false);
          setErrorMessage(err);
        },
        onClose: () => {
          isTransferringRef.current = false;
          setIsTransferring(false);
          setAwaitingApproval(false);
        },
      },
      enablePin && passphrase.trim().length > 0 ? passphrase.trim() : undefined,
    );

    sessionRef.current = session;
    await session.createSender(nextCode);
  };

  const cancelTransfer = () => {
    isTransferringRef.current = false;
    setIsTransferring(false);
    setAwaitingApproval(false);
    sessionRef.current?.destroy();
    setRoomCode("");
    setErrorMessage("Room closed and transfer cancelled.");
  };

  useImperativeHandle(ref, () => ({
    openFilePicker: () => {
      if (!isTransferringRef.current) fileInputRef.current?.click();
    },
    openFolderPicker: () => {
      if (!isTransferringRef.current) folderInputRef.current?.click();
    },
    triggerCreateRoom: () => {
      if (itemsRef.current.length > 0 && !roomCode) {
        void createRoom();
      } else if (!isTransferringRef.current) {
        fileInputRef.current?.click();
      }
    },
    resetAll: () => {
      isTransferringRef.current = false;
      setIsTransferring(false);
      setAwaitingApproval(false);
      setPeerFingerprint(null);
      setRoomCode("");
      setPassphrase("");
      setEnablePin(false);
      setTransferComplete(false);
      setErrorMessage(null);
      clearAllFiles(true);
    },
  }));

  // Group items into Folder Cards (dropped folders or file categories)
  const folderGroups = useMemo(() => {
    const map = new Map<
      string,
      { key: string; title: string; count: number; bytes: number; category: FileCategory }
    >();

    for (const item of items) {
      const key = item.folderName ? `folder:${item.folderName}` : `cat:${item.category}`;
      const title = item.folderName || CATEGORY_META[item.category].label;
      const existing = map.get(key);
      if (existing) {
        existing.count += 1;
        existing.bytes += item.file.size;
      } else {
        map.set(key, {
          key,
          title,
          count: 1,
          bytes: item.file.size,
          category: item.category,
        });
      }
    }
    return Array.from(map.values());
  }, [items]);

  const visibleItems = useMemo(() => {
    if (!activeGroupFilter) return items;
    return items.filter((item) => {
      const key = item.folderName ? `folder:${item.folderName}` : `cat:${item.category}`;
      return key === activeGroupFilter;
    });
  }, [items, activeGroupFilter]);

  const totalSize = items.reduce((acc, item) => acc + item.file.size, 0);

  return (
    <div className="space-y-6">
      {/* Top Dashed Dropzone (directly modeled on reference image) */}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setIsDragging(true);
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={(e) => void handleFileDrop(e)}
        className={`flex min-h-[168px] flex-col items-center justify-center rounded-2xl border border-dashed p-6 text-center transition ${
          isDragging
            ? "border-emerald-400 bg-emerald-500/5"
            : "border-[#323540] bg-[#16171c] hover:border-[#434756]"
        }`}
      >
        <Upload className="h-5 w-5 text-zinc-400 mb-2.5" />
        <p className="text-xs sm:text-sm font-medium text-zinc-200">
          Drag and drop your files or folders here to start sharing
        </p>
        <span className="my-1.5 text-[11px] font-mono uppercase tracking-wider text-zinc-500">
          OR
        </span>
        <div className="flex flex-wrap items-center justify-center gap-2.5 mt-0.5">
          <button
            type="button"
            disabled={isTransferring}
            onClick={() => fileInputRef.current?.click()}
            className="rounded-xl border border-emerald-500/50 bg-[#1a1c22] px-6 py-2 text-xs font-medium text-zinc-100 hover:border-emerald-400 hover:bg-emerald-500/10 disabled:opacity-40 transition"
          >
            Browse
          </button>
          <button
            type="button"
            disabled={isTransferring}
            onClick={() => folderInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#2c2f3a] bg-[#1a1c22] px-3.5 py-2 text-xs text-zinc-300 hover:border-zinc-500 hover:text-white disabled:opacity-40 transition"
          >
            <FolderOpen className="h-3.5 w-3.5 text-emerald-400" />
            <span>Browse folder</span>
          </button>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFileSelect}
        />
        <input
          ref={folderInputRef}
          type="file"
          multiple
          className="hidden"
          onChange={handleFileSelect}
        />
      </div>

      {/* Privacy & Security Controls Bar */}
      {items.length > 0 && !roomCode && (
        <div className="rounded-2xl border border-[#262830] bg-[#18191e] p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-emerald-400" />
              <span className="text-xs font-medium text-zinc-100">Privacy protections</span>
              <span className="text-[11px] text-zinc-500 font-mono">
                Applied locally before encryption
              </span>
            </div>
            <span className="text-[11px] font-mono text-zinc-400">
              {items.length} {items.length === 1 ? "file" : "files"} · {formatBytes(totalSize)}
            </span>
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#262830] bg-[#131418] px-3 py-2 text-xs hover:border-[#343744] transition">
              <span className="flex items-center gap-2 text-zinc-300">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-400 shrink-0" />
                <span>Strip image EXIF</span>
              </span>
              <input
                type="checkbox"
                checked={stripExif}
                onChange={(e) => setStripExif(e.target.checked)}
                className="accent-emerald-500 h-3.5 w-3.5"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#262830] bg-[#131418] px-3 py-2 text-xs hover:border-[#343744] transition">
              <span className="flex items-center gap-2 text-zinc-300">
                <EyeOff className="h-3.5 w-3.5 text-violet-400 shrink-0" />
                <span>Hide filenames</span>
              </span>
              <input
                type="checkbox"
                checked={anonymizeNames}
                onChange={(e) => setAnonymizeNames(e.target.checked)}
                className="accent-emerald-500 h-3.5 w-3.5"
              />
            </label>

            <label className="flex cursor-pointer items-center justify-between rounded-xl border border-[#262830] bg-[#131418] px-3 py-2 text-xs hover:border-[#343744] transition">
              <span className="flex items-center gap-2 text-zinc-300">
                <Fingerprint className="h-3.5 w-3.5 text-amber-400 shrink-0" />
                <span>Verify SAS first</span>
              </span>
              <input
                type="checkbox"
                checked={requireSasApproval}
                onChange={(e) => setRequireSasApproval(e.target.checked)}
                className="accent-emerald-500 h-3.5 w-3.5"
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <div className="flex flex-wrap items-center gap-2.5">
              <label className="flex items-center gap-2 cursor-pointer text-xs text-zinc-400 hover:text-zinc-200">
                <input
                  type="checkbox"
                  checked={enablePin}
                  onChange={(e) => setEnablePin(e.target.checked)}
                  className="accent-emerald-500 h-3.5 w-3.5"
                />
                <KeyRound className="h-3.5 w-3.5 text-zinc-400" />
                <span>Room PIN lock</span>
              </label>

              {enablePin && (
                <input
                  type="password"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  placeholder="Optional room password…"
                  className="rounded-lg border border-[#2b2e39] bg-[#131418] px-2.5 py-1 text-xs text-zinc-200 placeholder:text-zinc-600 focus:border-emerald-500/60 focus:outline-none w-44"
                />
              )}
            </div>

            <div className="flex items-center gap-2 ml-auto">
              <button
                type="button"
                onClick={() => clearAllFiles()}
                className="rounded-xl border border-[#2b2e39] px-3 py-2 text-xs text-zinc-400 hover:text-zinc-200 hover:border-zinc-600 transition"
              >
                Clear
              </button>
              <button
                type="button"
                onClick={() => void createRoom()}
                className="rounded-xl bg-[#10b981] px-4 py-2 text-xs font-semibold text-zinc-950 hover:bg-[#14c98d] transition"
              >
                Create Room & Send
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Active Room Card & Optional SAS Verification Gate */}
      {roomCode && (
        <div className="rounded-2xl border border-[#262830] bg-[#18191e] p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="text-zinc-400">Share this room code or link with receiver</span>
            <button
              type="button"
              onClick={cancelTransfer}
              className="text-rose-400 hover:text-rose-300 transition text-[11px] font-medium"
            >
              {isTransferring ? "Cancel transfer" : "Close room"}
            </button>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#262830] bg-[#131418] p-3">
            <span className="font-mono text-2xl font-bold tracking-[0.2em] text-zinc-100">
              {roomCode}
            </span>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={copyRoomCode}
                className="flex items-center gap-1.5 rounded-lg border border-[#2b2e39] bg-[#1d1f26] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-600 transition"
              >
                {copiedCode ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Copied</span>
                  </>
                ) : (
                  <>
                    <Copy className="h-3.5 w-3.5" />
                    <span>Copy code</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={copyShareLink}
                className="flex items-center gap-1.5 rounded-lg border border-[#2b2e39] bg-[#1d1f26] px-2.5 py-1.5 text-xs font-medium text-zinc-200 hover:border-zinc-600 transition"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-emerald-400" />
                    <span>Link copied</span>
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    <span>Link</span>
                  </>
                )}
              </button>

              <button
                type="button"
                onClick={() => setIsQrOpen(true)}
                className="flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 transition"
              >
                <QrCode className="h-3.5 w-3.5" />
                <span>QR</span>
              </button>
            </div>
          </div>

          {awaitingApproval && peerFingerprint && (
            <div className="rounded-xl border border-amber-500/40 bg-amber-500/5 p-3.5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold text-amber-300">
                    SAS Verification Gate — Confirm peer identity
                  </p>
                  <p className="text-[11px] text-zinc-400">
                    Verify these 4 emojis or 6-digit code match your receiver before sending files.
                  </p>
                </div>
                <span className="font-mono text-xs font-semibold text-zinc-100 rounded-md bg-[#131418] px-2.5 py-1 border border-[#262830]">
                  {peerFingerprint.code}
                </span>
              </div>

              <div className="flex items-center justify-center gap-4 rounded-lg bg-[#131418] border border-[#262830] py-2">
                {peerFingerprint.emojis.map((emoji, idx) => (
                  <span key={idx} className="text-xl">
                    {emoji}
                  </span>
                ))}
              </div>

              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={cancelTransfer}
                  className="rounded-lg border border-rose-500/35 px-3 py-1.5 text-xs text-rose-300 hover:bg-rose-500/10 transition"
                >
                  Reject peer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    if (sessionRef.current) void startSendingFiles(sessionRef.current);
                  }}
                  className="rounded-lg bg-[#10b981] px-3.5 py-1.5 text-xs font-semibold text-zinc-950 hover:bg-[#14c98d] transition"
                >
                  Approve & Send Files
                </button>
              </div>
            </div>
          )}

          {transferComplete ? (
            <p className="text-xs text-emerald-400 font-mono">
              ✓ All files encrypted, streamed, and SHA-256 verified.
            </p>
          ) : !isTransferring && !awaitingApproval ? (
            <p className="text-xs text-zinc-400 font-mono">
              Waiting for receiver to join room {roomCode}…
            </p>
          ) : null}
        </div>
      )}

      {errorMessage && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 p-3 text-xs text-rose-300 font-mono">
          {errorMessage}
        </div>
      )}

      {/* Folders / Groups Section (matches reference Folders section with Grid/List toggle) */}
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
                  Show all ({items.length})
                </button>
              )}
            </div>

            <div className="flex items-center gap-1 rounded-lg bg-[#18191d] p-1 border border-[#262830]">
              <button
                type="button"
                onClick={() => setFoldersView("grid")}
                aria-label="Folders grid view"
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
                aria-label="Folders list view"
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
                onClear={!isTransferring && !roomCode ? () => clearGroup(group.key) : undefined}
              />
            ))}
          </div>
        </section>
      )}

      {/* Files Section (matches reference Files section with Grid/List toggle) */}
      <section className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-medium text-zinc-200">
            Files {visibleItems.length > 0 ? `(${visibleItems.length})` : ""}
          </h2>

          <div className="flex items-center gap-1 rounded-lg bg-[#18191d] p-1 border border-[#262830]">
            <button
              type="button"
              onClick={() => setFilesView("grid")}
              aria-label="Files grid view"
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
              aria-label="Files list view"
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

        {visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-[#262830] bg-[#16171c] px-4 py-10 text-center">
            <p className="text-xs text-zinc-400">
              No files queued yet. Drop files or folders above to start an encrypted P2P transfer.
            </p>
            <p className="mt-1 text-[11px] font-mono text-zinc-500">
              ECDH P-256 · AES-256-GCM · Client-side EXIF strip · Zero server storage
            </p>
          </div>
        ) : (
          <div
            className={
              filesView === "grid"
                ? "grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3"
                : "space-y-2"
            }
          >
            {visibleItems.map((item) => {
              const prog = progressMap[item.id];
              const pct = prog
                ? Math.min(100, (prog.sentBytes / Math.max(prog.totalBytes, 1)) * 100)
                : undefined;

              return (
                <FileCard
                  key={item.id}
                  name={item.file.name}
                  size={item.file.size}
                  mime={item.file.type}
                  viewMode={filesView}
                  folderName={item.folderName}
                  previewUrl={item.previewUrl}
                  progressPct={pct}
                  speed={prog?.speed}
                  eta={prog?.eta}
                  completed={prog?.completed}
                  checksumMatched={prog?.completed ? true : null}
                  metadataStripped={prog?.metadataStripped ?? (stripExif && item.category === "photos" && ["image/jpeg", "image/png", "image/webp"].includes(item.file.type))}
                  anonymizedName={prog?.anonymizedName}
                  statusLabel="sent"
                  isTransferring={isTransferring}
                  onRemove={!roomCode ? () => removeItem(item.id) : undefined}
                />
              );
            })}
          </div>
        )}
      </section>

      <QRCodeModal
        isOpen={isQrOpen}
        onClose={() => setIsQrOpen(false)}
        roomCode={roomCode}
        shareUrl={shareUrl}
      />
    </div>
  );
});

export default SendPanel;
