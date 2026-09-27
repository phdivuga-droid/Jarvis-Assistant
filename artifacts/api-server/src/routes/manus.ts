import { Router, type IRouter } from "express";
import { createManusTask, isManusConfigured } from "../lib/manus";

const router: IRouter = Router();

router.get("/jarvis/manus/status", (_req, res) => {
  res.json({
    configured: isManusConfigured(),
    browserOperator: Boolean(process.env.MANUS_BROWSER_CONNECTOR_ID?.trim()),
    authorization: "A Manus solicita autorização no navegador para tarefas que usam sessões locais.",
  });
});

router.post("/jarvis/manus/task", async (req, res): Promise<void> => {
  const prompt = typeof req.body?.prompt === "string" ? req.body.prompt.trim() : "";
  const useBrowserOperator = req.body?.useBrowserOperator !== false;

  if (prompt.length < 3) {
    res.status(400).json({ ok: false, error: "Descreva a tarefa para a Manus." });
    return;
  }
  if (prompt.length > 20_000) {
    res.status(400).json({ ok: false, error: "A tarefa excede o limite permitido." });
    return;
  }
  if (!isManusConfigured()) {
    res.status(503).json({
      ok: false,
      configured: false,
      error: "A integração Manus ainda não foi configurada nos Secrets.",
    });
    return;
  }

  try {
    const task = await createManusTask(prompt, useBrowserOperator);
    res.status(202).json({
      ok: true,
      configured: true,
      taskId: task.task_id ?? null,
      taskUrl: task.task_url ?? null,
      status: task.status ?? "queued",
      message: "Tarefa enviada à Manus. A autorização do Browser Operator acontece no próprio navegador.",
    });
  } catch (error) {
    req.log.error({ err: error }, "Manus task creation failed");
    res.status(502).json({
      ok: false,
      error: "Não foi possível enviar a tarefa à Manus agora.",
    });
  }
});

export default router;