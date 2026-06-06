import { Router, type IRouter } from "express";
import { desc } from "drizzle-orm";
import { db, agentActions } from "@workspace/db";

const router: IRouter = Router();

// ─── List recent agent actions ────────────────────────────────────────────────
router.get("/jarvis/agent-history", async (req, res): Promise<void> => {
  try {
    const limit = Math.min(Number(req.query["limit"] ?? 30), 100);
    const rows = await db
      .select()
      .from(agentActions)
      .orderBy(desc(agentActions.createdAt))
      .limit(limit);
    res.json({ ok: true, actions: rows });
  } catch (err) {
    req.log.error({ err }, "Failed to fetch agent history");
    res.status(500).json({ ok: false, actions: [] });
  }
});

// ─── Delete single action ─────────────────────────────────────────────────────
router.delete("/jarvis/agent-history/:id", async (req, res): Promise<void> => {
  const id = Number(req.params["id"]);
  if (!id) { res.status(400).json({ error: "id required" }); return; }
  try {
    const { eq } = await import("drizzle-orm");
    await db.delete(agentActions).where(eq(agentActions.id, id));
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to delete agent action");
    res.status(500).json({ ok: false });
  }
});

// ─── Clear all history ────────────────────────────────────────────────────────
router.delete("/jarvis/agent-history", async (req, res): Promise<void> => {
  try {
    await db.delete(agentActions);
    res.json({ ok: true });
  } catch (err) {
    req.log.error({ err }, "Failed to clear agent history");
    res.status(500).json({ ok: false });
  }
});

export default router;
