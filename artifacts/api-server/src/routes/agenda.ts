import { Router, type IRouter } from "express";
import { desc, gte, lte, and } from "drizzle-orm";
import { db, agendaEvents } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { getOrInitSettings } from "../lib/settings";

const router: IRouter = Router();

// ─── List events (optional date range) ───────────────────────────────────────
router.get("/jarvis/agenda", async (req, res): Promise<void> => {
  try {
    const { from, to } = req.query as { from?: string; to?: string };
    const rows = await db
      .select()
      .from(agendaEvents)
      .orderBy(agendaEvents.date, agendaEvents.startTime);
    res.json({ ok: true, events: rows });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch agenda");
    res.status(500).json({ ok: false, events: [] });
  }
});

// ─── Create event ─────────────────────────────────────────────────────────────
router.post("/jarvis/agenda", async (req, res): Promise<void> => {
  const { title, date, startTime, endTime, type, description, color, isAiSuggestion } =
    req.body ?? {};
  if (!title || !date || !startTime || !endTime) {
    res.status(400).json({ error: "title, date, startTime, endTime required" });
    return;
  }
  try {
    const [row] = await db
      .insert(agendaEvents)
      .values({
        title,
        date,
        startTime,
        endTime,
        type: type ?? "meeting",
        description: description ?? "",
        color: color ?? "#00f3ff",
        isAiSuggestion: isAiSuggestion ? 1 : 0,
      })
      .returning();
    res.json({ ok: true, event: row });
  } catch (err) {
    req.log.error({ err }, "Failed to create agenda event");
    res.status(500).json({ ok: false, error: "Falha ao criar evento." });
  }
});

// ─── Delete event ─────────────────────────────────────────────────────────────
router.delete("/jarvis/agenda/:id", async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  if (!id) { res.status(400).json({ error: "id required" }); return; }
  try {
    const { eq } = await import("drizzle-orm");
    await db.delete(agendaEvents).where(eq(agendaEvents.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete agenda event");
    res.status(500).json({ ok: false });
  }
});

// ─── AI suggest blocks based on business memory ───────────────────────────────
router.post("/jarvis/agenda/suggest", async (req, res): Promise<void> => {
  const { weekStart } = req.body ?? {};
  try {
    const settings = await getOrInitSettings();
    const businessCtx = settings.businessMemory?.trim() || "";
    const userName = settings.userName || "Senhor";

    const existingEvents = await db
      .select()
      .from(agendaEvents)
      .orderBy(agendaEvents.date, agendaEvents.startTime);

    const existingStr =
      existingEvents.length > 0
        ? existingEvents
            .map((e) => `- ${e.date} ${e.startTime}-${e.endTime}: ${e.title} (${e.type})`)
            .join("\n")
        : "Nenhum evento registrado ainda.";

    const prompt = `Crie uma agenda semanal estratégica e detalhada para ${userName} para a semana de ${weekStart || "esta semana"}.
${businessCtx ? `\nContexto do negócio:\n${businessCtx}` : ""}

Eventos já na agenda:\n${existingStr}

Gere EXATAMENTE 8-12 blocos de tempo estratégicos no seguinte formato JSON (array puro, sem texto extra):
[
  {
    "title": "Nome do bloco",
    "date": "YYYY-MM-DD",
    "startTime": "HH:MM",
    "endTime": "HH:MM",
    "type": "focus|meeting|marketing|strategy|review|break",
    "description": "Por que este bloco é importante",
    "color": "#hex"
  }
]

Regras:
- Distribua entre segunda (${weekStart || "hoje"}) e sexta
- Inclua blocos de foco profundo (9h-12h), reuniões (14h-17h), revisão de métricas (18h)
- Use cores: focus=#00f3ff, meeting=#a855f7, marketing=#f59e0b, strategy=#22c55e, review=#ef4444, break=#6b7280
- Base nas metas do negócio quando disponíveis
- Não sobrescreva eventos existentes`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 1500,
      messages: [
        { role: "system", content: "Você é J.A.R.V.I.S., assistente tático. Responda APENAS com JSON válido, sem texto adicional." },
        { role: "user", content: prompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content?.trim() || "[]";
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    const suggestions = jsonMatch ? JSON.parse(jsonMatch[0]) : [];

    const inserted = [];
    for (const s of suggestions) {
      try {
        const [row] = await db
          .insert(agendaEvents)
          .values({
            title: s.title,
            date: s.date,
            startTime: s.startTime,
            endTime: s.endTime,
            type: s.type ?? "focus",
            description: s.description ?? "",
            color: s.color ?? "#00f3ff",
            isAiSuggestion: 1,
          })
          .returning();
        inserted.push(row);
      } catch {
        // skip invalid entries
      }
    }

    res.json({ ok: true, inserted: inserted.length, events: inserted });
  } catch (err: any) {
    req.log.error({ err }, "Agenda suggest failed");
    res.status(500).json({ ok: false, error: err.message });
  }
});

export default router;
