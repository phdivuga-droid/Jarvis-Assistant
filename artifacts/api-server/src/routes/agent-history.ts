import { Router, type IRouter } from "express";
import { eq, desc } from "drizzle-orm";
import { db, agentActions } from "@workspace/db";

const router: IRouter = Router();

// ─── List recent agent actions ────────────────────────────────────────────────
router.get("/jarvis/agent-history", async (req, res): Promise<void> => {
  try {
    const rawLimit = req.query["limit"];
    const limit = Math.min(isNaN(Number(rawLimit)) ? 30 : Number(rawLimit), 100);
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
  if (!id || isNaN(id)) {
    res.status(400).json({ error: "Valid numeric id required" });
    return;
  }
  try {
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
