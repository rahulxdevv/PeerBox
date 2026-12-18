"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";

import Navbar from "@/app/components/Navbar";
import ReceivePanel, {
  ReceivePanelHandle,
  ReceivedFileEntry,
} from "@/app/components/ReceivePanel";
import SecureTextPanel from "@/app/components/SecureTextPanel";
import SecurityDrawer from "@/app/components/SecurityDrawer";
import SendPanel, { QueuedFileItem, SendPanelHandle } from "@/app/components/SendPanel";
import Sidebar, { CategoryBreakdown, ViewMode } from "@/app/components/Sidebar";
import { SecurityFingerprint } from "@/lib/crypto";
import { ConnectionState, PeerSession } from "@/lib/peer";
import { SecureTextMessage } from "@/lib/transfer";

export default function HomeClient() {
  const searchParams = useSearchParams();
  const roomFromUrl = searchParams.get("room");
  const urlRoomCode = useMemo(() => roomFromUrl?.toUpperCase() ?? null, [roomFromUrl]);

  const [mode, setMode] = useState<ViewMode>(urlRoomCode ? "receive" : "send");
  const [securityDrawerOpen, setSecurityDrawerOpen] = useState(false);

  // Global P2P Session State
  const sessionRef = useRef<PeerSession | null>(null);
  const sendPanelRef = useRef<SendPanelHandle | null>(null);
  const receivePanelRef = useRef<ReceivePanelHandle | null>(null);

  const [connectionState, setConnectionState] = useState<ConnectionState>(
    urlRoomCode ? "connecting" : "idle",
  );
  const [statusMessage, setStatusMessage] = useState<string>(
    urlRoomCode ? `Ready to connect to room ${urlRoomCode}` : "Browser-to-browser encrypted transfer",
  );
  const [isEncrypted, setIsEncrypted] = useState(false);
  const [fingerprint, setFingerprint] = useState<SecurityFingerprint | null>(null);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [secretMessages, setSecretMessages] = useState<SecureTextMessage[]>([]);

  // Telemetry from Send/Receive panels for Sidebar payload breakdown
  const [queuedItems, setQueuedItems] = useState<QueuedFileItem[]>([]);
  const [senderRoomCode, setSenderRoomCode] = useState<string | null>(null);
  const [receivedFiles, setReceivedFiles] = useState<ReceivedFileEntry[]>([]);
  const [receiverRoomCode, setReceiverRoomCode] = useState<string | null>(null);

  const handleStateUpdate = useCallback(
    (state: {
      connectionState: ConnectionState;
      statusMessage: string;
      encrypted: boolean;
      fingerprint: SecurityFingerprint | null;
      latencyMs: number | null;
    }) => {
      setConnectionState(state.connectionState);
      setStatusMessage(state.statusMessage);
      setIsEncrypted(state.encrypted);
      if (state.fingerprint) {
        setFingerprint(state.fingerprint);
      }
      if (state.latencyMs !== null) {
        setLatencyMs(state.latencyMs);
      }
    },
    [],
  );

  const handleQueueChange = useCallback((items: QueuedFileItem[], room: string | null) => {
    setQueuedItems(items);
    setSenderRoomCode(room);
  }, []);

  const handleReceivedChange = useCallback((files: ReceivedFileEntry[], room: string | null) => {
    setReceivedFiles(files);
    setReceiverRoomCode(room);
  }, []);

  const handleIncomingText = useCallback((msg: SecureTextMessage) => {
    setSecretMessages((prev) => [...prev, msg]);
  }, []);

  const handleSendTextMessage = async (text: string, burnAfterSeconds?: number) => {
    if (!sessionRef.current || !sessionRef.current.isSecure()) return;

    const newMsg: SecureTextMessage = {
      type: "secure-text",
      id: `msg-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      text,
      timestamp: Date.now(),
      burnAfterSeconds,
      sender: "local",
    };

    await sessionRef.current.sendControl(newMsg);
    setSecretMessages((prev) => [...prev, newMsg]);
  };

  // Auto-purge self-destructing encrypted notes from memory
  const hasExpiringMessages = secretMessages.some(
    (msg) => Boolean(msg.burnAfterSeconds && msg.burnAfterSeconds > 0),
  );

  useEffect(() => {
    if (!hasExpiringMessages) return;
    const timer = setInterval(() => {
      const now = Date.now();
      setSecretMessages((prev) =>
        prev.filter((msg) => {
          if (!msg.burnAfterSeconds) return true;
          return msg.timestamp + msg.burnAfterSeconds * 1000 > now;
        }),
      );
    }, 1000);
    return () => clearInterval(timer);
  }, [hasExpiringMessages]);

  const handlePanicWipe = () => {
    sessionRef.current?.destroy();
    sessionRef.current = null;
    sendPanelRef.current?.resetAll();
    receivePanelRef.current?.resetAll();
    setSecretMessages([]);
    setQueuedItems([]);
    setReceivedFiles([]);
    setSenderRoomCode(null);
    setReceiverRoomCode(null);
    setIsEncrypted(false);
    setFingerprint(null);
    setLatencyMs(null);
    setConnectionState("idle");
    setStatusMessage("Session wiped from memory.");
  };

  // Compute payload breakdown for Sidebar meter
  const { breakdown, totalBytes } = useMemo(() => {
    const counts: CategoryBreakdown = { photos: 0, video: 0, docs: 0, other: 0 };
    let total = 0;
    const activeFiles = mode === "receive" && receivedFiles.length > 0 ? receivedFiles : queuedItems;

    for (const entry of activeFiles) {
      const size = "file" in entry ? entry.file.size : entry.size;
      counts[entry.category] += size;
      total += size;
    }

    if (mode !== "receive" && queuedItems.length === 0 && receivedFiles.length > 0) {
      for (const entry of receivedFiles) {
        counts[entry.category] += entry.size;
        total += entry.size;
      }
    }

    return { breakdown: counts, totalBytes: total };
  }, [mode, queuedItems, receivedFiles]);

  const activeRoomCode = senderRoomCode || receiverRoomCode;
  const hasSessionData =
    queuedItems.length > 0 ||
    receivedFiles.length > 0 ||
    secretMessages.length > 0 ||
    Boolean(activeRoomCode);

  return (
    <div className="min-h-screen bg-[#0c0d10] text-zinc-100 flex flex-col font-sans sm:p-4 lg:p-6">
      <div className="mx-auto flex w-full max-w-[1260px] flex-1 flex-col overflow-hidden bg-[#111215] sm:rounded-2xl sm:border sm:border-[#262830] sm:shadow-2xl">
        <Navbar
          connectionState={connectionState}
          encrypted={isEncrypted}
          latencyMs={latencyMs}
          statusMessage={statusMessage}
          onOpenSecurity={() => setSecurityDrawerOpen(true)}
        />

        <div className="flex flex-1 flex-col lg:flex-row">
          <Sidebar
            mode={mode}
            onChangeMode={setMode}
            connectionState={connectionState}
            encrypted={isEncrypted}
            roomCode={activeRoomCode}
            breakdown={breakdown}
            totalBytes={totalBytes}
            notesCount={secretMessages.length}
            receivedCount={receivedFiles.length}
            queuedCount={queuedItems.length}
            hasSessionData={hasSessionData}
            onOpenSecurity={() => setSecurityDrawerOpen(true)}
            onPrimaryAction={() => {
              setMode("send");
              setTimeout(() => sendPanelRef.current?.triggerCreateRoom(), 0);
            }}
            onAddFolderAction={() => {
              setMode("send");
              setTimeout(() => sendPanelRef.current?.openFolderPicker(), 0);
            }}
            onPanicWipe={handlePanicWipe}
          />

          <main className="flex-1 flex flex-col justify-between p-4 sm:p-6 lg:p-7 overflow-y-auto">
            <div>
              <div className={mode === "send" ? "block" : "hidden"}>
                <SendPanel
                  ref={sendPanelRef}
                  sessionRef={sessionRef}
                  onStateUpdate={handleStateUpdate}
                  onTextMessage={handleIncomingText}
                  onQueueChange={handleQueueChange}
                />
              </div>

              <div className={mode === "receive" ? "block" : "hidden"}>
                <ReceivePanel
                  ref={receivePanelRef}
                  initialRoomCode={urlRoomCode}
                  sessionRef={sessionRef}
                  onStateUpdate={handleStateUpdate}
                  onTextMessage={handleIncomingText}
                  onFilesChange={handleReceivedChange}
                />
              </div>

              <div className={mode === "text" ? "block" : "hidden"}>
                <SecureTextPanel
                  isSecure={isEncrypted}
                  messages={secretMessages}
                  onSendMessage={handleSendTextMessage}
                  onWipeMessages={() => setSecretMessages([])}
                />
              </div>
            </div>

            {/* Technical Specs & Footer */}
            <footer className="mt-10 pt-5 border-t border-[#22242c] text-[11px] text-zinc-500">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="flex flex-wrap items-center gap-x-4 gap-y-1 font-mono">
                  <span>ECDH P-256</span>
                  <span className="text-zinc-700">·</span>
                  <span>AES-256-GCM</span>
                  <span className="text-zinc-700">·</span>
                  <span>WebRTC DataChannel</span>
                  <span className="text-zinc-700">·</span>
                  <span>SHA-256 integrity</span>
                </div>

                <div className="flex items-center gap-2 font-mono">
                  <button
                    type="button"
                    onClick={() => setSecurityDrawerOpen(true)}
                    className="text-zinc-400 hover:text-emerald-300 transition underline underline-offset-4"
                  >
                    Verify session keys
                  </button>
                  <span className="text-zinc-700">·</span>
                  <a
                    href="https://github.com/rahulxdevv/PeerBox"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-zinc-400 hover:text-zinc-100 transition"
                  >
                    rahulxdevv/PeerBox
                  </a>
                </div>
              </div>
            </footer>
          </main>
        </div>
      </div>

      <SecurityDrawer
        isOpen={securityDrawerOpen}
        onClose={() => setSecurityDrawerOpen(false)}
        fingerprint={fingerprint}
        encrypted={isEncrypted}
        onPanicWipe={hasSessionData ? handlePanicWipe : undefined}
      />
    </div>
  );
}
