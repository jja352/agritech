import { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bot,
  Check,
  Copy,
  Download,
  ImagePlus,
  Loader2,
  MessageSquarePlus,
  RotateCcw,
  Send,
  Square,
  Trash2,
  User,
  X,
} from "lucide-react";
import {
  AgriBotDepth,
  AgriBotMode,
  AgriBotSession,
  AgriBotSpecialty,
  ChatMessage,
  CropRecord,
  DiseaseScanReport,
  FarmSettings,
  IrrigationSchedule,
  MessagePerformanceMetrics,
  WeatherData,
} from "../../types/agriculture";
import { formatShortDate } from "../../utils/weatherCodes";
import { compressPlantImage } from "../../utils/imageOptimizer";
import {
  buildBudgetedHistory,
  buildCompactFarmContext,
  classifyAgriBotMode,
  hasRtlScript,
} from "../../utils/chatMemory";

interface AiAssistantViewProps {
  sessions: AgriBotSession[];
  activeSessionId: string;
  onSelectSession: (id: string) => void;
  onCreateSession: (specialty?: AgriBotSpecialty, title?: string) => string;
  onUpdateSessionMessages: (sessionId: string, messages: ChatMessage[]) => void;
  onUpdateSessionSpecialty: (
    sessionId: string,
    specialty: AgriBotSpecialty
  ) => void;
  onDeleteSession: (id: string) => void;
  queuedPrompt: {
    text: string;
    specialty?: AgriBotSpecialty;
    imageDataUrl?: string;
    mimeType?: string;
  } | null;
  onConsumeQueuedPrompt: () => void;
  crops: CropRecord[];
  reports: DiseaseScanReport[];
  schedules: IrrigationSchedule[];
  weather: WeatherData | null;
  settings: FarmSettings;
  aiConfigured: boolean | null;
}

interface PendingAttachment {
  dataUrl: string;
  mimeType: string;
  name: string;
  originalBytes?: number;
  compressedBytes?: number;
  width?: number;
  height?: number;
  processingMs?: number;
}

interface ActiveStreamState {
  sessionId: string;
  msgId: string;
  text: string;
  modeUsed: "fast" | "detailed" | "vision";
  startedAtMs: number;
  firstTokenMs: number | null;
}

interface RetryPayload {
  failedMsgId: string;
  query: string;
  specialty: AgriBotSpecialty;
  attachment: PendingAttachment | null;
}

const SPECIALTIES: AgriBotSpecialty[] = [
  "All Domains",
  "Plant Pathology",
  "Soil & Nutrients",
  "Irrigation & Water",
  "Organic & Pest Control",
];

const RESPONSE_MODES: Array<{ value: AgriBotMode; label: string }> = [
  { value: "auto", label: "Auto" },
  { value: "fast", label: "Fast" },
  { value: "detailed", label: "Detailed" },
];

const STARTER_PROMPTS: Array<{
  label: string;
  specialty: AgriBotSpecialty;
  prompt: string;
}> = [
  {
    label: "Irrigation Priority",
    specialty: "Irrigation & Water",
    prompt:
      "Which crop zones need irrigation first today based on my soil moisture, ET0, and forecast?",
  },
  {
    label: "Early Blight Plan",
    specialty: "Plant Pathology",
    prompt:
      "Give me a step-by-step organic and conventional treatment schedule for the Early Blight detected on my Roma Tomatoes.",
  },
  {
    label: "NPK & Soil pH Review",
    specialty: "Soil & Nutrients",
    prompt:
      "Analyze my registered crops' soil pH and nitrogen ppm levels. Which blocks need amendment?",
  },
  {
    label: "Powdery Mildew IPM",
    specialty: "Organic & Pest Control",
    prompt:
      "What integrated pest management steps stop Cucurbit Powdery Mildew without harming pollinators?",
  },
];

const MAX_ATTACHMENT_DATAURL_CHARS = 4_200_000;
const STREAM_START_TIMEOUT_MS = 35_000;
const STREAM_INACTIVITY_TIMEOUT_MS = 30_000;

function formatBytesShort(bytes?: number): string {
  if (!bytes || bytes <= 0) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatSec(ms: number): string {
  return `${(ms / 1000).toFixed(2)}s`;
}

function renderBoldSegments(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, i) => {
    if (part.startsWith("**") && part.endsWith("**")) {
      return (
        <strong key={i} className="font-semibold">
          {part.slice(2, -2)}
        </strong>
      );
    }
    return <span key={i}>{part}</span>;
  });
}

const FormattedMessageText = memo(function FormattedMessageText({
  text,
}: {
  text: string;
}) {
  const lines = text.split("\n");
  const isRtl = hasRtlScript(text);
  return (
    <div
      dir={isRtl ? "rtl" : "ltr"}
      className={`space-y-1.5 text-sm leading-relaxed ${
        isRtl ? "text-right" : "text-left"
      }`}
    >
      {lines.map((line, idx) => {
        const trimmed = line.trim();
        if (!trimmed) return <div key={idx} className="h-1" />;
        if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
          return (
            <div key={idx} className="flex items-start gap-2 px-1">
              <span className="mt-2 h-1.5 w-1.5 rounded-full bg-current shrink-0 opacity-60" />
              <span>{renderBoldSegments(trimmed.slice(2))}</span>
            </div>
          );
        }
        if (/^\d+\.\s/.test(trimmed)) {
          const match = trimmed.match(/^(\d+\.)\s+(.*)$/);
          if (match) {
            return (
              <div key={idx} className="flex items-start gap-2 px-1">
                <span className="font-mono text-xs font-semibold opacity-75 mt-0.5 shrink-0">
                  {match[1]}
                </span>
                <span>{renderBoldSegments(match[2])}</span>
              </div>
            );
          }
        }
        if (
          trimmed.startsWith("### ") ||
          trimmed.startsWith("## ") ||
          trimmed.startsWith("# ")
        ) {
          return (
            <p key={idx} className="font-display font-semibold pt-1.5">
              {trimmed.replace(/^#{1,3}\s+/, "")}
            </p>
          );
        }
        return <p key={idx}>{renderBoldSegments(trimmed)}</p>;
      })}
    </div>
  );
});

const MessageItem = memo(function MessageItem({
  msg,
  isCopied,
  onCopy,
  onRetry,
  canRetry,
}: {
  msg: ChatMessage;
  isCopied: boolean;
  onCopy: (id: string, text: string) => void;
  onRetry?: (msgId: string) => void;
  canRetry: boolean;
}) {
  const isUser = msg.role === "user";
  const isFailed = Boolean(msg.failed);
  return (
    <div
      className={`flex items-start gap-3 ${
        isUser ? "justify-end" : "justify-start"
      }`}
    >
      {!isUser && (
        <span
          className={`h-8 w-8 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
            isFailed
              ? "bg-red-600 text-white"
              : "bg-emerald-700 text-white"
          }`}
        >
          {isFailed ? (
            <AlertTriangle className="h-4 w-4" />
          ) : (
            <Bot className="h-4 w-4" />
          )}
        </span>
      )}

      <div className="max-w-[88%] sm:max-w-[78%] min-w-0 space-y-1">
        <div
          className={`rounded-xl px-3.5 sm:px-4 py-3 break-words overflow-hidden ${
            isUser
              ? "bg-emerald-700 text-white"
              : isFailed
              ? "bg-red-50 dark:bg-red-950/35 border border-red-200 dark:border-red-900/70 text-red-800 dark:text-red-200"
              : "bg-slate-50 dark:bg-[#0B120E] border border-slate-200 dark:border-emerald-950/70 text-slate-800 dark:text-slate-200"
          }`}
        >
          {msg.imageDataUrl && (
            <img
              src={msg.imageDataUrl}
              alt="Attached crop specimen"
              className="mb-2.5 max-h-48 rounded-lg object-cover border border-white/20"
            />
          )}
          <FormattedMessageText text={msg.text} />
        </div>

        {!isUser && msg.text && (
          <div className="flex flex-wrap items-center gap-3 px-1">
            {!isFailed && (
              <button
                type="button"
                onClick={() => onCopy(msg.id, msg.text)}
                className="inline-flex items-center gap-1 text-[11px] text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
              >
                {isCopied ? (
                  <>
                    <Check className="h-3 w-3 text-emerald-600" />
                    Copied
                  </>
                ) : (
                  <>
                    <Copy className="h-3 w-3" />
                    Copy advice
                  </>
                )}
              </button>
            )}

            {isFailed && canRetry && onRetry && (
              <button
                type="button"
                onClick={() => onRetry(msg.id)}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-red-600 dark:text-red-400 hover:underline"
              >
                <RotateCcw className="h-3 w-3" />
                Retry request
              </button>
            )}

            {msg.metrics && (
              <span className="text-[11px] font-mono tabular-nums text-slate-400 dark:text-slate-500">
                {msg.metrics.modeUsed} · TTFT {formatSec(msg.metrics.ttftMs)} ·{" "}
                {formatSec(msg.metrics.totalMs)}
                {msg.metrics.promptChars > 0
                  ? ` · ${msg.metrics.promptChars} ch`
                  : ""}
                {typeof msg.metrics.imageProcessingMs === "number"
                  ? ` · img ${msg.metrics.imageProcessingMs}ms`
                  : ""}
              </span>
            )}
          </div>
        )}
      </div>

      {isUser && (
        <span className="h-8 w-8 rounded-lg bg-slate-200 dark:bg-emerald-950 text-slate-700 dark:text-slate-200 flex items-center justify-center shrink-0 mt-0.5">
          <User className="h-4 w-4" />
        </span>
      )}
    </div>
  );
});

const SessionSidebar = memo(function SessionSidebar({
  sessions,
  activeSessionId,
  streamingSessionId,
  onSelectSession,
  onDeleteSession,
}: {
  sessions: AgriBotSession[];
  activeSessionId: string;
  streamingSessionId: string | null;
  onSelectSession: (id: string) => void;
  onDeleteSession: (id: string) => void;
}) {
  return (
    <div className="lg:col-span-3 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-col overflow-hidden max-h-48 lg:max-h-none">
      <div className="px-4 py-3 border-b border-slate-200 dark:border-emerald-950/70 flex items-center justify-between">
        <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
          Saved Consultations ({sessions.length})
        </span>
      </div>
      <div className="flex-1 overflow-y-auto divide-y divide-slate-100 dark:divide-emerald-950/60">
        {sessions.map((s) => {
          const isSelected = s.id === activeSessionId;
          const isBusy = s.id === streamingSessionId;
          return (
            <div
              key={s.id}
              className={`flex items-center justify-between gap-2 px-3 py-2.5 transition-colors ${
                isSelected
                  ? "bg-emerald-50/90 dark:bg-emerald-950/50"
                  : "hover:bg-slate-50 dark:hover:bg-emerald-950/30"
              }`}
            >
              <button
                type="button"
                onClick={() => onSelectSession(s.id)}
                className="flex-1 min-w-0 text-left"
              >
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                  {s.title}
                </p>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate mt-0.5">
                  {s.specialty} · {formatShortDate(s.updatedAt)}
                  {isBusy ? " · streaming" : ""}
                </p>
              </button>
              {sessions.length > 1 && !isBusy && (
                <button
                  type="button"
                  onClick={() => onDeleteSession(s.id)}
                  aria-label={`Delete ${s.title}`}
                  className="p-1 rounded text-slate-400 hover:text-red-600 dark:hover:text-red-400 shrink-0"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
});

export const AiAssistantView = memo(function AiAssistantView({
  sessions,
  activeSessionId,
  onSelectSession,
  onCreateSession,
  onUpdateSessionMessages,
  onUpdateSessionSpecialty,
  onDeleteSession,
  queuedPrompt,
  onConsumeQueuedPrompt,
  crops,
  reports,
  schedules,
  weather,
  settings,
  aiConfigured,
}: AiAssistantViewProps) {
  const activeSession = useMemo(
    () => sessions.find((s) => s.id === activeSessionId) ?? sessions[0],
    [sessions, activeSessionId]
  );
  const messages = useMemo(
    () => activeSession?.messages ?? [],
    [activeSession]
  );

  const [input, setInput] = useState("");
  const [depthMode, setDepthMode] = useState<AgriBotDepth>("practical");
  const [responseMode, setResponseMode] = useState<AgriBotMode>("auto");
  const [attachment, setAttachment] = useState<PendingAttachment | null>(null);
  const [compressingImage, setCompressingImage] = useState(false);
  const [activeStream, setActiveStream] = useState<ActiveStreamState | null>(
    null
  );
  const [error, setError] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [showPerfPanel, setShowPerfPanel] = useState(false);
  const [retryMap, setRetryMap] = useState<Record<string, RetryPayload>>({});
  const [sessionTelemetry, setSessionTelemetry] = useState({
    requests: 0,
    failures: 0,
    aborted: 0,
    lastImageMs: null as number | null,
  });

  const fileInputRef = useRef<HTMLInputElement>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const abortReasonRef = useRef<"user" | "timeout" | null>(null);
  const inFlightRef = useRef(false);
  const sessionsRef = useRef(sessions);
  sessionsRef.current = sessions;

  const isStreaming = activeStream !== null;
  const isStreamingActiveSession =
    activeStream !== null && activeStream.sessionId === activeSession?.id;

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages.length, isStreamingActiveSession]);

  // Abort cleanly on unmount
  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortReasonRef.current = "user";
        abortControllerRef.current.abort();
      }
    };
  }, []);

  const perfSummary = useMemo(() => {
    const measured = messages
      .map((m) => m.metrics)
      .filter((m): m is MessagePerformanceMetrics => Boolean(m));
    const count = measured.length;
    const avgTtftMs =
      count > 0
        ? Math.round(measured.reduce((s, m) => s + m.ttftMs, 0) / count)
        : 0;
    const avgTotalMs =
      count > 0
        ? Math.round(measured.reduce((s, m) => s + m.totalMs, 0) / count)
        : 0;
    const lastMetrics = measured[measured.length - 1] ?? null;
    return { count, avgTtftMs, avgTotalMs, lastMetrics };
  }, [messages]);

  const handleAttachFile = useCallback(async (file: File) => {
    setError(null);
    const mime = file.type.toLowerCase();
    const ext = file.name.split(".").pop()?.toLowerCase() ?? "";
    const valid =
      ["image/jpeg", "image/jpg", "image/png", "image/webp"].includes(mime) ||
      ["jpg", "jpeg", "png", "webp"].includes(ext);
    if (!valid) {
      setError("Please attach a JPG, JPEG, PNG, or WEBP photo.");
      return;
    }
    if (file.size > 15 * 1024 * 1024) {
      setError("Image attachment must be under 15 MB.");
      return;
    }

    setCompressingImage(true);
    try {
      const optimized = await compressPlantImage(file);
      if (optimized.dataUrl.length > MAX_ATTACHMENT_DATAURL_CHARS) {
        setError(
          "Compressed image is still too large. Please select a smaller crop photo."
        );
        return;
      }
      setAttachment({
        dataUrl: optimized.dataUrl,
        mimeType: optimized.mimeType,
        name: file.name,
        originalBytes: optimized.originalBytes,
        compressedBytes: optimized.compressedBytes,
        width: optimized.width,
        height: optimized.height,
        processingMs: optimized.processingMs,
      });
      setSessionTelemetry((prev) => ({
        ...prev,
        lastImageMs: optimized.processingMs,
      }));
    } catch {
      setError("Could not process attached image. Try another JPG/PNG/WEBP.");
    } finally {
      setCompressingImage(false);
    }
  }, []);

  const stopGeneration = useCallback(() => {
    if (!abortControllerRef.current) return;
    abortReasonRef.current = "user";
    abortControllerRef.current.abort();
  }, []);

  const sendMessage = useCallback(
    async (
      overrideText?: string,
      overrideSpecialty?: AgriBotSpecialty,
      overrideAttachment?: PendingAttachment | null,
      replaceFailedMsgId?: string
    ) => {
      if (!activeSession || inFlightRef.current) return;
      const query = (overrideText ?? input).trim();
      if (!query) return;

      const targetSessionId = activeSession.id;
      const currentAttachment =
        overrideAttachment !== undefined ? overrideAttachment : attachment;
      const chosenSpecialty = overrideSpecialty ?? activeSession.specialty;

      inFlightRef.current = true;
      setError(null);
      if (!overrideText) setInput("");
      if (overrideAttachment === undefined) setAttachment(null);

      // Build clean prior history (excluding failed placeholders if retrying)
      const currentSessionMsgs =
        sessionsRef.current.find((s) => s.id === targetSessionId)?.messages ??
        activeSession.messages;

      const baseMessages = replaceFailedMsgId
        ? currentSessionMsgs.filter((m) => m.id !== replaceFailedMsgId)
        : currentSessionMsgs;

      let committedMessages: ChatMessage[];
      if (replaceFailedMsgId) {
        // User message is already in baseMessages before the failed bubble
        committedMessages = baseMessages;
      } else {
        const userMsg: ChatMessage = {
          id: `msg-${Date.now()}-u`,
          role: "user",
          text: query,
          imageDataUrl: currentAttachment?.dataUrl,
          timestamp: new Date().toISOString(),
        };
        committedMessages = [...baseMessages, userMsg];
        // Persist user message once before streaming starts (no per-token writes)
        onUpdateSessionMessages(targetSessionId, committedMessages);
      }

      const resolvedMode = classifyAgriBotMode(
        query,
        responseMode,
        Boolean(currentAttachment)
      );

      const { recentTurns, olderSummary } = buildBudgetedHistory(
        replaceFailedMsgId
          ? baseMessages.slice(0, -1)
          : baseMessages
      );

      const compactFarmContext = buildCompactFarmContext(
        query,
        resolvedMode,
        crops,
        reports,
        schedules,
        weather,
        settings
      );

      const assistantMsgId = `msg-${Date.now()}-m`;
      const startedAtMs = performance.now();

      const controller = new AbortController();
      abortControllerRef.current = controller;
      abortReasonRef.current = null;

      let timeoutHandle: number | null = window.setTimeout(() => {
        abortReasonRef.current = "timeout";
        controller.abort();
      }, STREAM_START_TIMEOUT_MS);

      const resetInactivityTimer = () => {
        if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
        timeoutHandle = window.setTimeout(() => {
          abortReasonRef.current = "timeout";
          controller.abort();
        }, STREAM_INACTIVITY_TIMEOUT_MS);
      };

      setSessionTelemetry((prev) => ({
        ...prev,
        requests: prev.requests + 1,
      }));

      setActiveStream({
        sessionId: targetSessionId,
        msgId: assistantMsgId,
        text: "",
        modeUsed: resolvedMode,
        startedAtMs,
        firstTokenMs: null,
      });

      let accumulated = "";
      let firstTokenMs: number | null = null;
      let serverMetrics: MessagePerformanceMetrics | undefined;
      let rafId: number | null = null;
      let dirtyDelta = false;

      const scheduleStreamFlush = () => {
        if (rafId !== null) return;
        dirtyDelta = false;
        rafId = window.requestAnimationFrame(() => {
          rafId = null;
          setActiveStream((prev) =>
            prev && prev.msgId === assistantMsgId
              ? {
                  ...prev,
                  text: accumulated,
                  firstTokenMs,
                }
              : prev
          );
          if (dirtyDelta) scheduleStreamFlush();
        });
      };

      try {
        const res = await fetch("/api/assistant/chat", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            message: query,
            history: recentTurns,
            olderSummary,
            farmContext: compactFarmContext,
            imageBase64: currentAttachment?.dataUrl,
            mimeType: currentAttachment?.mimeType,
            specialty: chosenSpecialty,
            depthMode,
            mode: resolvedMode,
          }),
        });

        if (!res.ok) {
          const errBody = await res.json().catch(() => ({}));
          throw new Error(
            errBody.error || `AgriBot returned status ${res.status}`
          );
        }

        if (!res.body) {
          throw new Error("Empty response stream from AgriBot server.");
        }

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          resetInactivityTimer();
          buffer += decoder.decode(value, { stream: true });
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const evt of events) {
            const line = evt.split("\n").find((l) => l.startsWith("data: "));
            if (!line) continue;
            const payload = JSON.parse(line.slice(6));
            if (payload.error) {
              throw new Error(payload.error);
            }
            if (payload.delta) {
              if (firstTokenMs === null) {
                firstTokenMs = Math.round(performance.now() - startedAtMs);
              }
              accumulated += payload.delta;
              dirtyDelta = true;
              scheduleStreamFlush();
            }
            if (payload.done && payload.metrics) {
              serverMetrics = payload.metrics as MessagePerformanceMetrics;
            }
          }
        }

        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }

        const totalClientMs = Math.round(performance.now() - startedAtMs);
        const finalMetrics: MessagePerformanceMetrics = {
          modeUsed: serverMetrics?.modeUsed ?? resolvedMode,
          ttftMs:
            serverMetrics?.ttftMs ?? firstTokenMs ?? totalClientMs,
          totalMs: serverMetrics?.totalMs ?? totalClientMs,
          promptChars: serverMetrics?.promptChars ?? 0,
          ...(currentAttachment?.processingMs !== undefined
            ? { imageProcessingMs: currentAttachment.processingMs }
            : {}),
        };

        if (accumulated.trim()) {
          const completedMsg: ChatMessage = {
            id: assistantMsgId,
            role: "model",
            text: accumulated,
            metrics: finalMetrics,
            timestamp: new Date().toISOString(),
          };
          onUpdateSessionMessages(targetSessionId, [
            ...committedMessages,
            completedMsg,
          ]);
        }
      } catch (err: unknown) {
        if (rafId !== null) {
          window.cancelAnimationFrame(rafId);
          rafId = null;
        }

        const isAbort =
          err instanceof DOMException && err.name === "AbortError";

        if (isAbort && abortReasonRef.current === "user") {
          setSessionTelemetry((prev) => ({
            ...prev,
            aborted: prev.aborted + 1,
          }));
          if (accumulated.trim()) {
            const totalMs = Math.round(performance.now() - startedAtMs);
            const partialMsg: ChatMessage = {
              id: assistantMsgId,
              role: "model",
              text: `${accumulated}\n\n[Generation stopped]`,
              metrics: {
                modeUsed: resolvedMode,
                ttftMs: firstTokenMs ?? totalMs,
                totalMs,
                promptChars: 0,
              },
              timestamp: new Date().toISOString(),
            };
            onUpdateSessionMessages(targetSessionId, [
              ...committedMessages,
              partialMsg,
            ]);
          }
        } else {
          const errMessage =
            isAbort && abortReasonRef.current === "timeout"
              ? "AgriBot request timed out. Please retry."
              : err instanceof Error
              ? err.message
              : "Failed to reach AgriBot.";

          setSessionTelemetry((prev) => ({
            ...prev,
            failures: prev.failures + 1,
          }));
          setError(errMessage);

          const failedMsg: ChatMessage = {
            id: assistantMsgId,
            role: "model",
            text: errMessage,
            failed: true,
            timestamp: new Date().toISOString(),
          };
          setRetryMap((prev) => ({
            ...prev,
            [assistantMsgId]: {
              failedMsgId: assistantMsgId,
              query,
              specialty: chosenSpecialty,
              attachment: currentAttachment ?? null,
            },
          }));
          onUpdateSessionMessages(targetSessionId, [
            ...committedMessages,
            failedMsg,
          ]);
        }
      } finally {
        if (timeoutHandle !== null) window.clearTimeout(timeoutHandle);
        abortControllerRef.current = null;
        abortReasonRef.current = null;
        inFlightRef.current = false;
        setActiveStream(null);
      }
    },
    [
      activeSession,
      attachment,
      crops,
      depthMode,
      input,
      onUpdateSessionMessages,
      reports,
      responseMode,
      schedules,
      settings,
      weather,
    ]
  );

  const handleRetryFailed = useCallback(
    (failedMsgId: string) => {
      const payload = retryMap[failedMsgId];
      if (!payload || inFlightRef.current) return;
      setRetryMap((prev) => {
        const next = { ...prev };
        delete next[failedMsgId];
        return next;
      });
      void sendMessage(
        payload.query,
        payload.specialty,
        payload.attachment,
        failedMsgId
      );
    },
    [retryMap, sendMessage]
  );

  // Handle contextual Ask AgriBot trigger from other modules
  useEffect(() => {
    if (queuedPrompt && activeSession && !inFlightRef.current) {
      const { text, specialty, imageDataUrl, mimeType } = queuedPrompt;
      if (specialty && specialty !== activeSession.specialty) {
        onUpdateSessionSpecialty(activeSession.id, specialty);
      }
      const imgPayload: PendingAttachment | null = imageDataUrl
        ? {
            dataUrl: imageDataUrl,
            mimeType: mimeType || "image/jpeg",
            name: "Specimen photo",
          }
        : null;
      onConsumeQueuedPrompt();
      void sendMessage(text, specialty, imgPayload);
    }
  }, [
    queuedPrompt,
    activeSession,
    onUpdateSessionSpecialty,
    onConsumeQueuedPrompt,
    sendMessage,
  ]);

  const handleCopyMessage = useCallback((id: string, text: string) => {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedId(id);
      setTimeout(() => setCopiedId(null), 1800);
    });
  }, []);

  const handleExportTranscript = useCallback(() => {
    if (!activeSession) return;
    const lines = [
      `AgriBot Consultation Transcript — ${activeSession.title}`,
      `Farm: ${settings.farmName} (${settings.locationName})`,
      `Specialty: ${activeSession.specialty}`,
      `Exported: ${new Date().toLocaleString()}`,
      "",
      ...activeSession.messages.map(
        (m) =>
          `[${m.role === "user" ? "Grower" : "AgriBot"} - ${new Date(
            m.timestamp
          ).toLocaleTimeString()}]\n${m.text}\n`
      ),
    ];
    const blob = new Blob([lines.join("\n")], {
      type: "text/plain;charset=utf-8;",
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `agribot-consultation-${new Date()
      .toISOString()
      .slice(0, 10)}.txt`;
    link.click();
    URL.revokeObjectURL(url);
  }, [activeSession, settings.farmName, settings.locationName]);

  const inputIsRtl = hasRtlScript(input);

  return (
    <div className="flex flex-col min-h-[580px] lg:h-[calc(100vh-7.5rem)] space-y-4">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 shrink-0">
        <div>
          <h1 className="text-2xl font-display font-bold text-slate-900 dark:text-slate-100">
            AgriBot — AI Agriculture Consultant
          </h1>
          <p className="text-xs sm:text-sm text-slate-600 dark:text-slate-300 mt-0.5">
            Connected to {crops.length} crop blocks · {reports.length} pathology
            reports · Live weather ({settings.locationName})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* Smart Speed / Depth Routing Mode */}
          <div
            className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 rounded-lg"
            title="Response speed mode (Auto routes simple queries to Fast and complex analysis to Detailed)"
          >
            {RESPONSE_MODES.map((m) => (
              <button
                key={m.value}
                type="button"
                onClick={() => setResponseMode(m.value)}
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                  responseMode === m.value
                    ? "bg-emerald-700 text-white shadow-xs"
                    : "text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {m.label}
              </button>
            ))}
          </div>

          {/* Explanation Depth Toggle */}
          <div className="flex items-center gap-1 p-1 bg-slate-100 dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 rounded-lg">
            <button
              type="button"
              onClick={() => setDepthMode("practical")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                depthMode === "practical"
                  ? "bg-white dark:bg-[#18261E] text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Practical Guide
            </button>
            <button
              type="button"
              onClick={() => setDepthMode("scientific")}
              className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                depthMode === "scientific"
                  ? "bg-white dark:bg-[#18261E] text-slate-900 dark:text-slate-100 shadow-xs"
                  : "text-slate-500 dark:text-slate-400"
              }`}
            >
              Scientific Detail
            </button>
          </div>

          <button
            type="button"
            onClick={() => setShowPerfPanel((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-medium whitespace-nowrap transition-colors ${
              showPerfPanel
                ? "border-emerald-700 bg-emerald-50 dark:bg-emerald-950/50 text-emerald-800 dark:text-emerald-300"
                : "border-slate-200 dark:border-emerald-900/70 bg-white dark:bg-[#111A15] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40"
            }`}
          >
            <Activity className="h-3.5 w-3.5" />
            Metrics
          </button>

          <button
            type="button"
            onClick={handleExportTranscript}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-900/70 bg-white dark:bg-[#111A15] text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-emerald-950/40 whitespace-nowrap"
          >
            <Download className="h-3.5 w-3.5" />
            Export Notes
          </button>

          <button
            type="button"
            onClick={() => onCreateSession()}
            disabled={isStreaming}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium whitespace-nowrap disabled:opacity-50"
          >
            <MessageSquarePlus className="h-3.5 w-3.5" />
            New Consultation
          </button>
        </div>
      </div>

      {showPerfPanel && (
        <div className="px-4 py-2.5 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-wrap items-center gap-x-6 gap-y-1.5 text-xs shrink-0">
          <div>
            <span className="text-slate-500 dark:text-slate-400">Avg TTFT: </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {perfSummary.count > 0 ? formatSec(perfSummary.avgTtftMs) : "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Avg Total: </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {perfSummary.count > 0 ? formatSec(perfSummary.avgTotalMs) : "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Last Prompt: </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {perfSummary.lastMetrics?.promptChars
                ? `${perfSummary.lastMetrics.promptChars} chars`
                : "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Image Prep: </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {sessionTelemetry.lastImageMs !== null
                ? `${sessionTelemetry.lastImageMs} ms`
                : "—"}
            </span>
          </div>
          <div>
            <span className="text-slate-500 dark:text-slate-400">Requests / Failed / Stopped: </span>
            <span className="font-mono tabular-nums font-semibold text-slate-900 dark:text-slate-100">
              {sessionTelemetry.requests} / {sessionTelemetry.failures} /{" "}
              {sessionTelemetry.aborted}
            </span>
          </div>
        </div>
      )}

      {aiConfigured === false && (
        <div className="p-3.5 rounded-xl bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200 flex items-center gap-2.5 shrink-0">
          <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
          <span>
            AgriBot requires GEMINI_API_KEY configured in Settings &gt; Secrets.
          </span>
        </div>
      )}

      {/* Main Split: Session History + Active Chat */}
      <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 gap-4">
        <SessionSidebar
          sessions={sessions}
          activeSessionId={activeSession?.id ?? ""}
          streamingSessionId={activeStream?.sessionId ?? null}
          onSelectSession={onSelectSession}
          onDeleteSession={onDeleteSession}
        />

        {/* Active Chat Pane */}
        <div className="lg:col-span-9 min-h-0 rounded-xl bg-white dark:bg-[#111A15] border border-slate-200 dark:border-emerald-950/70 flex flex-col overflow-hidden">
          {/* Specialty Focus Bar */}
          <div className="px-4 py-2.5 border-b border-slate-200 dark:border-emerald-950/70 flex items-center gap-1.5 overflow-x-auto bg-slate-50/60 dark:bg-[#0B120E]/60">
            <span className="text-[11px] font-medium text-slate-500 dark:text-slate-400 mr-1 whitespace-nowrap">
              Focus:
            </span>
            {SPECIALTIES.map((spec) => (
              <button
                key={spec}
                type="button"
                onClick={() =>
                  activeSession &&
                  onUpdateSessionSpecialty(activeSession.id, spec)
                }
                className={`px-2.5 py-1 rounded-md text-xs font-medium transition-colors whitespace-nowrap shrink-0 ${
                  activeSession?.specialty === spec
                    ? "bg-emerald-700 text-white"
                    : "text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-emerald-950/50"
                }`}
              >
                {spec}
              </button>
            ))}
          </div>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
            {messages.map((msg) => (
              <MessageItem
                key={msg.id}
                msg={msg}
                isCopied={copiedId === msg.id}
                onCopy={handleCopyMessage}
                onRetry={handleRetryFailed}
                canRetry={Boolean(retryMap[msg.id]) && !isStreaming}
              />
            ))}

            {/* Isolated Streaming Message Bubble (no full-app re-render per token) */}
            {isStreamingActiveSession && activeStream && (
              <div className="flex items-start gap-3 justify-start">
                <span className="h-8 w-8 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0 mt-0.5">
                  <Bot className="h-4 w-4" />
                </span>
                <div className="max-w-[88%] sm:max-w-[78%] min-w-0 space-y-1">
                  <div className="rounded-xl px-3.5 sm:px-4 py-3 bg-slate-50 dark:bg-[#0B120E] border border-slate-200 dark:border-emerald-950/70 text-slate-800 dark:text-slate-200 break-words overflow-hidden">
                    {activeStream.text ? (
                      <FormattedMessageText text={activeStream.text} />
                    ) : (
                      <span className="inline-flex items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        Streaming {activeStream.modeUsed} response...
                      </span>
                    )}
                  </div>
                  <div className="px-1 text-[11px] font-mono tabular-nums text-slate-400">
                    mode: {activeStream.modeUsed}
                    {activeStream.firstTokenMs !== null
                      ? ` · TTFT ${formatSec(activeStream.firstTokenMs)}`
                      : ""}
                  </div>
                </div>
              </div>
            )}

            <div ref={bottomRef} />
          </div>

          {/* Starter Agronomy Prompts */}
          <div className="px-4 py-2 border-t border-slate-100 dark:border-emerald-950/60 bg-slate-50/50 dark:bg-[#0B120E]/50 flex items-center gap-2 overflow-x-auto">
            {STARTER_PROMPTS.map((item) => (
              <button
                key={item.label}
                type="button"
                disabled={isStreaming}
                onClick={() => {
                  if (activeSession) {
                    onUpdateSessionSpecialty(activeSession.id, item.specialty);
                  }
                  void sendMessage(item.prompt, item.specialty);
                }}
                className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-white dark:bg-[#111A15] text-xs font-medium text-slate-700 dark:text-slate-300 hover:border-emerald-600 whitespace-nowrap shrink-0 disabled:opacity-50"
              >
                {item.label}
              </button>
            ))}
          </div>

          {error && (
            <div className="px-4 py-2 bg-red-50 dark:bg-red-950/40 border-t border-red-200 dark:border-red-900 text-xs text-red-700 dark:text-red-300 flex items-center justify-between gap-2">
              <span>{error}</span>
              <button
                type="button"
                onClick={() => setError(null)}
                aria-label="Dismiss error"
                className="p-0.5 rounded hover:bg-red-100 dark:hover:bg-red-900/40"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Pending Image Attachment Preview */}
          {attachment && (
            <div className="px-4 py-2 border-t border-slate-100 dark:border-emerald-950/60 flex items-center justify-between bg-emerald-50/50 dark:bg-emerald-950/30">
              <div className="flex items-center gap-2.5 min-w-0">
                <img
                  src={attachment.dataUrl}
                  alt={attachment.name}
                  className="h-10 w-10 rounded object-cover border border-slate-200 dark:border-emerald-900"
                />
                <div className="min-w-0">
                  <p className="text-xs font-medium text-slate-700 dark:text-slate-200 truncate">
                    Vision Mode · {attachment.name}
                  </p>
                  {attachment.compressedBytes && (
                    <p className="text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                      {attachment.width && attachment.height
                        ? `${attachment.width}×${attachment.height} · `
                        : ""}
                      {formatBytesShort(attachment.compressedBytes)}
                      {attachment.originalBytes &&
                      attachment.originalBytes > attachment.compressedBytes
                        ? ` (from ${formatBytesShort(attachment.originalBytes)})`
                        : ""}
                      {attachment.processingMs !== undefined
                        ? ` · ${attachment.processingMs} ms`
                        : ""}
                    </p>
                  )}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setAttachment(null)}
                aria-label="Remove attached photo"
                className="p-1 rounded text-slate-500 hover:text-slate-900 dark:hover:text-slate-100"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          )}

          {/* Composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="p-3 sm:p-4 border-t border-slate-200 dark:border-emerald-950/70 flex items-center gap-2"
          >
            <input
              ref={fileInputRef}
              type="file"
              accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
              onChange={(e) => {
                const file = e.target.files?.[0];
                if (file) void handleAttachFile(file);
                e.target.value = "";
              }}
              className="hidden"
            />
            <button
              type="button"
              disabled={compressingImage || isStreaming}
              onClick={() => fileInputRef.current?.click()}
              title="Attach leaf, soil, or pest photo (auto-compressed)"
              aria-label="Attach plant or soil photo"
              className="p-2.5 rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-600 dark:text-slate-300 hover:border-emerald-600 shrink-0 disabled:opacity-50"
            >
              {compressingImage ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <ImagePlus className="h-4 w-4" />
              )}
            </button>
            <input
              type="text"
              dir={inputIsRtl ? "rtl" : "ltr"}
              value={input}
              onChange={(e) => setInput(e.target.value)}
              placeholder="Ask AgriBot in English, Urdu, Roman Urdu, Sindhi, or attach a crop photo..."
              className={`flex-1 px-3.5 py-2.5 text-sm rounded-lg border border-slate-200 dark:border-emerald-900/60 bg-slate-50 dark:bg-[#0B120E] text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-600/40 ${
                inputIsRtl ? "text-right" : "text-left"
              }`}
            />
            {isStreaming ? (
              <button
                type="button"
                onClick={stopGeneration}
                className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-lg bg-red-600 hover:bg-red-700 text-white text-sm font-medium shrink-0"
              >
                <Square className="h-3.5 w-3.5 fill-current" />
                <span className="hidden sm:inline">Stop</span>
              </button>
            ) : (
              <button
                type="submit"
                disabled={!input.trim() || compressingImage}
                className="inline-flex items-center justify-center gap-2 px-3.5 sm:px-4 py-2.5 min-h-[42px] rounded-lg bg-emerald-700 hover:bg-emerald-800 disabled:opacity-50 text-white text-sm font-medium shrink-0"
              >
                <Send className="h-4 w-4" />
                <span className="hidden sm:inline">Ask AgriBot</span>
              </button>
            )}
          </form>
        </div>
      </div>
    </div>
  );
});
