import { useCallback, useEffect, useRef, useState } from "react";

export type GestureType =
  | "open_hand"    // All 5 fingers extended → activate mic
  | "pinch"        // Thumb + index close together → confirm/click
  | "fist"         // All fingers closed → stop/cancel
  | "peace"        // Index + middle extended → screenshot
  | "thumbs_up"    // Thumb up → acknowledge/confirm
  | "none";

export interface GestureState {
  gesture: GestureType;
  confidence: number;
  active: boolean;
}

interface UseGestureControlOptions {
  enabled: boolean;
  videoElement: HTMLVideoElement | null;
  onGesture?: (gesture: GestureType) => void;
}

// Count extended fingers based on hand landmarks
function classifyGesture(landmarks: Array<{ x: number; y: number; z: number }>): GestureType {
  if (!landmarks || landmarks.length < 21) return "none";

  const tip = (i: number) => landmarks[i];
  const pip = (i: number) => landmarks[i - 2];

  // Finger extension detection: tip.y < pip.y means finger is extended (y is inverted in image coords)
  const thumbExtended = tip(4).x < tip(3).x; // Thumb: compare x axis
  const indexExtended = tip(8).y < pip(8).y;
  const middleExtended = tip(12).y < pip(12).y;
  const ringExtended = tip(16).y < pip(16).y;
  const pinkyExtended = tip(20).y < pip(20).y;

  const extendedCount = [indexExtended, middleExtended, ringExtended, pinkyExtended].filter(Boolean).length;

  // Pinch: thumb tip and index tip very close
  const pinchDist = Math.sqrt(
    Math.pow(tip(4).x - tip(8).x, 2) + Math.pow(tip(4).y - tip(8).y, 2)
  );
  if (pinchDist < 0.06 && !middleExtended) return "pinch";

  // Open hand: all extended
  if (extendedCount >= 4 && thumbExtended) return "open_hand";

  // Fist: none extended
  if (extendedCount === 0 && !thumbExtended) return "fist";

  // Peace: index + middle only
  if (indexExtended && middleExtended && !ringExtended && !pinkyExtended) return "peace";

  // Thumbs up: only thumb extended, others closed
  if (thumbExtended && extendedCount === 0) return "thumbs_up";

  return "none";
}

export function useGestureControl({ enabled, videoElement, onGesture }: UseGestureControlOptions) {
  const [state, setState] = useState<GestureState>({ gesture: "none", confidence: 0, active: false });
  const rafRef = useRef<number | null>(null);
  const handsRef = useRef<any>(null);
  const lastGestureRef = useRef<GestureType>("none");
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const processFrame = useCallback(async () => {
    if (!handsRef.current || !videoElement || videoElement.readyState < 2) {
      if (enabled) rafRef.current = requestAnimationFrame(processFrame);
      return;
    }

    try {
      // Use MediaPipe via the canvas approach
      const canvas = canvasRef.current;
      if (!canvas) {
        if (enabled) rafRef.current = requestAnimationFrame(processFrame);
        return;
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        if (enabled) rafRef.current = requestAnimationFrame(processFrame);
        return;
      }
      canvas.width = videoElement.videoWidth || 320;
      canvas.height = videoElement.videoHeight || 240;
      ctx.drawImage(videoElement, 0, 0);

      const results = await handsRef.current.detect(canvas);

      if (results?.landmarks?.length > 0) {
        const lms = results.landmarks[0] as Array<{ x: number; y: number; z: number }>;
        const gesture = classifyGesture(lms);

        if (gesture !== lastGestureRef.current) {
          if (debounceRef.current) clearTimeout(debounceRef.current);
          debounceRef.current = setTimeout(() => {
            lastGestureRef.current = gesture;
            setState({ gesture, confidence: 0.9, active: gesture !== "none" });
            if (gesture !== "none" && onGesture) onGesture(gesture);
          }, 400);
        }
      } else {
        if (lastGestureRef.current !== "none") {
          lastGestureRef.current = "none";
          setState({ gesture: "none", confidence: 0, active: false });
        }
      }
    } catch {
      // Ignore frame errors
    }

    if (enabled) rafRef.current = requestAnimationFrame(processFrame);
  }, [enabled, videoElement, onGesture]);

  useEffect(() => {
    if (!enabled || !videoElement) return;

    let mounted = true;

    (async () => {
      try {
        const { GestureRecognizer, FilesetResolver } = await import("@mediapipe/tasks-vision");

        const vision = await FilesetResolver.forVisionTasks(
          "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm"
        );

        handsRef.current = await GestureRecognizer.createFromOptions(vision, {
          baseOptions: {
            modelAssetPath:
              "https://storage.googleapis.com/mediapipe-models/gesture_recognizer/gesture_recognizer/float16/1/gesture_recognizer.task",
            delegate: "GPU",
          },
          runningMode: "VIDEO",
          numHands: 1,
        });

        // Create offscreen canvas
        const canvas = document.createElement("canvas");
        canvasRef.current = canvas;

        if (mounted) {
          setState((s) => ({ ...s, active: false }));
          rafRef.current = requestAnimationFrame(processFrame);
        }
      } catch (err) {
        // MediaPipe failed to load — gesture control unavailable
        console.warn("Gesture control unavailable:", err);
      }
    })();

    return () => {
      mounted = false;
      if (rafRef.current) cancelAnimationFrame(rafRef.current);
      if (debounceRef.current) clearTimeout(debounceRef.current);
      handsRef.current = null;
      canvasRef.current = null;
      setState({ gesture: "none", confidence: 0, active: false });
      lastGestureRef.current = "none";
    };
  }, [enabled, videoElement, processFrame]);

  return state;
}

export const GESTURE_LABELS: Record<GestureType, string> = {
  open_hand: "Mão Aberta — Microfone",
  pinch: "Pinça — Confirmar",
  fist: "Punho — Cancelar",
  peace: "V — Screenshot",
  thumbs_up: "Positivo — OK",
  none: "",
};
