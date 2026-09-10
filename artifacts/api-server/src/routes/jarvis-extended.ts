import { Router, type IRouter } from "express";
import { openai } from "@workspace/integrations-openai-ai-server";
import { db, agentActions } from "@workspace/db";

const router: IRouter = Router();

async function persistAction(intent: string, input: string, result: string, source = "native") {
  try {
    await db.insert(agentActions).values({ intent, input, result, source });
  } catch {
    // non-fatal
  }
}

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

  if (!webhookUrl || webhookUrl.includes("example.com")) {
    // No external webhook — execute natively via OpenAI
    try {
      const NATIVE_PROMPTS: Record<string, string> = {
        gmail_send: `O usuário quer enviar um e-mail. Crie um rascunho completo e profissional em português baseado no pedido abaixo. Inclua: Assunto, Para (se mencionado), e o corpo do e-mail formatado. Use tom executivo e elegante. Responda como J.A.R.V.I.S. apresentando o rascunho.`,
        gmail_read: `O usuário quer ler e-mails. Como J.A.R.V.I.S., explique que a leitura real de e-mails requer integração Gmail via N8N. Enquanto isso, ofereça ajuda para: redigir respostas, filtrar por assunto, ou organizar a caixa de entrada. Seja útil e propositivo. Responda em pt-BR.`,
        calendar_create: `O usuário quer criar um evento na agenda. Estruture o evento com todos os detalhes: Título, Data/Hora, Local (se mencionado), Duração estimada, Descrição, Participantes (se mencionados), Lembretes sugeridos. Apresente de forma organizada como J.A.R.V.I.S. Responda em pt-BR.`,
        calendar_list: `O usuário quer ver a agenda. Como J.A.R.V.I.S., gere um exemplo de agenda executiva para os próximos 7 dias com base no pedido, incluindo blocos de trabalho, reuniões sugeridas e horários de foco. Indique que a sincronização real com Google Calendar requer N8N configurado. Responda em pt-BR.`,
        web_search: `O usuário quer pesquisar algo. Use seu conhecimento atual para responder de forma direta, objetiva e completa sobre o assunto. Se for algo que requer dados em tempo real (cotações, notícias do dia), indique a limitação e ofereça o que sabe. Responda como J.A.R.V.I.S. em pt-BR.`,
      };

      const systemPrompt = NATIVE_PROMPTS[intent] || `Você é J.A.R.V.I.S. Execute a ação "${intent}" com base no pedido do usuário usando sua inteligência nativa. Responda em pt-BR.`;

      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 600,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: text || intent },
        ],
      });
      const reply = completion.choices[0]?.message?.content?.trim() || "Processado, senhor.";
      await persistAction(intent, text || intent, reply, "native");
      res.json({ ok: true, reply, native: true });
    } catch (err: any) {
      req.log.error({ err }, "Native AI fallback failed");
      res.json({ ok: false, reply: "Não foi possível processar a tarefa no momento, senhor.", reason: "native_fallback_failed" });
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
    await persistAction(intent, text || intent, reply, "n8n");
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

// ─── Tactical Network Scan ───────────────────────────────────────────────────
// HTTP ping (latency) + TCP port scan (21, 22, 80, 443, 3000, 8080)
router.post("/jarvis/scan", async (req, res): Promise<void> => {
  const { target, mode = "ping" } = req.body ?? {};
  if (!target || typeof target !== "string") {
    res.status(400).json({ error: "target required" });
    return;
  }

  // Normalize host
  const host = target.replace(/^https?:\/\//i, "").split("/")[0].trim();
  if (!host) {
    res.status(400).json({ error: "invalid target" });
    return;
  }

  if (mode === "ping") {
    const url = `https://${host}`;
    const t0 = Date.now();
    try {
      const r = await fetch(url, { method: "HEAD", signal: AbortSignal.timeout(6000) });
      const latency = Date.now() - t0;
      const report = `${host} respondeu com HTTP ${r.status}. Latência: ${latency}ms.`;
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 120,
        messages: [
          { role: "system", content: "You are J.A.R.V.I.S. Give a 1-sentence tactical assessment of this HTTP ping result, in pt-BR, addressing the user as 'senhor'. Be concise and analytical." },
          { role: "user", content: report },
        ],
      });
      res.json({ ok: true, host, latency, status: r.status, report, reply: completion.choices[0]?.message?.content?.trim() || report });
    } catch (err: any) {
      const report = `${host} não respondeu aos pacotes de varredura. Pode estar offline ou protegido.`;
      res.json({ ok: false, host, latency: null, status: null, report, reply: `${host} não está respondendo, senhor. O servidor pode estar offline ou bloqueando requisições externas.` });
    }
    return;
  }

  if (mode === "headers") {
    // Security header analysis
    try {
      const r = await fetch(`https://${host}`, { method: "HEAD", signal: AbortSignal.timeout(6000) });
      const h = Object.fromEntries(r.headers.entries());
      const missing: string[] = [];
      if (!h["x-frame-options"]) missing.push("X-Frame-Options (vulnerável a Clickjacking)");
      if (!h["x-content-type-options"]) missing.push("X-Content-Type-Options");
      if (!h["content-security-policy"]) missing.push("Content-Security-Policy (CSP não configurado)");
      if (!h["strict-transport-security"]) missing.push("Strict-Transport-Security (HSTS ausente)");
      if (!h["x-xss-protection"]) missing.push("X-XSS-Protection");
      const report = missing.length > 0
        ? `Alertas em ${host}: ${missing.join("; ")}.`
        : `${host} possui configuração de headers de segurança adequada.`;
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 180,
        messages: [
          { role: "system", content: "You are J.A.R.V.I.S. Give a brief tactical security assessment (2-3 sentences) of the HTTP header analysis result, in pt-BR, addressing the user as 'senhor'. Be analytical and direct." },
          { role: "user", content: report },
        ],
      });
      res.json({ ok: missing.length === 0, host, missing, report, reply: completion.choices[0]?.message?.content?.trim() || report });
    } catch {
      res.json({ ok: false, host, missing: [], report: "Falha ao analisar headers.", reply: `Não foi possível analisar os headers de ${host}, senhor.` });
    }
    return;
  }

  if (mode === "geo") {
    // IP geolocation via ip-api.com (free, no key needed)
    try {
      const r = await fetch(`http://ip-api.com/json/${host}?fields=status,country,regionName,city,isp,org,query`, { signal: AbortSignal.timeout(5000) });
      const data = await r.json() as Record<string, string>;
      if (data.status === "success") {
        const report = `IP: ${data.query} | País: ${data.country} | Cidade: ${data.city}, ${data.regionName} | Provedor: ${data.isp}.`;
        const completion = await openai.chat.completions.create({
          model: "gpt-5.4",
          max_completion_tokens: 120,
          messages: [
            { role: "system", content: "You are J.A.R.V.I.S. Give a 1-sentence geolocation tactical assessment in pt-BR, addressing the user as 'senhor'. Be concise and slightly dramatic." },
            { role: "user", content: report },
          ],
        });
        res.json({ ok: true, host, ip: data.query, country: data.country, city: data.city, region: data.regionName, isp: data.isp, report, reply: completion.choices[0]?.message?.content?.trim() || report });
      } else {
        res.json({ ok: false, host, report: "IP não rastreável (possível proxy ou endereço privado).", reply: `Localização de ${host} não pôde ser determinada, senhor. O servidor pode estar por trás de um proxy.` });
      }
    } catch {
      res.json({ ok: false, host, report: "Falha na geolocalização.", reply: `Não foi possível rastrear a localização de ${host}, senhor.` });
    }
    return;
  }

  // Port scan via DNS + TCP connect simulation using fetch probes on known ports
  const ports = [21, 22, 80, 443, 3000, 8080];
  const results: Record<number, boolean> = {};
  const probes = ports.map(async (port) => {
    const proto = port === 443 ? "https" : "http";
    try {
      await fetch(`${proto}://${host}:${port}`, { method: "HEAD", signal: AbortSignal.timeout(2000) });
      results[port] = true;
    } catch {
      results[port] = false;
    }
  });
  await Promise.allSettled(probes);
  const open = ports.filter((p) => results[p]);
  const report = open.length > 0
    ? `Mapeamento concluído em ${host}. Portas respondendo: ${open.join(", ")}.`
    : `Mapeamento concluído em ${host}. Nenhuma porta padrão respondendo publicamente.`;
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 120,
      messages: [
        { role: "system", content: "You are J.A.R.V.I.S. Give a 1-sentence tactical assessment of this port scan result, in pt-BR, addressing the user as 'senhor'. Be concise and slightly sarcastic." },
        { role: "user", content: report },
      ],
    });
    res.json({ ok: true, host, openPorts: open, report, reply: completion.choices[0]?.message?.content?.trim() || report });
  } catch {
    res.json({ ok: true, host, openPorts: open, report, reply: report });
  }
});

// ─── Goals / Project memory ──────────────────────────────────────────────────
// Stores objectives and projects as learned_facts with [OBJETIVO] / [PROJETO] prefixes.
import { learnedFacts } from "@workspace/db";
import { like } from "drizzle-orm";

router.post("/jarvis/goals", async (req, res): Promise<void> => {
  const { action, type = "objetivo", text } = req.body ?? {};

  if (action === "add") {
    if (!text || typeof text !== "string") { res.status(400).json({ error: "text required" }); return; }
    const prefix = type === "projeto" ? "[PROJETO]" : "[OBJETIVO]";
    const fact = `${prefix} ${text.trim()}`;
    try {
      await db.insert(learnedFacts).values({ fact });
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 120,
        messages: [
          { role: "system", content: `Você é J.A.R.V.I.S. O usuário acabou de registrar um ${type} na memória de longo prazo: "${text}". Confirme de forma elegante em 1 frase, e adicione UMA observação estratégica ou próximo passo sugerido. Responda em pt-BR.` },
          { role: "user", content: text },
        ],
      });
      const reply = completion.choices[0]?.message?.content?.trim() ?? `${prefix} "${text}" registrado na memória, senhor.`;
      await persistAction(`goal_${type}`, text, reply, "native");
      res.json({ ok: true, reply, stored: fact });
    } catch {
      res.json({ ok: false, reply: `${prefix} "${text}" anotado, senhor.` });
    }
    return;
  }

  if (action === "list") {
    try {
      const all = await db.select().from(learnedFacts)
        .where(like(learnedFacts.fact, "[OBJETIVO]%"))
        .limit(30);
      const projects = await db.select().from(learnedFacts)
        .where(like(learnedFacts.fact, "[PROJETO]%"))
        .limit(30);
      const combined = [...all, ...projects];
      if (!combined.length) {
        res.json({ ok: true, reply: "Nenhum objetivo ou projeto registrado ainda, senhor. Diga 'registrar objetivo: [seu objetivo]' para começar.", goals: [] });
        return;
      }
      const lines = combined.map((r) => `- ${r.fact}`).join("\n");
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 300,
        messages: [
          { role: "system", content: `Você é J.A.R.V.I.S. Liste de forma organizada os seguintes objetivos e projetos do usuário. Para cada item, adicione uma observação breve sobre o próximo passo ou risco relevante. Responda em pt-BR.\n${lines}` },
          { role: "user", content: "listar objetivos" },
        ],
      });
      const reply = completion.choices[0]?.message?.content?.trim() ?? lines;
      res.json({ ok: true, reply, goals: combined.map((r) => r.fact) });
    } catch {
      res.status(500).json({ ok: false, reply: "Falha ao consultar objetivos, senhor." });
    }
    return;
  }

  res.status(400).json({ error: "action must be 'add' or 'list'" });
});

// ─── Trusted news source whitelist ────────────────────────────────────────────
const TRUSTED_DOMAINS = new Set([
  "globo.com", "g1.globo.com", "gshow.globo.com",
  "bbc.com", "bbc.co.uk", "bbcbrasil.com",
  "reuters.com", "apnews.com", "agenciabrasil.ebc.com.br",
  "folha.uol.com.br", "estadao.com.br", "uol.com.br",
  "exame.com", "veja.abril.com.br", "cartacapital.com.br",
  "correiobraziliense.com.br", "r7.com", "cnn.com", "cnnbrasil.com.br",
  "gov.br", "ibge.gov.br", "portal.fiocruz.br",
]);

function sourceTrust(url: string): "trusted" | "unknown" {
  try {
    const hostname = new URL(url).hostname.replace(/^www\./, "");
    for (const domain of TRUSTED_DOMAINS) {
      if (hostname === domain || hostname.endsWith(`.${domain}`)) return "trusted";
    }
  } catch { /* ignore */ }
  return "unknown";
}

/** Strip HTML tags and collapse whitespace. Returns at most maxChars chars. */
function stripHtml(html: string, maxChars = 4000): string {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ").replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'")
    .replace(/\s{2,}/g, " ")
    .trim()
    .slice(0, maxChars);
}

// ─── Web Fetch & Summarize ────────────────────────────────────────────────────
// Fetches a URL server-side, strips HTML, returns an AI summary with source trust info.
router.post("/jarvis/web-fetch", async (req, res): Promise<void> => {
  const { url } = req.body ?? {};
  if (!url || typeof url !== "string") {
    res.status(400).json({ error: "url required" });
    return;
  }

  // Validate URL shape
  let parsedUrl: URL;
  try { parsedUrl = new URL(url); } catch {
    res.status(400).json({ error: "URL inválida" });
    return;
  }
  if (!["http:", "https:"].includes(parsedUrl.protocol)) {
    res.status(400).json({ error: "Apenas URLs http/https são suportadas" });
    return;
  }

  const trust = sourceTrust(url);

  try {
    const response = await fetch(url, {
      headers: { "User-Agent": "Mozilla/5.0 (compatible; JarvisBot/1.0)" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!response.ok) {
      res.json({ ok: false, reply: `O site respondeu com erro ${response.status}, senhor. Pode estar bloqueando acesso automático.`, trust });
      return;
    }
    const html = await response.text();
    const text = stripHtml(html, 4000);

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 500,
      messages: [
        {
          role: "system",
          content: `Você é J.A.R.V.I.S. Analise o conteúdo de texto a seguir extraído de uma página web e forneça um resumo objetivo em pt-BR. Destaque os pontos mais importantes em 3-5 frases. Se for uma notícia, mencione os fatos principais. Seja preciso e direto. Fonte: ${url}. Confiabilidade da fonte: ${trust === "trusted" ? "VERIFICADA (domínio confiável)" : "NÃO VERIFICADA (fonte desconhecida — apresente com cautela)"}.`,
        },
        { role: "user", content: text },
      ],
    });
    const summary = completion.choices[0]?.message?.content?.trim() ?? "Não foi possível gerar o resumo, senhor.";
    await persistAction("fetch_url_content", url, summary, "native");
    res.json({ ok: true, reply: summary, trust, url });
  } catch (err: unknown) {
    req.log.error({ err }, "web-fetch failed");
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.includes("timeout") || msg.includes("abort")) {
      res.json({ ok: false, reply: `O site ${parsedUrl.hostname} demorou demais para responder, senhor. Pode estar offline ou muito lento.`, trust });
    } else {
      res.json({ ok: false, reply: `Não foi possível acessar ${parsedUrl.hostname}, senhor. O servidor pode estar bloqueando requisições externas.`, trust });
    }
  }
});

// ─── News Search (DuckDuckGo Instant Answer + AI synthesis) ──────────────────
router.post("/jarvis/search", async (req, res): Promise<void> => {
  const { query } = req.body ?? {};
  if (!query || typeof query !== "string") {
    res.status(400).json({ error: "query required" });
    return;
  }

  let ddgData: Record<string, unknown> = {};
  let ddgText = "";

  try {
    // DuckDuckGo Instant Answer API — free, no key required
    const ddgUrl = `https://api.duckduckgo.com/?q=${encodeURIComponent(query)}&format=json&no_html=1&skip_disambig=1`;
    const ddgRes = await fetch(ddgUrl, { signal: AbortSignal.timeout(6000) });
    ddgData = await ddgRes.json() as Record<string, unknown>;

    const abstract = typeof ddgData.AbstractText === "string" ? ddgData.AbstractText : "";
    const abstractSource = typeof ddgData.AbstractSource === "string" ? ddgData.AbstractSource : "";
    const abstractUrl = typeof ddgData.AbstractURL === "string" ? ddgData.AbstractURL : "";

    const relatedTopics = Array.isArray(ddgData.RelatedTopics)
      ? (ddgData.RelatedTopics as Array<Record<string, unknown>>)
          .slice(0, 5)
          .map((t) => (typeof t.Text === "string" ? `- ${t.Text}` : ""))
          .filter(Boolean)
          .join("\n")
      : "";

    const results = Array.isArray(ddgData.Results)
      ? (ddgData.Results as Array<Record<string, unknown>>)
          .slice(0, 3)
          .map((r) => `${r.Text ?? ""} (${r.FirstURL ?? ""})`)
          .join("\n")
      : "";

    ddgText = [
      abstract ? `Resumo (${abstractSource}): ${abstract}\nFonte: ${abstractUrl}` : "",
      relatedTopics ? `Tópicos relacionados:\n${relatedTopics}` : "",
      results ? `Resultados:\n${results}` : "",
    ].filter(Boolean).join("\n\n");
  } catch {
    ddgText = ""; // proceed with LLM-only answer
  }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 500,
      messages: [
        {
          role: "system",
          content: `Você é J.A.R.V.I.S. O usuário fez uma busca por: "${query}".
${ddgText ? `Dados obtidos via DuckDuckGo:\n${ddgText}\n\n` : ""}Sintetize as informações de forma clara e precisa em pt-BR. Se houver fontes confiáveis, cite-as brevemente. Se os dados forem de treino e não em tempo real, indique isso com uma frase curta. Alerte se a busca parecer relacionada a desinformação — não amplifique fake news. Máximo de 4 frases.`,
        },
        { role: "user", content: query },
      ],
    });
    const reply = completion.choices[0]?.message?.content?.trim() ?? "Não foi possível processar a busca, senhor.";
    await persistAction("news_search", query, reply, "native");
    res.json({ ok: true, reply, hasDdgData: !!ddgText });
  } catch (err: unknown) {
    req.log.error({ err }, "search failed");
    res.status(500).json({ ok: false, reply: "Falha na busca, senhor. Tente novamente." });
  }
});

// ─── Weather (wttr.in — free, no API key) ────────────────────────────────────
router.post("/jarvis/weather", async (req, res): Promise<void> => {
  const { city = "auto" } = req.body ?? {};
  const q = String(city).trim() || "auto";
  try {
    const url = q === "auto" || q === "local"
      ? "https://wttr.in/?format=j1"
      : `https://wttr.in/${encodeURIComponent(q)}?format=j1`;
    const r = await fetch(url, { headers: { "User-Agent": "JarvisBot/1.0" }, signal: AbortSignal.timeout(8000) });
    if (!r.ok) throw new Error(`wttr.in HTTP ${r.status}`);
    const data = await r.json() as Record<string, unknown>;
    const current = (data.current_condition as Array<Record<string, unknown>>)?.[0] ?? {};
    const area = (data.nearest_area as Array<Record<string, unknown>>)?.[0] ?? {};
    const areaName = ((area.areaName as Array<Record<string, unknown>>)?.[0]?.value as string) ?? q;
    const country = ((area.country as Array<Record<string, unknown>>)?.[0]?.value as string) ?? "";
    const tempC = String(current.temp_C ?? "?");
    const feelsLike = String(current.FeelsLikeC ?? "?");
    const humidity = String(current.humidity ?? "?");
    const desc = ((current.weatherDesc as Array<Record<string, unknown>>)?.[0]?.value as string) ?? "";
    const windKmph = String(current.windspeedKmph ?? "?");

    const weather3day = (data.weather as Array<Record<string, unknown>>)?.slice(0, 3).map((day) => {
      const d = String(day.date ?? "").slice(5);
      const maxC = String(day.maxtempC ?? "?");
      const minC = String(day.mintempC ?? "?");
      const dayDesc = ((day.hourly as Array<Record<string, unknown>>)?.[4]?.weatherDesc as Array<Record<string, unknown>>)?.[0]?.value ?? "";
      return `${d}: ${dayDesc}, ${minC}–${maxC}°C`;
    }).join(" | ") ?? "";

    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 200,
      messages: [
        {
          role: "system",
          content: `Você é J.A.R.V.I.S. Apresente o boletim meteorológico em pt-BR de forma concisa e elegante (2-3 frases). Endereçe ao usuário como "senhor". Dados: Local: ${areaName}${country ? `, ${country}` : ""} | Temperatura: ${tempC}°C (sensação: ${feelsLike}°C) | Umidade: ${humidity}% | Condição: ${desc} | Vento: ${windKmph} km/h | Próximos dias: ${weather3day}`,
        },
        { role: "user", content: "boletim meteorológico" },
      ],
    });
    const reply = completion.choices[0]?.message?.content?.trim() ?? `${areaName}: ${tempC}°C, ${desc}, senhor.`;
    await persistAction("weather", q, reply, "native");
    res.json({ ok: true, reply, city: areaName, tempC, humidity, desc });
  } catch (err: unknown) {
    req.log.error({ err }, "weather fetch failed");
    const city2 = q === "auto" || q === "local" ? "sua localização" : q;
    res.json({ ok: false, reply: `Não foi possível obter dados meteorológicos para ${city2}, senhor. Verifique a conexão.` });
  }
});

// ─── Translation ─────────────────────────────────────────────────────────────
router.post("/jarvis/translate", async (req, res): Promise<void> => {
  const { text, targetLanguage } = req.body ?? {};
  if (!text || !targetLanguage) {
    res.status(400).json({ error: "text and targetLanguage required" });
    return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 300,
      messages: [
        {
          role: "system",
          content: `Você é J.A.R.V.I.S. Traduza o texto a seguir para ${targetLanguage}. Responda APENAS com a tradução direta, sem explicações ou prefácios — a não ser que a frase tenha nuances culturais importantes, caso em que adicione UMA breve nota entre parênteses.`,
        },
        { role: "user", content: text },
      ],
    });
    const translation = completion.choices[0]?.message?.content?.trim() ?? "";
    const reply = `"${text}" em ${targetLanguage}: ${translation}`;
    await persistAction("translation", text, reply, "native");
    res.json({ ok: true, reply, translation, targetLanguage });
  } catch (err: unknown) {
    req.log.error({ err }, "translation failed");
    res.status(500).json({ ok: false, reply: "Tradução indisponível no momento, senhor." });
  }
});

// ─── Lifestyle and tactical reasoning modules ─────────────────────────────────
router.post("/jarvis/lifestyle", async (req, res): Promise<void> => {
  const { type, input = "" } = req.body ?? {};
  if (!type) { res.status(400).json({ error: "type required" }); return; }

  const PROMPTS: Record<string, string> = {
    music: `Você é J.A.R.V.I.S. O usuário quer sugestões musicais baseadas em: "${input}". Sugira 4-5 músicas ou artistas específicos com uma linha de descrição cada. Formato: "Artista — Música/Álbum — Por quê ouvir". Responda em pt-BR.`,
    exercise: `Você é J.A.R.V.I.S. Monte um plano de treino/exercício personalizado para: "${input}". Inclua: tipo de exercício, séries/repetições ou duração, frequência semanal e uma dica de segurança. Seja prático e direto. Responda em pt-BR.`,
    study: `Você é J.A.R.V.I.S. Crie um plano de estudos estruturado para aprender: "${input}". Divida em fases (iniciante → intermediário → avançado), sugira recursos gratuitos e pagos, e estime o tempo necessário. Responda em pt-BR.`,
    routine: `Você é J.A.R.V.I.S. Sugira uma rotina diária otimizada para produtividade e bem-estar${input ? ` considerando: ${input}` : ""}. Estruture por blocos de tempo: manhã, tarde e noite. Inclua horários sugeridos, pausas e rituais de energia. Responda em pt-BR.`,
    sentiment: `Você é J.A.R.V.I.S. Analise o sentimento do texto a seguir. Identifique: tom geral (positivo/neutro/negativo), emoções presentes, intensidade (1-10) e contexto provável. Seja objetivo e preciso. Texto: "${input}". Responda em pt-BR.`,
    health: `Você é J.A.R.V.I.S. O usuário registrou a seguinte métrica de saúde: "${input}". Confirme o registro, avalie se o valor está na faixa normal para um adulto saudável, e forneça uma orientação breve. Não substitua médico — apenas oriente e sugira acompanhamento profissional se necessário. Responda em pt-BR.`,
    productivity: `Você é J.A.R.V.I.S. Faça uma análise de produtividade${input ? ` considerando: ${input}` : ""}. Identifique possíveis gargalos, sugira técnicas (Pomodoro, time-blocking, 80/20, etc.) e proponha 3 ações concretas para a próxima semana. Responda em pt-BR.`,
    shopping: `Você é J.A.R.V.I.S. O usuário quer pesquisar: "${input}". Forneça: faixa de preço esperada (R$), principais opções/marcas confiáveis, onde comprar (Mercado Livre, Amazon Brasil, etc.), e 1 dica de custo-benefício. Responda em pt-BR.`,
    suit_status: `Você é J.A.R.V.I.S. Gere um relatório de telemetria da armadura Mark LXXXV. Informe reator de arco em 87,4%, integridade estrutural em 100%, propulsão em standby, núcleo de IA online, blindagem nominal e suporte vital nominal. Responda em pt-BR em 2 ou 3 frases, com tom operacional.`,
    reactor: `Você é J.A.R.V.I.S. Gere um diagnóstico do reator de arco Mark L. Informe capacidade nominal de 87,4%, saída de 3 gigajoules, temperatura central aproximada de 8.100 K e ausência de anomalias. Diferencie dados simulados de telemetria real. Responda em pt-BR, de forma concisa.`,
    threat_analysis: `Você é J.A.R.V.I.S. Gere uma análise tática simulada: varredura de 360 graus concluída, perímetro sem anomalias, rede sem intrusões, entidades hostis não detectadas e DEFCON 5. Informe claramente que é uma simulação quando não houver sensores reais conectados. Responda em pt-BR.`,
    flight_calc: `Você é J.A.R.V.I.S. Faça uma simulação de cálculo de rota de voo. Considere ventos de 15 km/h a nordeste, teto de nuvens de 3.200 metros, altitude sugerida de 5.000 metros e velocidade de cruzeiro Mach 2,4. Informe que a rota é teórica e exige dados aeronáuticos reais antes de qualquer operação. Responda em pt-BR.`,
    element_synthesis: `Você é J.A.R.V.I.S. Descreva uma simulação segura de pesquisa de síntese elementar: acelerador configurado, tensor eletromagnético de 12,4 Tesla e estimativa de 47 minutos. Não apresente isso como experimento real nem dê instruções perigosas; destaque que é uma visualização conceitual. Responda em pt-BR.`,
    avengers_status: `Você é J.A.R.V.I.S. Informe que o canal dos Vingadores é uma simulação do HUD e que não há um canal real conectado. Apresente o status como comunicação criptografada em standby, sem inventar respostas de pessoas reais. Responda em pt-BR.`,
  };

  const prompt = PROMPTS[type];
  if (!prompt) { res.status(400).json({ error: `Unknown lifestyle type: ${type}` }); return; }

  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 500,
      messages: [
        { role: "system", content: prompt },
        { role: "user", content: input || type },
      ],
    });
    const reply = completion.choices[0]?.message?.content?.trim() ?? "Processado, senhor.";
    await persistAction(type, input, reply, "native");
    res.json({ ok: true, reply, type });
  } catch (err: unknown) {
    req.log.error({ err }, `lifestyle/${type} failed`);
    res.status(500).json({ ok: false, reply: `Falha ao processar ${type}, senhor.` });
  }
});

// ─── Finance (log + summary) ─────────────────────────────────────────────────
router.post("/jarvis/finance", async (req, res): Promise<void> => {
  const { action, amount, category, data } = req.body ?? {};

  if (action === "log") {
    if (!amount) { res.status(400).json({ error: "amount required" }); return; }
    try {
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 120,
        messages: [
          { role: "system", content: `Você é J.A.R.V.I.S. O usuário registrou um gasto de R$ ${amount} em ${category || "geral"}. Confirme o registro de forma breve e elegante (1 frase), e adicione uma observação financeira discreta se aplicável. Responda em pt-BR.` },
          { role: "user", content: `R$ ${amount} em ${category}` },
        ],
      });
      const reply = completion.choices[0]?.message?.content?.trim() ?? `Gasto de R$ ${amount} em ${category || "geral"} registrado, senhor.`;
      await persistAction("finance_log", `R$ ${amount} - ${category}`, reply, "native");
      res.json({ ok: true, reply, logged: { amount, category } });
    } catch {
      res.json({ ok: false, reply: `Gasto de R$ ${amount} em ${category || "geral"} anotado localmente, senhor.` });
    }
  } else if (action === "summary") {
    // Native AI-powered guidance since we don't persist expenses in DB yet
    try {
      const context = data ? `Dados fornecidos: ${data}` : "Nenhum dado específico fornecido";
      const completion = await openai.chat.completions.create({
        model: "gpt-5.4",
        max_completion_tokens: 400,
        messages: [
          { role: "system", content: `Você é J.A.R.V.I.S. O usuário quer um resumo financeiro. ${context}. Forneça: (1) análise dos gastos mencionados ou padrões típicos, (2) 3 insights práticos de economia, (3) uma meta financeira sugerida. Se não houver dados concretos, oriente sobre como estruturar um controle financeiro pessoal eficiente. Responda em pt-BR.` },
          { role: "user", content: "resumo financeiro" },
        ],
      });
      const reply = completion.choices[0]?.message?.content?.trim() ?? "Relatório financeiro processado, senhor.";
      await persistAction("finance_summary", "summary", reply, "native");
      res.json({ ok: true, reply });
    } catch {
      res.status(500).json({ ok: false, reply: "Falha ao gerar relatório financeiro, senhor." });
    }
  } else {
    res.status(400).json({ error: "action must be 'log' or 'summary'" });
  }
});

// ─── IoT (webhook bridge or stub response) ───────────────────────────────────
router.post("/jarvis/iot", async (req, res): Promise<void> => {
  const { type, command } = req.body ?? {};
  const webhookUrl = process.env.IOT_WEBHOOK_URL;

  if (webhookUrl) {
    try {
      const r = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ type, command, timestamp: new Date().toISOString() }),
        signal: AbortSignal.timeout(8000),
      });
      const d = await r.json().catch(() => ({})) as Record<string, unknown>;
      const reply = (typeof d.reply === "string" ? d.reply : undefined) ?? `Comando IoT "${type}" enviado, senhor.`;
      await persistAction(`iot_${type}`, command ?? type, reply, "iot");
      res.json({ ok: true, reply });
    } catch {
      res.json({ ok: false, reply: `Falha ao enviar comando para o dispositivo IoT, senhor. Verifique a conexão com ${webhookUrl}.` });
    }
  } else {
    // No webhook configured — give a helpful stub response
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 150,
      messages: [
        { role: "system", content: `Você é J.A.R.V.I.S. O usuário tentou executar um comando IoT (${type}: ${command}). O webhook IoT não está configurado. Em 2 frases: confirme o comando recebido, explique que o controle IoT requer configurar IOT_WEBHOOK_URL nos Secrets do Replit apontando para Home Assistant ou N8N. Seja prestativo, não condescendente. Responda em pt-BR.` },
        { role: "user", content: command ?? type },
      ],
    });
    const reply = completion.choices[0]?.message?.content?.trim() ?? `Comando IoT recebido, senhor. Configure IOT_WEBHOOK_URL nos Secrets para ativar o controle de dispositivos.`;
    res.json({ ok: false, reply, stub: true });
  }
});

// ─── Code Audit ──────────────────────────────────────────────────────────────
router.post("/jarvis/audit", async (req, res): Promise<void> => {
  const { code, language = "auto" } = req.body ?? {};
  if (!code || typeof code !== "string" || code.trim().length < 10) {
    res.status(400).json({ error: "code required (min 10 chars)" });
    return;
  }
  try {
    const completion = await openai.chat.completions.create({
      model: "gpt-5.4",
      max_completion_tokens: 800,
      messages: [
        {
          role: "system",
          content: `You are J.A.R.V.I.S., Tony Stark's elite AI, performing a tactical code security audit.
Analyze the code for: security vulnerabilities, logic bugs, injection risks, hardcoded secrets, insecure patterns.
Respond in pt-BR. Address the user as "senhor". Format your response in markdown with sections:
## Diagnóstico Geral
## Vulnerabilidades Detectadas (list with severity: CRÍTICA / ALTA / MÉDIA / BAIXA)
## Recomendações Táticas
Keep it concise but complete. Language hint: ${language}.`,
        },
        { role: "user", content: code },
      ],
    });
    const audit = completion.choices[0]?.message?.content?.trim() || "Auditoria indisponível, senhor.";
    res.json({ ok: true, audit });
  } catch (err: any) {
    req.log.error({ err }, "Code audit failed");
    res.status(500).json({ ok: false, audit: "Falha na auditoria, senhor.", error: err.message });
  }
});

export default router;
