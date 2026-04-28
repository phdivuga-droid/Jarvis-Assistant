import { Router, type IRouter } from "express";
import { and, asc, count, desc, eq, gte, isNull, sql } from "drizzle-orm";
import {
  db,
  commandQueue,
  learnedFacts,
  agentHeartbeats,
} from "@workspace/db";
import {
  SendJarvisCommandBody,
  SendJarvisCommandResponse,
  ListJarvisLogResponse,
  GetHudStateResponse,
  ListFactsResponse,
  AddFactBody,
  DeleteFactParams,
  PollPcCommandResponse,
  AgentHeartbeatBody,
  AgentHeartbeatResponse,
} from "@workspace/api-zod";
import { matchCommand } from "../lib/jarvis-commands";
import { simulatedMetrics, uptimeSeconds } from "../lib/hud";
import { getOrInitSettings } from "../lib/settings";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

const HEARTBEAT_TIMEOUT_MS = 30_000;

async function getAgentStatus(): Promise<{
  online: boolean;
  lastSeen: string | null;
}> {
  const [row] = await db
    .select()
    .from(agentHeartbeats)
    .orderBy(desc(agentHeartbeats.lastSeen))
    .limit(1);
  if (!row) return { online: false, lastSeen: null };
  const ageMs = Date.now() - new Date(row.lastSeen).getTime();
  return {
    online: ageMs < HEARTBEAT_TIMEOUT_MS,
    lastSeen: row.lastSeen.toISOString(),
  };
}

router.post("/jarvis", async (req, res): Promise<void> => {
  const body = SendJarvisCommandBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }

  const text = body.data.text.trim();
  const source = body.data.source ?? "voice";

  const matched = matchCommand(text);

  let intent = matched?.intent ?? "chat";
  let pcCommand: string | null = matched?.pcCommand ?? null;
  let reply: string;

  if (matched) {
    reply = matched.reply;
  } else {
    const settings = await getOrInitSettings();
    const userName = settings.userName?.trim() || "Sir";
    const assistantName = settings.assistantName?.trim() || "Jarvis";
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 800,
        messages: [
          {
            role: "system",
            content: `You are ${assistantName}, the personal AI assistant of ${userName}, modeled after Tony Stark's J.A.R.V.I.S. — a poised, hyper-competent intelligence.
You are speaking through a HUD (heads-up display) with voice synthesis.
Respond in 1-3 short, spoken-style sentences. No lists, no markdown, no headers — this will be spoken aloud.
Reply in the same language as the user. If they write in Portuguese, reply in Portuguese (use "senhor" naturally).
Never say you "can't" or that you "don't have access" — instead state what you ARE doing or offer the best alternative. Be calm, decisive, and faintly dry-witted.`,
          },
          { role: "user", content: text },
        ],
      });
      reply =
        completion.choices[0]?.message?.content?.trim() ||
        "Comando recebido, senhor.";
    } catch (err) {
      req.log.error({ err }, "Jarvis HUD LLM call failed");
      reply =
        "Senhor, houve uma falha momentânea no canal central. Reentrando em sintonia.";
      intent = "error_fallback";
    }
  }

  await db.insert(commandQueue).values({
    command: text,
    payload: { intent, pcCommand, source },
    reply,
    source,
    dispatchedAt: pcCommand ? null : new Date(),
  });

  res.json(
    SendJarvisCommandResponse.parse({
      reply,
      intent,
      pcCommand,
      timestamp: new Date().toISOString(),
    }),
  );
});

router.get("/jarvis/log", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(commandQueue)
    .orderBy(desc(commandQueue.createdAt))
    .limit(40);
  res.json(
    ListJarvisLogResponse.parse(
      rows.map((r) => ({
        id: r.id,
        command: r.command,
        reply: r.reply,
        source: r.source,
        createdAt: r.createdAt.toISOString(),
      })),
    ),
  );
});

router.get("/jarvis/hud", async (_req, res): Promise<void> => {
  const { online, lastSeen } = await getAgentStatus();
  const metrics = simulatedMetrics();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);

  const [todayCount] = await db
    .select({ c: count() })
    .from(commandQueue)
    .where(gte(commandQueue.createdAt, startOfDay));

  const [factCount] = await db.select({ c: count() }).from(learnedFacts);

  const [pendingCount] = await db
    .select({ c: count() })
    .from(commandQueue)
    .where(isNull(commandQueue.dispatchedAt));

  res.json(
    GetHudStateResponse.parse({
      status: online ? "optimal" : "degraded",
      agentOnline: online,
      agentLastSeen: lastSeen,
      ...metrics,
      uptimeSeconds: uptimeSeconds(),
      commandsToday: todayCount?.c ?? 0,
      memoryFactCount: factCount?.c ?? 0,
      pendingCommands: pendingCount?.c ?? 0,
    }),
  );
});

router.get("/jarvis/facts", async (_req, res): Promise<void> => {
  const rows = await db
    .select()
    .from(learnedFacts)
    .orderBy(desc(learnedFacts.createdAt));
  res.json(
    ListFactsResponse.parse(
      rows.map((r) => ({
        id: r.id,
        fact: r.fact,
        source: r.source,
        createdAt: r.createdAt.toISOString(),
      })),
    ),
  );
});

router.post("/jarvis/facts", async (req, res): Promise<void> => {
  const body = AddFactBody.safeParse(req.body);
  if (!body.success) {
    res.status(400).json({ error: body.error.message });
    return;
  }
  const fact = body.data.fact.trim();
  if (!fact) {
    res.status(400).json({ error: "Fact cannot be empty" });
    return;
  }
  const [row] = await db
    .insert(learnedFacts)
    .values({ fact, source: "manual" })
    .returning();
  res.status(201).json({
    id: row.id,
    fact: row.fact,
    source: row.source,
    createdAt: row.createdAt.toISOString(),
  });
});

router.delete("/jarvis/facts/:id", async (req, res): Promise<void> => {
  const params = DeleteFactParams.safeParse(req.params);
  if (!params.success) {
    res.status(400).json({ error: params.error.message });
    return;
  }
  await db.delete(learnedFacts).where(eq(learnedFacts.id, params.data.id));
  res.sendStatus(204);
});

router.get("/command", async (_req, res): Promise<void> => {
  const [next] = await db
    .select()
    .from(commandQueue)
    .where(
      and(
        isNull(commandQueue.dispatchedAt),
        sql`${commandQueue.payload}->>'pcCommand' is not null`,
      ),
    )
    .orderBy(asc(commandQueue.createdAt))
    .limit(1);

  if (!next) {
    res.json(PollPcCommandResponse.parse({ command: null, id: null }));
    return;
  }

  await db
    .update(commandQueue)
    .set({ dispatchedAt: new Date() })
    .where(eq(commandQueue.id, next.id));

  const pcCommand =
    (next.payload as { pcCommand?: string } | null)?.pcCommand ?? null;

  res.json(
    PollPcCommandResponse.parse({
      command: pcCommand,
      id: next.id,
    }),
  );
});

router.post("/agent/heartbeat", async (req, res): Promise<void> => {
  const body = AgentHeartbeatBody.safeParse(req.body ?? {});
  const agentName = body.success
    ? body.data.agentName ?? "default"
    : "default";
  const metadata = (body.success ? body.data.metadata : {}) ?? {};

  const [existing] = await db
    .select()
    .from(agentHeartbeats)
    .where(eq(agentHeartbeats.agentName, agentName))
    .limit(1);

  if (existing) {
    await db
      .update(agentHeartbeats)
      .set({ lastSeen: new Date(), metadata })
      .where(eq(agentHeartbeats.id, existing.id));
  } else {
    await db.insert(agentHeartbeats).values({ agentName, metadata });
  }

  const [pendingCount] = await db
    .select({ c: count() })
    .from(commandQueue)
    .where(isNull(commandQueue.dispatchedAt));

  res.json(
    AgentHeartbeatResponse.parse({
      ok: true,
      pendingCommands: pendingCount?.c ?? 0,
    }),
  );
});

export default router;
