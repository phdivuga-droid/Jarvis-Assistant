import { Router, type IRouter } from "express";
import { eq } from "drizzle-orm";
import { db, agendaEvents } from "@workspace/db";
import { openai } from "@workspace/integrations-openai-ai-server";
import { getOrInitSettings } from "../lib/settings";

const router: IRouter = Router();

// ─── List events ──────────────────────────────────────────────────────────────
router.get("/jarvis/agenda", async (req, res): Promise<void> => {
  try {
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
  if (typeof title !== "string" || typeof date !== "string") {
    res.status(400).json({ error: "Invalid field types" });
    return;
  }
  try {
    const [row] = await db
      .insert(agendaEvents)
      .values({
        title: String(title).slice(0, 200),
        date: String(date),
        startTime: String(startTime),
        endTime: String(endTime),
        type: typeof type === "string" ? type : "meeting",
        description: typeof description === "string" ? description.slice(0, 500) : "",
        color: typeof color === "string" ? color : "#00f3ff",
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
  if (!id || isNaN(id)) { res.status(400).json({ error: "Valid numeric id required" }); return; }
  try {
    await db.delete(agendaEvents).where(eq(agendaEvents.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete agenda event");
    res.status(500).json({ ok: false });
  }
});

// ─── Upcoming events (next N minutes) — for notification polling ──────────────
router.get("/jarvis/agenda/upcoming", async (req, res): Promise<void> => {
  try {
    const withinMinutes = Math.min(Number(req.query["minutes"] ?? 15), 60);
    const now = new Date();
    const todayStr = now.toISOString().slice(0, 10);
    const currentTime = now.toTimeString().slice(0, 5);
    const futureTime = new Date(now.getTime() + withinMinutes * 60_000)
      .toTimeString()
      .slice(0, 5);

    const rows = await db
      .select()
      .from(agendaEvents)
      .where(eq(agendaEvents.date, todayStr));

    const upcoming = rows.filter(
      (e) => e.startTime >= currentTime && e.startTime <= futureTime
    );

    res.json({ ok: true, upcoming });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch upcoming events");
    res.status(500).json({ ok: false, upcoming: [] });
  }
});

// ─── AI suggest blocks based on business memory ───────────────────────────────
router.post("/jarvis/agenda/suggest", async (req, res): Promise<void> => {
  const body = req.body ?? {};
  const weekStart = typeof body.weekStart === "string" ? body.weekStart : "";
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
- Distribua entre segunda e sexta desta semana
- Inclua blocos de foco profundo (9h-12h), reuniões (14h-17h), revisão de métricas (18h)
- Use cores: focus=#00f3ff, meeting=#a855f7, marketing=#f59e0b, strategy=#22c55e, review=#ef4444, break=#6b7280
- Base nas metas do negócio quando disponíveis
- Não sobrescreva eventos existentes`;

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 1500,
      messages: [
        {
          role: "system",
          content:
            "Você é J.A.R.V.I.S., assistente tático. Responda APENAS com JSON válido, sem texto adicional.",
        },
        { role: "user", content: prompt },
      ],
    });

    const raw = completion.choices[0]?.message?.content?.trim() ?? "[]";
    let suggestions: any[] = [];
    try {
      const jsonMatch = raw.match(/\[[\s\S]*\]/);
      suggestions = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
    } catch {
      suggestions = [];
    }

    const inserted = [];
    for (const s of suggestions) {
      if (!s?.title || !s?.date || !s?.startTime || !s?.endTime) continue;
      try {
        const [row] = await db
          .insert(agendaEvents)
          .values({
            title: String(s.title).slice(0, 200),
            date: String(s.date),
            startTime: String(s.startTime),
            endTime: String(s.endTime),
            type: typeof s.type === "string" ? s.type : "focus",
            description: typeof s.description === "string" ? s.description.slice(0, 500) : "",
            color: typeof s.color === "string" ? s.color : "#00f3ff",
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
    res.status(500).json({ ok: false, error: String(err?.message ?? "Unknown error") });
  }
});

export default router;
