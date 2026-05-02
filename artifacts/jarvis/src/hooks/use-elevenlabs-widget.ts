import { useEffect, useRef } from "react";

const SCRIPT_ID = "elevenlabs-convai-script";
const WIDGET_TAG = "elevenlabs-convai";

export function useElevenLabsWidget(agentId: string | null | undefined) {
  const prevAgentIdRef = useRef<string | null>(null);

  useEffect(() => {
    const prev = prevAgentIdRef.current;
    prevAgentIdRef.current = agentId ?? null;

    // Remove existing widget element if agent changed or cleared
    const existingWidget = document.getElementById("jarvis-el-widget");
    if (existingWidget) {
      existingWidget.remove();
    }

    if (!agentId || !agentId.trim()) {
      // Also remove script if no agent
      return;
    }

    // Inject script if not already present
    if (!document.getElementById(SCRIPT_ID)) {
      const script = document.createElement("script");
      script.id = SCRIPT_ID;
      script.src = "https://elevenlabs.io/convai-widget/index.js";
      script.async = true;
      script.type = "text/javascript";
      document.body.appendChild(script);
    }

    // Create the widget element
    const widget = document.createElement(WIDGET_TAG) as HTMLElement;
    widget.id = "jarvis-el-widget";
    widget.setAttribute("agent-id", agentId.trim());

    // Style it to appear in bottom-right as a floating button
    widget.style.position = "fixed";
    widget.style.bottom = "24px";
    widget.style.right = "24px";
    widget.style.zIndex = "9999";

    document.body.appendChild(widget);

    return () => {
      const el = document.getElementById("jarvis-el-widget");
      if (el) el.remove();
    };
  }, [agentId]);
}
