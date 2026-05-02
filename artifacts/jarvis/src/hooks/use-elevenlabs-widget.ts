import { useEffect, useRef, useState } from "react";

const SCRIPT_ID = "elevenlabs-convai-script";
const WIDGET_TAG = "elevenlabs-convai";

export type ElWidgetState = "idle" | "connecting" | "listening" | "speaking";

interface ElWidgetStatus {
  state: ElWidgetState;
  isCallActive: boolean;
}

export function useElevenLabsWidget(agentId: string | null | undefined): ElWidgetStatus {
  const [state, setState] = useState<ElWidgetState>("idle");
  const [isCallActive, setIsCallActive] = useState(false);
  const widgetRef = useRef<HTMLElement | null>(null);
  const observerRef = useRef<MutationObserver | null>(null);

  useEffect(() => {
    // Remove existing widget
    const existing = document.getElementById("jarvis-el-widget");
    if (existing) {
      existing.remove();
      widgetRef.current = null;
    }
    observerRef.current?.disconnect();
    setState("idle");
    setIsCallActive(false);

    if (!agentId?.trim()) return;

    // Inject script once
    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "https://elevenlabs.io/convai-widget/index.js";
      script.async = true;
      script.type = "text/javascript";
      document.body.appendChild(script);
    }

    // Create widget element
    const widget = document.createElement(WIDGET_TAG) as HTMLElement;
    widget.id = "jarvis-el-widget";
    widget.setAttribute("agent-id", agentId.trim());
    widget.style.position = "fixed";
    widget.style.bottom = "24px";
    widget.style.right = "24px";
    widget.style.zIndex = "9999";
    document.body.appendChild(widget);
    widgetRef.current = widget;

    // --- Event-based detection ---
    // ElevenLabs widget fires custom events on the element
    const onCallStart = () => {
      setIsCallActive(true);
      setState("listening");
    };
    const onCallEnd = () => {
      setIsCallActive(false);
      setState("idle");
    };
    const onAgentStart = () => setState("speaking");
    const onAgentStop = () => setState("listening");
    const onUserStart = () => setState("listening");

    widget.addEventListener("elevenlabs-convai:call-start", onCallStart);
    widget.addEventListener("elevenlabs-convai:call-end", onCallEnd);
    widget.addEventListener("elevenlabs-convai:agent-speaking-start", onAgentStart);
    widget.addEventListener("elevenlabs-convai:agent-speaking-end", onAgentStop);
    widget.addEventListener("elevenlabs-convai:user-speaking-start", onUserStart);

    // Also try generic event names (different versions may use these)
    widget.addEventListener("call-start", onCallStart);
    widget.addEventListener("call-end", onCallEnd);

    // --- MutationObserver fallback ---
    // Watch for attribute changes that indicate state (e.g., data-state, class)
    const obs = new MutationObserver(() => {
      const el = widgetRef.current;
      if (!el) return;

      const dataState = el.getAttribute("data-state") ?? "";
      const classes = el.className ?? "";

      if (dataState.includes("speaking") || classes.includes("speaking")) {
        setState("speaking");
        setIsCallActive(true);
      } else if (dataState.includes("listening") || classes.includes("listening")) {
        setState("listening");
        setIsCallActive(true);
      } else if (dataState.includes("connecting") || classes.includes("connecting")) {
        setState("connecting");
        setIsCallActive(true);
      } else if (dataState.includes("idle") || classes.includes("idle")) {
        setState("idle");
        setIsCallActive(false);
      }
    });

    // Also watch shadow host subtree for changes
    obs.observe(widget, {
      attributes: true,
      childList: true,
      subtree: false,
      attributeFilter: ["data-state", "class", "open", "active"],
    });
    observerRef.current = obs;

    // Poll for shadow DOM state changes (most reliable for web components)
    const pollInterval = setInterval(() => {
      const el = widgetRef.current;
      if (!el) return;
      try {
        const shadow = (el as any).shadowRoot;
        if (!shadow) return;
        const speakingEl = shadow.querySelector("[class*='speaking'], [data-speaking='true'], .agent-speaking");
        const listeningEl = shadow.querySelector("[class*='listening'], [data-listening='true'], .user-speaking");
        const activeEl = shadow.querySelector("[class*='active'], [class*='call'], button[class*='end']");

        if (speakingEl) {
          setState("speaking");
          setIsCallActive(true);
        } else if (listeningEl) {
          setState("listening");
          setIsCallActive(true);
        } else if (activeEl) {
          setIsCallActive(true);
        }
      } catch {
        // shadow DOM not accessible in some browsers
      }
    }, 500);

    return () => {
      widget.removeEventListener("elevenlabs-convai:call-start", onCallStart);
      widget.removeEventListener("elevenlabs-convai:call-end", onCallEnd);
      widget.removeEventListener("elevenlabs-convai:agent-speaking-start", onAgentStart);
      widget.removeEventListener("elevenlabs-convai:agent-speaking-end", onAgentStop);
      widget.removeEventListener("elevenlabs-convai:user-speaking-start", onUserStart);
      widget.removeEventListener("call-start", onCallStart);
      widget.removeEventListener("call-end", onCallEnd);
      obs.disconnect();
      clearInterval(pollInterval);
      const el = document.getElementById("jarvis-el-widget");
      if (el) el.remove();
      widgetRef.current = null;
    };
  }, [agentId]);

  return { state, isCallActive };
}
