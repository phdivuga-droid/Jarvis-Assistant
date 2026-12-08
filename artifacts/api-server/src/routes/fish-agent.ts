import { Router, type IRouter } from "express";
import { rateLimit, readResponseTextLimited, safeExternalFetch } from "../lib/security";

const router: IRouter = Router();

const DEFAULT_FISH_VOICE_ID = "a5b93aeddcc948c19ea04f0afe9d178c";
const FIRST_MESSAGE = "Senhor, estou online. Como posso ajudá-lo?";

/**
 * Creates a short-lived, single-use Fish session token for the authenticated
 * owner. The browser never chooses an agent ID or receives the Fish API key.
 */
router.post(
  "/jarvis/voice-session",
  rateLimit({ windowMs: 60_000, max: 5, keyPrefix: "fish-agent-session" }),
  async (req, res): Promise<void> => {
    const apiKey = process.env.FISH_API_KEY?.trim();
    const agentId = process.env.FISH_AGENT_ID?.trim();

    if (!apiKey) {
      res.status(503).json({
        error: "Configure FISH_API_KEY nos Secrets do servidor para iniciar a conversa por voz.",
      });
      return;
    }
    if (!agentId || agentId.length > 200) {
      res.status(503).json({
        error: "Configure FISH_AGENT_ID nos Secrets do servidor após publicar o agente Fish Audio.",
      });
      return;
    }

    try {
      const upstream = await safeExternalFetch("https://api.fish.audio/v1/agent/sessions", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          agent_id: agentId,
          end_user_id: req.jarvisSessionId,
          timezone: "America/Bahia",
          tool_events: false,
          overrides: {
            voice_id: DEFAULT_FISH_VOICE_ID,
            language: "pt",
            first_message: FIRST_MESSAGE,
            first_message_start: "agent_first",
          },
        }),
        signal: AbortSignal.timeout(15_000),
      });

      const responseText = await readResponseTextLimited(upstream, 64 * 1024);
      if (!upstream.ok) {
        req.log.warn({ status: upstream.status }, "Fish Audio voice-agent session rejected");
        const status = upstream.status === 429 ? 429 : upstream.status === 402 ? 402 : 502;
        const error = upstream.status === 409
          ? "O agente Fish ainda não tem uma versão publicada. Publique-o no Fish Audio e tente novamente."
          : upstream.status === 401
            ? "Fish Audio recusou a chave configurada. Verifique FISH_API_KEY nos Secrets."
            : upstream.status === 402
              ? "A conta Fish Audio não tem cota disponível para iniciar uma sessão."
              : upstream.status === 429
                ? "O limite de sessões do Fish Audio foi atingido. Aguarde e tente novamente."
                : "Fish Audio não conseguiu iniciar a sessão de voz.";
        res.status(status).json({ error });
        return;
      }

      let sessionToken: unknown;
      try {
        sessionToken = JSON.parse(responseText) as unknown;
      } catch {
        req.log.warn("Fish Audio returned an invalid session response");
        res.status(502).json({ error: "Fish Audio retornou uma sessão inválida." });
        return;
      }
      if (
        !sessionToken ||
        typeof sessionToken !== "object" ||
        Array.isArray(sessionToken) ||
        typeof (sessionToken as Record<string, unknown>).token !== "string" ||
        typeof (sessionToken as Record<string, unknown>).transport !== "string"
      ) {
        req.log.warn("Fish Audio returned an incomplete session response");
        res.status(502).json({ error: "Fish Audio retornou uma sessão incompleta." });
        return;
      }

      res.setHeader("Cache-Control", "no-store");
      res.status(200).json(sessionToken);
    } catch (err) {
      req.log.error({ err }, "Fish Audio voice-agent session request failed");
      res.status(502).json({ error: "Falha segura ao iniciar a sessão de voz Fish Audio." });
    }
  },
);

export default router;
