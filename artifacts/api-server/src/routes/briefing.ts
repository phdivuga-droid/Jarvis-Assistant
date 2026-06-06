import { Router, type IRouter } from "express";
import { desc, eq } from "drizzle-orm";
import { db, agendaEvents, agentHeartbeats, jarvisSettings } from "@workspace/db";
import { simulatedMetrics, uptimeSeconds } from "../lib/hud";
import { getOrInitSettings } from "../lib/settings";

const router: IRouter = Router();

const HEARTBEAT_TIMEOUT_MS = 30_000;

router.get("/jarvis/briefing", async (req, res): Promise<void> => {
  try {
    const settings = await getOrInitSettings();
    const metrics = simulatedMetrics();
    const uptime = uptimeSeconds();

    // Agent online status
    const [hb] = await db
      .select()
      .from(agentHeartbeats)
      .orderBy(desc(agentHeartbeats.lastSeen))
      .limit(1);
    const agentOnline =
      !!hb && Date.now() - new Date(hb.lastSeen).getTime() < HEARTBEAT_TIMEOUT_MS;

    // Today's and next 7 days events
    const todayStr = new Date().toISOString().slice(0, 10);
    const weekLater = new Date(Date.now() + 7 * 86_400_000).toISOString().slice(0, 10);
    const allEvents = await db
      .select()
      .from(agendaEvents)
      .orderBy(agendaEvents.date, agendaEvents.startTime);
    const upcomingEvents = allEvents.filter(
      (e) => e.date >= todayStr && e.date <= weekLater
    );

    // System health quick summary (just DB + autonomy checks for speed)
    const dbOk = true; // we already successfully ran queries
    const autonomyOk = settings.autonomyEnabled ?? false;
    const memoryOk = !!(settings.businessMemory?.trim());
    const healthOk = dbOk && autonomyOk && memoryOk;
    const failedChecks: string[] = [];
    if (!autonomyOk) failedChecks.push("Loop de Autonomia desativado");
    if (!memoryOk) failedChecks.push("Memória de Negócio não configurada");
    if (!agentOnline) failedChecks.push("Agente local offline");

    res.json({
      ok: true,
      userName: settings.userName || "Senhor",
      assistantName: settings.assistantName || "J.A.R.V.I.S.",
      agentOnline,
      upcomingEvents,
      autonomy: {
        enabled: settings.autonomyEnabled,
        lastRunAt: settings.autonomyLastRunAt
          ? settings.autonomyLastRunAt.toISOString()
          : null,
        intervalHours: settings.autonomyIntervalHours,
        webhookConfigured: !!settings.autonomyWebhook?.trim(),
      },
      system: {
        cpu: metrics.cpuLoad,
        memory: metrics.memoryLoad,
        network: metrics.networkLoad,
        temp: metrics.coreTemp,
        uptimeSeconds: uptime,
      },
      health: {
        ok: healthOk,
        failedChecks,
      },
    });
  } catch (err) {
    req.log.error({ err }, "Briefing endpoint failed");
    res.status(500).json({ ok: false, error: "Briefing indisponível." });
  }
});

export default router;
