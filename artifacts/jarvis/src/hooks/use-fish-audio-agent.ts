import { useCallback, useRef, useState } from "react";
import {
  AgentSession,
  FishAgentError,
  type AgentMode,
  type SessionStatus,
  type SessionToken,
  type TranscriptSegment,
} from "@fishaudio/agent-client";

type HudSessionStatus = SessionStatus | "idle";

type FishSessionResponse = {
  error?: string;
};

function upsertTranscriptSegment(
  current: TranscriptSegment[],
  next: TranscriptSegment,
): TranscriptSegment[] {
  const index = current.findIndex((segment) => segment.segmentId === next.segmentId);
  if (index < 0) return [...current, next].slice(-30);
  const updated = current.slice();
  updated[index] = next;
  return updated;
}

function describeFishError(cause: unknown): string {
  if (cause instanceof FishAgentError) {
    if (cause.code === "mic_permission_denied") {
      return "Permita o uso do microfone no navegador para iniciar a conversa.";
    }
    if (cause.code === "insufficient_credit") {
      return "A conta Fish Audio está sem cota para iniciar uma conversa.";
    }
    if (cause.code === "session_expired") {
      return "O token de sessão expirou. Inicie a conversa novamente.";
    }
    if (cause.code === "connection_failed") {
      return "Não foi possível conectar ao agente Fish Audio.";
    }
    return "Fish Audio não conseguiu iniciar a conversa.";
  }
  return cause instanceof Error ? cause.message : "Falha ao iniciar a conversa Fish Audio.";
}

export function useFishAudioAgent() {
  const sessionRef = useRef<AgentSession | null>(null);
  const startingRef = useRef(false);
  const startGenerationRef = useRef(0);
  const startAbortRef = useRef<AbortController | null>(null);
  const typedMessageSequence = useRef(0);
  const [status, setStatus] = useState<HudSessionStatus>("idle");
  const [mode, setMode] = useState<AgentMode>("listening");
  const [transcript, setTranscript] = useState<TranscriptSegment[]>([]);
  const [error, setError] = useState<string | null>(null);

  const start = useCallback(async () => {
    if (startingRef.current || sessionRef.current) return;
    startingRef.current = true;
    const generation = ++startGenerationRef.current;
    const controller = new AbortController();
    startAbortRef.current = controller;
    setStatus("connecting");
    setMode("listening");
    setTranscript([]);
    setError(null);

    try {
      const response = await fetch("/api/jarvis/voice-session", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: "{}",
        signal: controller.signal,
      });
      const payload = await response.json().catch(() => ({})) as FishSessionResponse;
      if (generation !== startGenerationRef.current) return;
      if (!response.ok) {
        throw new Error(
          typeof payload.error === "string"
            ? payload.error
            : "O servidor não conseguiu iniciar a sessão de voz.",
        );
      }

      const session = await AgentSession.start({
        sessionToken: payload as SessionToken,
        callbacks: {
          onStatusChange: (nextStatus) => {
            if (generation === startGenerationRef.current) setStatus(nextStatus);
          },
          onModeChange: (nextMode) => {
            if (generation === startGenerationRef.current) setMode(nextMode);
          },
          onUserTranscript: ({ segmentId, text, final }) => {
            if (generation !== startGenerationRef.current) return;
            setTranscript((current) => upsertTranscriptSegment(current, {
              segmentId,
              role: "user",
              text,
              final,
            }));
          },
          onAgentResponseDelta: ({ segmentId, text }) => {
            if (generation !== startGenerationRef.current) return;
            setTranscript((current) => upsertTranscriptSegment(current, {
              segmentId,
              role: "agent",
              text,
              final: false,
            }));
          },
          onAgentResponse: ({ segmentId, text }) => {
            if (generation !== startGenerationRef.current) return;
            setTranscript((current) => upsertTranscriptSegment(current, {
              segmentId,
              role: "agent",
              text,
              final: true,
            }));
          },
          onError: (sessionError) => {
            if (generation === startGenerationRef.current) setError(describeFishError(sessionError));
          },
          onDisconnect: () => {
            if (generation !== startGenerationRef.current) return;
            sessionRef.current = null;
            setStatus("idle");
            setMode("listening");
          },
        },
      });
      if (generation !== startGenerationRef.current) {
        await session.end().catch(() => undefined);
        return;
      }
      sessionRef.current = session;
      setStatus(session.status);
      setMode(session.mode);
    } catch (cause) {
      if (generation === startGenerationRef.current) {
        sessionRef.current = null;
        setStatus("idle");
        if (!(cause instanceof DOMException && cause.name === "AbortError")) {
          setError(describeFishError(cause));
        }
      }
    } finally {
      if (generation === startGenerationRef.current) {
        startingRef.current = false;
        startAbortRef.current = null;
      }
    }
  }, []);

  const stop = useCallback(async () => {
    startGenerationRef.current += 1;
    startAbortRef.current?.abort();
    startAbortRef.current = null;
    startingRef.current = false;
    const session = sessionRef.current;
    sessionRef.current = null;
    if (session) {
      try {
        await session.end();
      } catch {
        // The UI still returns to standby if the remote hangup cannot be confirmed.
      }
    }
    setStatus("idle");
    setMode("listening");
  }, []);

  const sendText = useCallback((text: string): boolean => {
    const normalized = text.trim();
    const session = sessionRef.current;
    if (!normalized || !session || session.status !== "connected") return false;
    try {
      typedMessageSequence.current += 1;
      setTranscript((current) => upsertTranscriptSegment(current, {
        segmentId: `typed-user-${typedMessageSequence.current}`,
        role: "user",
        text: normalized,
        final: true,
      }));
      session.sendUserMessage(normalized, { audio: true });
      return true;
    } catch (cause) {
      setError(describeFishError(cause));
      return false;
    }
  }, []);

  return {
    start,
    stop,
    sendText,
    status,
    mode,
    transcript,
    error,
    isActive: status !== "idle",
  };
}
