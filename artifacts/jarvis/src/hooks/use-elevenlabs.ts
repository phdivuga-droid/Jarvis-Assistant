import { useCallback, useRef, useState } from "react";

export interface UseElevenLabsOptions {
  voiceId?: string;
  modelId?: string;
}

export function useElevenLabsTts({ voiceId, modelId = "eleven_turbo_v2" }: UseElevenLabsOptions = {}) {
  const [speaking, setSpeaking] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);

  const cancel = useCallback(() => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current = null;
    }
    if (urlRef.current) {
      URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    }
    setSpeaking(false);
    setLoading(false);
  }, []);

  const speak = useCallback(
    async (text: string) => {
      if (!text.trim()) return;
      cancel();

      setLoading(true);
      setError(null);

      try {
        const res = await fetch("/api/jarvis/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, voiceId, modelId }),
        });

        if (!res.ok) {
          const err = await res.text();
          throw new Error(err || "TTS request failed");
        }

        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        urlRef.current = url;

        const audio = new Audio(url);
        audioRef.current = audio;

        audio.onplay = () => {
          setLoading(false);
          setSpeaking(true);
        };
        audio.onended = () => {
          setSpeaking(false);
          URL.revokeObjectURL(url);
          urlRef.current = null;
        };
        audio.onerror = () => {
          setSpeaking(false);
          setLoading(false);
          setError("Audio playback failed");
        };

        await audio.play();
      } catch (e: any) {
        setLoading(false);
        setSpeaking(false);
        setError(e?.message || "TTS failed");
      }
    },
    [cancel, voiceId, modelId],
  );

  return { speak, cancel, speaking, loading, error };
}
