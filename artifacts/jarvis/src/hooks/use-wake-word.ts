import { useCallback, useEffect, useRef, useState } from "react";

export interface UseWakeWordOptions {
  wakeWord?: string;
  lang?: string;
  onWake?: () => void;
  enabled?: boolean;
}

export function useWakeWord({
  wakeWord = "jarvis",
  lang = "pt-BR",
  onWake,
  enabled = true,
}: UseWakeWordOptions = {}) {
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState(false);
  const recognitionRef = useRef<{
    start: () => void;
    abort: () => void;
    lang: string;
    interimResults: boolean;
    continuous: boolean;
    onresult: ((event: unknown) => void) | null;
    onerror: (() => void) | null;
    onend: (() => void) | null;
  } | null>(null);
  const onWakeRef = useRef(onWake);
  onWakeRef.current = onWake;
  const restartTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const enabledRef = useRef(enabled);
  enabledRef.current = enabled;

  const startListening = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec || !enabledRef.current) return;
    try {
      rec.start();
    } catch {
      // already started
    }
  }, []);

  useEffect(() => {
    const w = window as Window & {
      SpeechRecognition?: new () => {
        start: () => void;
        abort: () => void;
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((event: unknown) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
      webkitSpeechRecognition?: new () => {
        start: () => void;
        abort: () => void;
        lang: string;
        interimResults: boolean;
        continuous: boolean;
        onresult: ((event: unknown) => void) | null;
        onerror: (() => void) | null;
        onend: (() => void) | null;
      };
    };
    const SR = w.SpeechRecognition || w.webkitSpeechRecognition;
    if (!SR) {
      setSupported(false);
      return;
    }
    setSupported(true);

    const rec = new SR();
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = false;

    rec.onresult = (event: any) => {
      let text = "";
      for (let i = 0; i < event.results.length; i++) {
        text += event.results[i][0]?.transcript ?? "";
      }
      const normalized = text.toLowerCase().trim();
      const trigger = wakeWord.toLowerCase();
      if (normalized.includes(trigger)) {
        setActive(true);
        onWakeRef.current?.();
        setTimeout(() => setActive(false), 1500);
      }
    };

    rec.onerror = () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      restartTimerRef.current = setTimeout(startListening, 1500);
    };

    rec.onend = () => {
      if (enabledRef.current) {
        if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
        restartTimerRef.current = setTimeout(startListening, 300);
      }
    };

    recognitionRef.current = rec;

    if (enabled) {
      setTimeout(startListening, 400);
    }

    return () => {
      if (restartTimerRef.current) clearTimeout(restartTimerRef.current);
      try {
        rec.abort();
      } catch {
        // ignore
      }
    };
  }, [lang, wakeWord]);

  useEffect(() => {
    if (enabled) {
      startListening();
    } else {
      try {
        recognitionRef.current?.abort();
      } catch {
        // ignore
      }
      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
      }
    }
  }, [enabled, startListening]);

  return { supported, active };
}
