import { useEffect, useRef, useCallback, useState } from "react";

export interface HudNotification {
  id: string;
  type: "agenda" | "autonomy";
  title: string;
  body: string;
  at: number;
}

function playTacticalBeep(type: "agenda" | "autonomy") {
  try {
    const ctx = new (window.AudioContext || (window as any).webkitAudioContext)();
    const gain = ctx.createGain();
    gain.connect(ctx.destination);

    const sequences =
      type === "agenda"
        ? [
            { freq: 880, start: 0, dur: 0.08 },
            { freq: 1100, start: 0.1, dur: 0.08 },
            { freq: 1320, start: 0.2, dur: 0.15 },
          ]
        : [
            { freq: 660, start: 0, dur: 0.12 },
            { freq: 880, start: 0.15, dur: 0.12 },
            { freq: 660, start: 0.3, dur: 0.08 },
            { freq: 880, start: 0.4, dur: 0.2 },
          ];

    sequences.forEach(({ freq, start, dur }) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.connect(g);
      g.connect(ctx.destination);
      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, ctx.currentTime + start);
      g.gain.setValueAtTime(0, ctx.currentTime + start);
      g.gain.linearRampToValueAtTime(0.18, ctx.currentTime + start + 0.01);
      g.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + start + dur);
      osc.start(ctx.currentTime + start);
      osc.stop(ctx.currentTime + start + dur + 0.05);
    });

    setTimeout(() => ctx.close(), 1500);
  } catch {
    // AudioContext not available — silent fallback
  }
}

const AGENDA_POLL_MS = 30_000;
const AUTONOMY_POLL_MS = 60_000;
const DISMISS_AFTER_MS = 8_000;

export function useHudNotifications() {
  const [notifications, setNotifications] = useState<HudNotification[]>([]);
  const seenAgendaIds = useRef<Set<string>>(new Set());
  const lastAutonomyRun = useRef<string | null>(null);
  const initialized = useRef(false);

  const dismiss = useCallback((id: string) => {
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  }, []);

  const push = useCallback(
    (notif: Omit<HudNotification, "at">) => {
      const full: HudNotification = { ...notif, at: Date.now() };
      setNotifications((prev) => [full, ...prev].slice(0, 5));
      playTacticalBeep(notif.type);
      setTimeout(() => dismiss(full.id), DISMISS_AFTER_MS);
    },
    [dismiss]
  );

  // Agenda upcoming events poll
  const pollAgenda = useCallback(async () => {
    try {
      const res = await fetch("/api/jarvis/agenda/upcoming?minutes=15");
      if (!res.ok) return;
      const data = await res.json();
      const upcoming: any[] = data.upcoming ?? [];
      for (const ev of upcoming) {
        const key = `agenda-${ev.id}-${ev.date}-${ev.startTime}`;
        if (seenAgendaIds.current.has(key)) continue;
        seenAgendaIds.current.add(key);
        if (!initialized.current) continue; // skip on first poll to avoid spam
        push({
          id: key,
          type: "agenda",
          title: `Evento em breve — ${ev.startTime}`,
          body: ev.title,
        });
      }
    } catch {
      // network error — silent
    }
  }, [push]);

  // Autonomy last run poll
  const pollAutonomy = useCallback(async () => {
    try {
      const res = await fetch("/api/jarvis/business-memory");
      if (!res.ok) return;
      const data = await res.json();
      const runAt: string | null = data.autonomyLastRunAt ?? null;
      if (!runAt) return;
      if (lastAutonomyRun.current === null) {
        lastAutonomyRun.current = runAt;
        return;
      }
      if (runAt !== lastAutonomyRun.current) {
        lastAutonomyRun.current = runAt;
        push({
          id: `autonomy-${runAt}`,
          type: "autonomy",
          title: "Relatorio Autonomo Gerado",
          body: "Novo relatorio tatico disponivel em Memoria de Negocio.",
        });
      }
    } catch {
      // silent
    }
  }, [push]);

  useEffect(() => {
    // Initial poll without notifications (baseline)
    pollAgenda().then(() => {
      pollAutonomy().then(() => {
        initialized.current = true;
      });
    });

    const agendaTimer = setInterval(pollAgenda, AGENDA_POLL_MS);
    const autonomyTimer = setInterval(pollAutonomy, AUTONOMY_POLL_MS);

    return () => {
      clearInterval(agendaTimer);
      clearInterval(autonomyTimer);
    };
  }, [pollAgenda, pollAutonomy]);

  return { notifications, dismiss };
}
