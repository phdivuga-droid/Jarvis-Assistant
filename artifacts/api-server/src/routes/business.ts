import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, jarvisSettings } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { getOrInitSettings } from "../lib/settings";

const router: IRouter = Router();

// ─── GET business memory + autonomy config ───────────────────────────────────
router.get("/jarvis/business-memory", async (req, res): Promise<void> => {
  try {
    const settings = await getOrInitSettings();
    res.json({
      businessMemory: settings.businessMemory,
      autonomyEnabled: settings.autonomyEnabled,
      autonomyIntervalHours: settings.autonomyIntervalHours,
      autonomyWebhook: settings.autonomyWebhook,
      autonomyLastRunAt: settings.autonomyLastRunAt,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch business memory");
    res.status(500).json({ error: "Falha ao buscar memória de negócio." });
  }
});

// ─── PUT business memory ─────────────────────────────────────────────────────
router.put("/jarvis/business-memory", async (req, res): Promise<void> => {
  const { businessMemory } = req.body ?? {};
  if (typeof businessMemory !== "string") {
    res.status(400).json({ error: "businessMemory (string) required." });
    return;
  }
  try {
    await db
      .update(jarvisSettings)
      .set({ businessMemory, updatedAt: new Date() })
      .where(eq(jarvisSettings.id, 1));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to save business memory");
    res.status(500).json({ error: "Falha ao salvar memória de negócio." });
  }
});

// ─── PUT autonomy config ─────────────────────────────────────────────────────
router.put("/jarvis/autonomy/config", async (req, res): Promise<void> => {
  const { autonomyEnabled, autonomyIntervalHours, autonomyWebhook } =
    req.body ?? {};
  const patch: Partial<typeof jarvisSettings.$inferInsert> = {};
  if (typeof autonomyEnabled === "boolean") patch.autonomyEnabled = autonomyEnabled;
  if (typeof autonomyIntervalHours === "number")
    patch.autonomyIntervalHours = autonomyIntervalHours;
  if (typeof autonomyWebhook === "string") patch.autonomyWebhook = autonomyWebhook;
  patch.updatedAt = new Date();
  try {
    await db.update(jarvisSettings).set(patch).where(eq(jarvisSettings.id, 1));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to save autonomy config");
    res.status(500).json({ error: "Falha ao salvar configuração de autonomia." });
  }
});

// ─── POST autonomy/run — generate + dispatch report ─────────────────────────
export async function runAutonomyReport(manual = false): Promise<string> {
  const settings = await getOrInitSettings();

  if (!settings.autonomyEnabled && !manual) return "Autonomia desativada.";

  const businessCtx = settings.businessMemory?.trim() || "";
  const userName = settings.userName || "Senhor";

  const prompt = businessCtx
    ? `Você tem acesso à seguinte memória de negócio do ${userName}:\n\n${businessCtx}\n\nGere um relatório executivo tático em português com:
- Sumário do estado atual do negócio
- Progresso estimado em relação às metas
- 3 ações prioritárias recomendadas para as próximas 24h
- Alertas ou riscos detectados
Seja direto, sem emojis, formato markdown limpo com cabeçalhos em negrito.`
    : `Gere um relatório de status operacional geral do Jarvis para ${userName}: uptime, módulos ativos, recomendações táticas do dia. Sem emojis, markdown limpo.`;

  const completion = await openai.chat.completions.create({
    model: "gpt-5.4",
    max_completion_tokens: 2000,
    messages: [
      {
        role: "system",
        content: `Você é ${settings.assistantName || "Jarvis"}, a IA tática de ${userName}. Responda em português, sem emojis.`,
      },
      { role: "user", content: prompt },
    ],
  });

  const report =
    completion.choices[0]?.message?.content?.trim() ||
    "Relatório indisponível.";

  // Dispatch to webhook if configured
  const webhook = settings.autonomyWebhook?.trim();
  if (webhook) {
    try {
      await fetch(webhook, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "autonomy_report",
          user: userName,
          timestamp: new Date().toISOString(),
          report,
        }),
      });
    } catch {
      // webhook dispatch failure is non-fatal
    }
  }

  // Record last run time
  await db
    .update(jarvisSettings)
    .set({ autonomyLastRunAt: new Date() })
    .where(eq(jarvisSettings.id, 1));

  return report;
}

router.post("/jarvis/autonomy/run", async (req, res): Promise<void> => {
  try {
    const report = await runAutonomyReport(true);
    res.json({ ok: true, report });
  } catch (err: any) {
    req.log.error({ err }, "Autonomy run failed");
    res
      .status(500)
      .json({ ok: false, report: "Falha na execução autônoma.", error: err.message });
  }
});

export default router;
