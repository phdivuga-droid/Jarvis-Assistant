import { useCallback, useRef, useState } from "react";

export type BriefingState = "idle" | "loading" | "speaking";

interface BriefingData {
  userName: string;
  assistantName: string;
  agentOnline: boolean;
  upcomingEvents: Array<{
    id: number;
    title: string;
    date: string;
    startTime: string;
    endTime: string;
    type: string;
  }>;
  autonomy: {
    enabled: boolean;
    lastRunAt: string | null;
    intervalHours: number;
    webhookConfigured: boolean;
  };
  system: {
    cpu: number;
    memory: number;
    network: number;
    temp: number;
    uptimeSeconds: number;
  };
  health: {
    ok: boolean;
    failedChecks: string[];
  };
}

function formatUptime(seconds: number): string {
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  if (h > 0) return `${h} hora${h > 1 ? "s" : ""} e ${m} minuto${m !== 1 ? "s" : ""}`;
  return `${m} minuto${m !== 1 ? "s" : ""}`;
}

function formatTimeSince(iso: string): string {
  const ms = Date.now() - new Date(iso).getTime();
  const minutes = Math.floor(ms / 60_000);
  const hours = Math.floor(minutes / 60);
  const days = Math.floor(hours / 24);
  if (days > 0) return `${days} dia${days > 1 ? "s" : ""}`;
  if (hours > 0) return `${hours} hora${hours > 1 ? "s" : ""}`;
  return `${minutes} minuto${minutes !== 1 ? "s" : ""}`;
}

function buildScript(data: BriefingData): string {
  const now = new Date();
  const hour = now.getHours();
  const greeting =
    hour < 12 ? "Bom dia" : hour < 18 ? "Boa tarde" : "Boa noite";
  const timeStr = now.toLocaleTimeString("pt-BR", {
    hour: "2-digit",
    minute: "2-digit",
  });
  const todayStr = now.toISOString().slice(0, 10);

  const parts: string[] = [];

  // Opening
  parts.push(
    `${greeting}, ${data.userName}. ${data.assistantName} iniciando briefing tático. ${timeStr} horas.`
  );

  // Agent status
  parts.push(
    data.agentOnline
      ? "Agente local conectado e operacional."
      : "Agente local desconectado. Comandos de PC indisponíveis."
  );

  // Agenda — today
  const todayEvents = data.upcomingEvents.filter((e) => e.date === todayStr);
  if (todayEvents.length === 0) {
    parts.push("Agenda de hoje: nenhum evento registrado.");
  } else {
    parts.push(
      `Agenda de hoje: ${todayEvents.length} evento${todayEvents.length > 1 ? "s" : ""} programado${todayEvents.length > 1 ? "s" : ""}.`
    );
    todayEvents.slice(0, 4).forEach((e) => {
      parts.push(`Às ${e.startTime}: ${e.title}.`);
    });
    if (todayEvents.length > 4) {
      parts.push(`Mais ${todayEvents.length - 4} evento${todayEvents.length - 4 > 1 ? "s" : ""} na agenda.`);
    }
  }

  // Upcoming (next 7 days, excluding today)
  const futureEvents = data.upcomingEvents.filter((e) => e.date > todayStr);
  if (futureEvents.length > 0) {
    parts.push(
      `Próximos 7 dias: ${futureEvents.length} evento${futureEvents.length > 1 ? "s" : ""} agendado${futureEvents.length > 1 ? "s" : ""}.`
    );
  }

  // Autonomy loop
  if (data.autonomy.enabled) {
    if (data.autonomy.lastRunAt) {
      parts.push(
        `Loop autônomo ativo. Último relatório gerado há ${formatTimeSince(data.autonomy.lastRunAt)}.`
      );
    } else {
      parts.push("Loop autônomo ativo. Ainda sem relatórios gerados.");
    }
  } else {
    parts.push("Loop autônomo desativado.");
  }

  // System metrics
  parts.push(
    `Métricas do sistema: C P U em ${data.system.cpu} por cento, ` +
      `memória em ${data.system.memory} por cento, ` +
      `rede em ${data.system.network} por cento, ` +
      `temperatura em ${data.system.temp} graus Celsius. ` +
      `Uptime: ${formatUptime(data.system.uptimeSeconds)}.`
  );

  // Health alerts
  if (!data.health.ok && data.health.failedChecks.length > 0) {
    parts.push(
      `Alerta: ${data.health.failedChecks.length} problema${data.health.failedChecks.length > 1 ? "s" : ""} detectado${data.health.failedChecks.length > 1 ? "s" : ""}. ` +
        data.health.failedChecks.join(". ") +
        "."
    );
  } else {
    parts.push("Todos os sistemas operando nominalmente.");
  }

  // Closing
  parts.push(`Briefing concluído. Aguardando suas ordens, ${data.userName}.`);

  return parts.join(" ");
}

function speakText(
  text: string,
  onStart: () => void,
  onEnd: () => void
): void {
  if (!window.speechSynthesis) {
    onEnd();
    return;
  }
  window.speechSynthesis.cancel();

  const utt = new SpeechSynthesisUtterance(text);
  utt.lang = "pt-BR";
  utt.rate = 1.0;
  utt.pitch = 0.85;
  utt.volume = 1;

  // Prefer a PT-BR voice
  const voices = window.speechSynthesis.getVoices();
  const ptVoice =
    voices.find((v) => v.lang === "pt-BR") ||
    voices.find((v) => v.lang.startsWith("pt")) ||
    voices[0];
  if (ptVoice) utt.voice = ptVoice;

  utt.onstart = onStart;
  utt.onend = onEnd;
  utt.onerror = onEnd;

  window.speechSynthesis.speak(utt);
}

export function useBriefing() {
  const [state, setState] = useState<BriefingState>("idle");
  const [script, setScript] = useState<string>("");
  const abortRef = useRef(false);

  const start = useCallback(async () => {
    if (state === "loading" || state === "speaking") return;
    abortRef.current = false;
    setState("loading");
    setScript("");

    try {
      const res = await fetch("/api/jarvis/briefing");
      if (!res.ok) throw new Error("Briefing API error");
      const data: BriefingData = await res.json();
      if (abortRef.current) { setState("idle"); return; }

      const text = buildScript(data);
      setScript(text);

      speakText(
        text,
        () => { if (!abortRef.current) setState("speaking"); },
        () => setState("idle")
      );
      // transition to speaking is done in onStart callback
    } catch {
      setState("idle");
    }
  }, [state]);

  const cancel = useCallback(() => {
    abortRef.current = true;
    if (window.speechSynthesis) window.speechSynthesis.cancel();
    setState("idle");
    setScript("");
  }, []);

  return { state, script, start, cancel };
}
