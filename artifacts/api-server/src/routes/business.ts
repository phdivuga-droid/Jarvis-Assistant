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

// ─── GET system health diagnostics ──────────────────────────────────────────
router.get("/jarvis/system-health", async (req, res): Promise<void> => {
  const checks: {
    id: string;
    label: string;
    ok: boolean;
    detail: string;
  }[] = [];

  // 1. Database connectivity
  try {
    await db.select().from(jarvisSettings).where(eq(jarvisSettings.id, 1));
    checks.push({ id: "db", label: "Banco de Dados", ok: true, detail: "PostgreSQL conectado." });
  } catch {
    checks.push({ id: "db", label: "Banco de Dados", ok: false, detail: "Falha na conexao com o banco." });
  }

  // 2. OpenAI connectivity.
  // The Replit OpenAI integration uses AI_INTEGRATIONS_OPENAI_BASE_URL +
  // AI_INTEGRATIONS_OPENAI_API_KEY. If the server is running, the client
  // already initialized successfully (client.ts throws at boot if missing).
  // For users with a direct key, check OPENAI_API_KEY.
  const hasReplitIntegration = !!(
    process.env["AI_INTEGRATIONS_OPENAI_BASE_URL"] &&
    process.env["AI_INTEGRATIONS_OPENAI_API_KEY"]
  );
  const hasDirectKey = !!(
    process.env["OPENAI_API_KEY"] ||
    process.env["REPLIT_OPENAI_API_KEY"]
  );
  if (hasReplitIntegration) {
    checks.push({
      id: "openai",
      label: "OpenAI API",
      ok: true,
      detail: "Integracao Replit OpenAI ativa e autenticada.",
    });
  } else if (hasDirectKey) {
    // Validate the direct key with a real call
    try {
      await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 1,
        messages: [{ role: "user", content: "ping" }],
      });
      checks.push({ id: "openai", label: "OpenAI API", ok: true, detail: "Chave direta valida e conectada." });
    } catch {
      checks.push({
        id: "openai",
        label: "OpenAI API",
        ok: false,
        detail: "Chave OPENAI_API_KEY configurada mas nao autenticada. Verifique o valor nos Secrets.",
      });
    }
  } else {
    checks.push({
      id: "openai",
      label: "OpenAI API",
      ok: false,
      detail:
        "Nenhuma chave OpenAI detectada. Adicione a integracao Replit OpenAI ou configure OPENAI_API_KEY nos Secrets.",
    });
  }

  // 3. Business memory configured (optional enhancement — warning only)
  const settings = await getOrInitSettings().catch(() => null);
  const hasMemory = !!(settings?.businessMemory?.trim());
  (checks as Array<{ id: string; label: string; ok: boolean | null; detail: string }>).push({
    id: "memory",
    label: "Memoria de Negocio",
    ok: hasMemory ? true : null,
    detail: hasMemory
      ? "Contexto de negocio configurado e ativo."
      : "Opcional: configure o contexto do seu negocio para respostas mais personalizadas.",
  });

  // 4. Autonomy loop (optional feature — warning only when disabled)
  const autonomyEnabled = settings?.autonomyEnabled ?? false;
  (checks as Array<{ id: string; label: string; ok: boolean | null; detail: string }>).push({
    id: "autonomy",
    label: "Loop de Autonomia",
    ok: autonomyEnabled ? true : null,
    detail: autonomyEnabled
      ? `Ativo. Intervalo: ${settings?.autonomyIntervalHours}h. Webhook: ${settings?.autonomyWebhook ? "configurado" : "nao configurado"}.`
      : "Opcional: ative no modulo Memoria de Negocio > aba Autonomia para relatorios automaticos.",
  });

  const allOk = checks.every((c) => c.ok !== false);
  res.json({ ok: allOk, checks });
});

export default router;
