import { useCallback, useRef, useState } from "react";

export type VisionMode = "screen" | "camera" | "off";

export interface VisionAnalysis {
  description: string;
  timestamp: string;
}

export function useVision() {
  const [mode, setMode] = useState<VisionMode>("off");
  const [lastAnalysis, setLastAnalysis] = useState<VisionAnalysis | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const stopStream = useCallback(() => {
    if (intervalRef.current) {
      clearInterval(intervalRef.current);
      intervalRef.current = null;
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setMode("off");
  }, []);

  const captureFrame = useCallback((): string | null => {
    const video = videoRef.current;
    if (!video || !video.videoWidth) return null;

    const canvas = canvasRef.current || document.createElement("canvas");
    canvasRef.current = canvas;
    canvas.width = Math.min(video.videoWidth, 1280);
    canvas.height = Math.round((canvas.width / video.videoWidth) * video.videoHeight);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    return canvas.toDataURL("image/jpeg", 0.7).split(",")[1] ?? null;
  }, []);

  const analyzeFrame = useCallback(
    async (prompt?: string): Promise<string | undefined> => {
      const frame = captureFrame();
      if (!frame) return undefined;

      setAnalyzing(true);
      try {
        const res = await fetch("/api/jarvis/vision", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imageBase64: frame, prompt }),
        });
        if (!res.ok) throw new Error("Vision analysis failed");
        const data = await res.json();
        setLastAnalysis({
          description: data.description,
          timestamp: new Date().toISOString(),
        });
        setError(null);
        return data.description as string;
      } catch (e: any) {
        setError(e?.message || "Vision error");
        return undefined;
      } finally {
        setAnalyzing(false);
      }
    },
    [captureFrame],
  );

  const startScreen = useCallback(async () => {
    try {
      stopStream();
      const stream = await (navigator.mediaDevices as any).getDisplayMedia({
        video: { frameRate: 5, width: { ideal: 1280 } },
        audio: false,
      });
      streamRef.current = stream;

      const video = document.createElement("video");
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play().catch(() => {});
      videoRef.current = video;

      stream.getVideoTracks()[0].onended = stopStream;
      setMode("screen");
      setError(null);

      intervalRef.current = setInterval(() => {
        analyzeFrame("Você está vendo a tela do usuário. Descreva brevemente o que está acontecendo.");
      }, 12000);
    } catch (e: any) {
      setError(e?.message || "Could not access screen");
      stopStream();
    }
  }, [stopStream, analyzeFrame]);

  const startCamera = useCallback(async () => {
    try {
      stopStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, frameRate: { max: 10 } },
        audio: false,
      });
      streamRef.current = stream;

      const video = document.createElement("video");
      video.autoplay = true;
      video.muted = true;
      video.playsInline = true;
      video.srcObject = stream;
      await video.play().catch(() => {});
      videoRef.current = video;

      setMode("camera");
      setError(null);

      intervalRef.current = setInterval(() => {
        analyzeFrame("Você está vendo a câmera do usuário. O que você observa? Seja conciso.");
      }, 8000);
    } catch (e: any) {
      setError(e?.message || "Could not access camera");
      stopStream();
    }
  }, [stopStream, analyzeFrame]);

  const snapshot = useCallback(
    (prompt?: string) => analyzeFrame(prompt),
    [analyzeFrame],
  );

  return {
    mode,
    lastAnalysis,
    analyzing,
    error,
    startScreen,
    startCamera,
    stop: stopStream,
    snapshot,
    videoRef,
  };
}
