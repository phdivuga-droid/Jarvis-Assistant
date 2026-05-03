import { useCallback, useEffect, useState } from "react";

export interface LocalConfig {
  elevenLabsAgentId: string;
  n8nWebhookBase: string;
  n8nWebhookGmail: string;
  n8nWebhookCalendar: string;
  n8nWebhookSearch: string;
  spacebarMic: boolean;
  wakeWordDefault: boolean;
}

const DEFAULTS: LocalConfig = {
  elevenLabsAgentId: "",
  n8nWebhookBase: "https://example.com/webhook/jarvis",
  n8nWebhookGmail: "https://example.com/webhook/gmail",
  n8nWebhookCalendar: "https://example.com/webhook/calendar",
  n8nWebhookSearch: "https://example.com/webhook/search",
  spacebarMic: true,
  wakeWordDefault: false,
};

const KEY = "jarvis:localConfig";

function load(): LocalConfig {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULTS };
    return { ...DEFAULTS, ...JSON.parse(raw) };
  } catch {
    return { ...DEFAULTS };
  }
}

function save(cfg: LocalConfig) {
  try {
    localStorage.setItem(KEY, JSON.stringify(cfg));
  } catch {
    // ignore
  }
}

export function useLocalConfig() {
  const [config, setConfigState] = useState<LocalConfig>(load);

  const setConfig = useCallback((patch: Partial<LocalConfig>) => {
    setConfigState((prev) => {
      const next = { ...prev, ...patch };
      save(next);
      return next;
    });
  }, []);

  const resetConfig = useCallback(() => {
    save({ ...DEFAULTS });
    setConfigState({ ...DEFAULTS });
  }, []);

  return { config, setConfig, resetConfig };
}
