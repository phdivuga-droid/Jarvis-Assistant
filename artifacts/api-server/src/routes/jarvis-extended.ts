import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";

const router: IRouter = Router();

// ─── ElevenLabs TTS ─────────────────────────────────────────────────────────
router.post("/jarvis/tts", async (req, res): Promise<void> => {
  const { text, voiceId, modelId = "eleven_turbo_v2" } = req.body ?? {};
  if (!text || typeof text !== "string") {
    res.status(400).json({ error: "text required" });
    return;
  }

  const apiKey = process.env.ELEVENLABS_API_KEY;
  if (!apiKey) {
    res.status(503).json({ error: "ElevenLabs API key not configured" });
    return;
  }

  const vid = voiceId || process.env.ELEVENLABS_VOICE_ID || "pNInz6obpgDQGcFmaJgB";

  try {
    const upstream = await fetch(
      `https://api.elevenlabs.io/v1/text-to-speech/${vid}`,
      {
        method: "POST",
        headers: {
          "xi-api-key": apiKey,
          "Content-Type": "application/json",
          Accept: "audio/mpeg",
        },
        body: JSON.stringify({
          text,
          model_id: modelId,
          voice_settings: { stability: 0.45, similarity_boost: 0.8, style: 0.2, use_speaker_boost: true },
        }),
      },
    );

    if (!upstream.ok) {
      const errText = await upstream.text();
      req.log.error({ status: upstream.status, errText }, "ElevenLabs TTS error");
      res.status(upstream.status).json({ error: errText });
      return;
    }

    const audioBuffer = await upstream.arrayBuffer();
    res.setHeader("Content-Type", "audio/mpeg");
    res.setHeader("Cache-Control", "no-store");
    res.send(Buffer.from(audioBuffer));
  } catch (err) {
    req.log.error({ err }, "TTS request failed");
    res.status(500).json({ error: "TTS unavailable" });
  }
});

// ─── Gemini Vision ───────────────────────────────────────────────────────────
router.post("/jarvis/vision", async (req, res): Promise<void> => {
  const { imageBase64, prompt } = req.body ?? {};
  if (!imageBase64) {
    res.status(400).json({ error: "imageBase64 required" });
    return;
  }

  const systemPrompt = `You are J.A.R.V.I.S., Tony Stark's AI, analyzing a visual feed. Respond in the same language as the user's prompt (default: Portuguese pt-BR). Be concise — max 2-3 short sentences. If you see code, summarize the key details. If you see the desktop, describe what's open. Be calm and analytical like a combat-ready AI copilot.`;

  const userPrompt = typeof prompt === "string" && prompt.trim()
    ? prompt
    : "Analise esta imagem e descreva brevemente o que está acontecendo.";

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 300,
      messages: [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:image/jpeg;base64,${imageBase64}`, detail: "low" },
            },
            { type: "text", text: userPrompt },
          ],
        },
      ],
    });
    const description =
      completion.choices[0]?.message?.content?.trim() || "Análise visual indisponível.";
    res.json({ description });
  } catch (err) {
    req.log.error({ err }, "Vision analysis failed");
    res.status(500).json({ error: "Vision unavailable", description: "Falha na análise visual, senhor." });
  }
});

// ─── N8N Webhook bridge ──────────────────────────────────────────────────────
// Routes specific intents to configured N8N webhook URLs.
// Set env vars: N8N_WEBHOOK_BASE (e.g. https://your-n8n.com/webhook)
// Optional per-workflow overrides: N8N_WEBHOOK_GMAIL, N8N_WEBHOOK_GMAIL_READ, N8N_WEBHOOK_CALENDAR, N8N_WEBHOOK_CALENDAR_LIST, N8N_WEBHOOK_SEARCH
router.post("/jarvis/action", async (req, res): Promise<void> => {
  const { intent, payload, text, webhooks } = req.body ?? {};
  if (!intent) {
    res.status(400).json({ error: "intent required" });
    return;
  }

  // Client-provided webhook URLs (from localStorage config) take priority over env vars
  const clientWebhooks: Record<string, string | undefined> = webhooks ?? {};
  const base = clientWebhooks.base || process.env.N8N_WEBHOOK_BASE;

  const WEBHOOK_MAP: Record<string, string | undefined> = {
    gmail_send: clientWebhooks.gmail || process.env.N8N_WEBHOOK_GMAIL || (base ? `${base}/gmail/send` : undefined),
    gmail_read: clientWebhooks.gmailRead || process.env.N8N_WEBHOOK_GMAIL_READ || (base ? `${base}/gmail/read` : undefined),
    calendar_create: clientWebhooks.calendar || process.env.N8N_WEBHOOK_CALENDAR || (base ? `${base}/calendar/create` : undefined),
    calendar_list: clientWebhooks.calendarList || process.env.N8N_WEBHOOK_CALENDAR_LIST || (base ? `${base}/calendar/list` : undefined),
    web_search: clientWebhooks.search || process.env.N8N_WEBHOOK_SEARCH || (base ? `${base}/web/search` : undefined),
    custom: process.env.N8N_WEBHOOK_CUSTOM || (base ? `${base}/custom` : undefined),
  };

  const webhookUrl = WEBHOOK_MAP[intent];

  if (!webhookUrl) {
    // No webhook configured — use LLM to generate a useful reply
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 200,
        messages: [
          {
            role: "system",
            content: `You are J.A.R.V.I.S. The user wants to perform action "${intent}" but no external webhook is configured for it. Respond in Portuguese (pt-BR) in 1-2 sentences. Tell them to go to Neural Training → Integrações to configure the N8N webhook URL. Be direct and use "senhor".`,
          },
          { role: "user", content: text || intent },
        ],
      });
      const reply = completion.choices[0]?.message?.content?.trim() || "Integração N8N não configurada, senhor.";
      res.json({ ok: false, reply, reason: "webhook_not_configured" });
    } catch {
      res.json({ ok: false, reply: "N8N não configurado, senhor. Acesse Neural Training → Integrações para configurar as URLs dos agentes.", reason: "webhook_not_configured" });
    }
    return;
  }

  try {
    const response = await fetch(webhookUrl, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ intent, payload: payload ?? {}, text: text ?? "", timestamp: new Date().toISOString() }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      const errText = await response.text();
      res.status(502).json({ ok: false, reply: "Falha na integração externa, senhor.", error: errText });
      return;
    }

    const data = await response.json().catch(() => ({})) as Record<string, unknown>;
    const reply = (typeof data.reply === "string" ? data.reply : undefined)
      || (typeof data.message === "string" ? data.message : undefined)
      || "Tarefa encaminhada, senhor.";
    res.json({ ok: true, reply, data });
  } catch (err: any) {
    req.log.error({ err }, "N8N webhook call failed");
    res.status(502).json({ ok: false, reply: "Tempo esgotado ao contatar o agente externo, senhor.", error: err.message });
  }
});

// ─── Vision describe endpoint (text-only query about last snapshot) ──────────
router.post("/jarvis/vision/query", async (req, res): Promise<void> => {
  const { question, context } = req.body ?? {};
  if (!question) {
    res.status(400).json({ error: "question required" });
    return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 300,
      messages: [
        {
          role: "system",
          content: `You are J.A.R.V.I.S. responding to a visual query. Context from last vision frame: "${context || "no context"}". Answer in the same language as the question (default pt-BR). Be brief and analytical — 1-2 sentences max.`,
        },
        { role: "user", content: question },
      ],
    });
    res.json({ reply: completion.choices[0]?.message?.content?.trim() || "Não pude analisar, senhor." });
  } catch {
    res.status(500).json({ reply: "Falha na análise, senhor." });
  }
});

// ─── Autonomous Task Planner ─────────────────────────────────────────────────
// Takes a complex goal and breaks it into actionable steps with intent tags.
router.post("/jarvis/plan", async (req, res): Promise<void> => {
  const { goal } = req.body ?? {};
  if (!goal || typeof goal !== "string") {
    res.status(400).json({ error: "goal required" });
    return;
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 600,
      messages: [
        {
          role: "system",
          content: `You are J.A.R.V.I.S. planning an autonomous task sequence for the user.
Break the goal into 2-5 concrete steps. Reply ONLY with valid JSON, no other text.
Format:
{
  "reply": "One spoken sentence confirming the plan in pt-BR (Jarvis style)",
  "steps": [
    { "id": 1, "label": "Short step title (pt-BR)", "intent": "chat|gmail_send|gmail_read|calendar_create|calendar_list|web_search|open_chrome|screenshot|system_status", "prompt": "What Jarvis should do/say for this step" }
  ]
}
Keep step labels short (3-5 words). Assign the most specific intent possible. If unsure, use "chat".`,
        },
        { role: "user", content: goal },
      ],
    });

    const raw = completion.choices[0]?.message?.content?.trim() || "{}";
    // Strip markdown code fences if present
    const cleaned = raw.replace(/^```(?:json)?\n?/i, "").replace(/\n?```$/i, "").trim();
    const parsed = JSON.parse(cleaned) as { reply: string; steps: Array<{ id: number; label: string; intent: string; prompt: string }> };
    res.json({ ok: true, reply: parsed.reply, steps: parsed.steps });
  } catch (err: any) {
    req.log.error({ err }, "Task planner failed");
    res.status(500).json({ ok: false, reply: "Falha no planejamento, senhor.", steps: [] });
  }
});

export default router;
