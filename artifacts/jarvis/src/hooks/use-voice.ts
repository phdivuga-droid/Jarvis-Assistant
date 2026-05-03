import { useCallback, useEffect, useRef, useState } from "react";

type SR = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  start: () => void;
  stop: () => void;
  onresult: ((event: unknown) => void) | null;
  onerror: ((event: { error?: string }) => void) | null;
  onend: (() => void) | null;
};

function getSR(): SR | null {
  if (typeof window === "undefined") return null;
  const w = window as Window & {
    SpeechRecognition?: new () => SR;
    webkitSpeechRecognition?: new () => SR;
  };
  return (w.SpeechRecognition || w.webkitSpeechRecognition || null) ? new (w.SpeechRecognition || w.webkitSpeechRecognition)!() : null;
}

export interface UseVoiceOptions {
  lang?: string;
  onFinal?: (text: string) => void;
}

export function useVoiceRecognition({
  lang = "pt-BR",
  onFinal,
}: UseVoiceOptions = {}) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [interim, setInterim] = useState("");
  const [error, setError] = useState<string | null>(null);
  const recognitionRef = useRef<SR | null>(null);
  const onFinalRef = useRef(onFinal);
  onFinalRef.current = onFinal;

  useEffect(() => {
    const rec = getSR();
    if (!rec) {
      setSupported(false);
      return;
    }
    setSupported(true);
    rec.lang = lang;
    rec.interimResults = true;
    rec.continuous = true;

    rec.onresult = (event: unknown) => {
      const results = (event as { resultIndex: number; results: Array<{ isFinal: boolean; 0?: { transcript?: string } }> }).results;
      let finalText = "";
      let interimText = "";
      for (let i = (event as { resultIndex: number }).resultIndex; i < results.length; i++) {
        const r = results[i];
        const text = r[0]?.transcript ?? "";
        if (r.isFinal) finalText += text;
        else interimText += text;
      }
      if (finalText) {
        setTranscript((prev) => (prev ? `${prev} ${finalText}`.trim() : finalText.trim()));
        onFinalRef.current?.(finalText.trim());
      }
      setInterim(interimText);
    };

    rec.onerror = (event: { error?: string }) => {
      setError(event.error || "speech_error");
    };

    rec.onend = () => {
      setListening(false);
      setInterim("");
    };

    recognitionRef.current = rec;
    return () => {
      try {
        rec.stop();
      } catch {
        // ignore
      }
    };
  }, [lang]);

  const start = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    setError(null);
    setTranscript("");
    setInterim("");
    try {
      rec.start();
      setListening(true);
    } catch (e: any) {
      setError(e?.message || "could_not_start");
    }
  }, []);

  const stop = useCallback(() => {
    const rec = recognitionRef.current;
    if (!rec) return;
    try {
      rec.stop();
    } catch {
      // ignore
    }
    setListening(false);
  }, []);

  return {
    supported,
    listening,
    transcript,
    interim,
    error,
    start,
    stop,
    reset: () => {
      setTranscript("");
      setInterim("");
    },
  };
}

export function useSpeechSynthesis() {
  const [supported, setSupported] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || !window.speechSynthesis) {
      setSupported(false);
      return;
    }
    setSupported(true);
    const load = () => setVoices(window.speechSynthesis.getVoices());
    load();
    window.speechSynthesis.onvoiceschanged = load;
    return () => {
      window.speechSynthesis.onvoiceschanged = null;
    };
  }, []);

  const speak = useCallback(
    (text: string, opts?: { lang?: string; rate?: number; pitch?: number }) => {
      if (!supported || !text.trim()) return;
      window.speechSynthesis.cancel();
      const utt = new SpeechSynthesisUtterance(text);
      const lang = opts?.lang ?? "pt-BR";
      utt.lang = lang;
      utt.rate = opts?.rate ?? 1.05;
      utt.pitch = opts?.pitch ?? 0.85;

      const candidates = voices.filter((v) => v.lang.startsWith(lang.slice(0, 2)));
      const male =
        candidates.find((v) => /male|masc|daniel|google.*pt|luciana|ricardo/i.test(v.name)) ||
        candidates[0];
      if (male) utt.voice = male;

      utt.onstart = () => setSpeaking(true);
      utt.onend = () => setSpeaking(false);
      utt.onerror = () => setSpeaking(false);

      window.speechSynthesis.speak(utt);
    },
    [supported, voices],
  );

  const cancel = useCallback(() => {
    if (!supported) return;
    window.speechSynthesis.cancel();
    setSpeaking(false);
  }, [supported]);

  return { supported, speaking, speak, cancel };
}
