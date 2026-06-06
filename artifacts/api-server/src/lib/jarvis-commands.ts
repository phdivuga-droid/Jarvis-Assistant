export interface CommandIntent {
  intent: string;
  pcCommand: string | null;
  openUrl?: string;
  reply: string;
}

interface Pattern {
  intent: string;
  match: RegExp;
  build: (input: string, m: RegExpMatchArray) => CommandIntent;
}

function ptOrEn(...words: string[]): string {
  return words.join("|");
}

// ─── Site shortcuts for common names without TLD ──────────────────────────────
const SITE_SHORTCUTS: Record<string, string> = {
  youtube: "youtube.com",
  google: "google.com",
  chatgpt: "chatgpt.com",
  gmail: "mail.google.com",
  github: "github.com",
  netflix: "netflix.com",
  spotify: "open.spotify.com",
  instagram: "instagram.com",
  twitter: "x.com",
  x: "x.com",
  facebook: "facebook.com",
  whatsapp: "web.whatsapp.com",
  linkedin: "linkedin.com",
  amazon: "amazon.com.br",
  mercadolivre: "mercadolivre.com.br",
  notion: "notion.so",
  figma: "figma.com",
  n8n: "n8n.io",
};

// ─── Filler words stripped before pattern matching ───────────────────────────
// Handles natural speech: "Jarvis, por favor abra a página do github"
const FILLER_PREFIXES = [
  /^jarvis[,.]?\s*/i,
  /^por favor[,.]?\s*/i,
  /^pode\s+/i,
  /^me\s+(?:abre?|abrir|mostr[ae])\s*/i,
  /^voc[eê]\s+(?:pode\s+)?/i,
  /^quero\s+(?:ver\s+)?/i,
  /^abre?\s+pra\s+mim\s+/i,
];

function stripFillers(input: string): string {
  let text = input.trim();
  let changed = true;
  while (changed) {
    changed = false;
    for (const re of FILLER_PREFIXES) {
      const next = text.replace(re, "");
      if (next !== text) { text = next.trim(); changed = true; }
    }
  }
  return text;
}

function resolveUrl(raw: string): string {
  const cleaned = raw
    .toLowerCase()
    .trim()
    .replace(/\.$/, "")                              // trailing period from STT
    .replace(/^(?:a\s+)?p[aá]gina\s+(?:d[ao]\s+)?/i, "") // "a página do"
    .replace(/^(?:o\s+)?site\s+(?:d[ao]\s+)?/i, "")       // "o site do"
    .replace(/^d[ao]\s+/i, "")                       // leading "do/da"
    .trim();

  const alias = SITE_SHORTCUTS[cleaned];
  if (alias) return `https://${alias}`;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  if (/\.[a-z]{2,}/.test(cleaned)) return `https://${cleaned}`;
  return `https://${cleaned}.com`;
}

export const PATTERNS: Pattern[] = [
  // ─── Open website in browser ─────────────────────────────────────────────────
  // Matches (after filler-stripping):
  //   "abra o youtube" · "abrir o github.com" · "abra a netflix"
  //   "abra a página do notion" · "abrir o site da amazon"
  {
    intent: "open_browser_url",
    match: /(?:abr[ae](?:r)?)\s+(?:[ao]s?\s+)?(?:(?:a\s+)?p[aá]gina\s+)?(?:(?:o\s+)?site\s+)?(?:d[ao]?\s+)?(.+)/i,
    build: (_input, m) => {
      const raw = m[1]?.trim() ?? "";
      const url = resolveUrl(raw);
      const label = raw.replace(/^https?:\/\//i, "").replace(/\.$/, "").trim();
      return {
        intent: "open_browser_url",
        pcCommand: null,
        openUrl: url,
        reply: `Abrindo ${label} no navegador, senhor.`,
      };
    },
  },

  // ─── Search in browser (opens Google tab directly) ───────────────────────────
  // Matches: "pesquise receitas de bolo", "buscar IA generativa", "procure ChatGPT"
  {
    intent: "open_browser_search",
    match: /(?:pesquis[ae]r?|buscar?|procur[ae]r?|googl[ae]r?)\s+(.+)/i,
    build: (_input, m) => {
      const query = m[1]?.trim().replace(/\.$/, "") ?? "";
      const url = `https://www.google.com/search?q=${encodeURIComponent(query)}`;
      return {
        intent: "open_browser_search",
        pcCommand: null,
        openUrl: url,
        reply: `Pesquisando "${query}" no Google, senhor.`,
      };
    },
  },

  // ─── PC commands (routed to local agent) ─────────────────────────────────────
  {
    intent: "open_chrome",
    match: new RegExp(
      `(?:${ptOrEn("abrir", "abre", "open", "iniciar", "start", "launch")}).*?(${ptOrEn(
        "chrome",
        "navegador",
        "browser",
      )})`,
      "i",
    ),
    build: () => ({
      intent: "open_chrome",
      pcCommand: "open_chrome",
      reply: "Abrindo Chrome agora, senhor.",
    }),
  },
  {
    intent: "open_calc",
    match: /(?:abrir|abre|open|iniciar|launch).*?(calculadora|calc|calculator)/i,
    build: () => ({
      intent: "open_calc",
      pcCommand: "open_calc",
      reply: "Abrindo a calculadora.",
    }),
  },
  {
    intent: "open_notepad",
    match: /(?:abrir|abre|open|iniciar|launch).*?(notepad|bloco de notas|editor)/i,
    build: () => ({
      intent: "open_notepad",
      pcCommand: "open_notepad",
      reply: "Editor pronto, senhor.",
    }),
  },
  {
    intent: "open_web",
    match: /(?:abrir site|open site|abrir url|navegar para|go to)\s+(.+)/i,
    build: (_input, m) => {
      const url = m[1].trim();
      return {
        intent: "open_web",
        pcCommand: `open_web:${url}`,
        reply: `Abrindo ${url}.`,
      };
    },
  },
  {
    intent: "type_text",
    match: /(?:digitar|escrever|type|write)\s+(.+)/i,
    build: (_input, m) => {
      const text = m[1].trim();
      return {
        intent: "type_text",
        pcCommand: `type:${text}`,
        reply: "Digitando.",
      };
    },
  },
  {
    intent: "mouse_click",
    match: /\b(clicar|clique|click)\b/i,
    build: () => ({
      intent: "mouse_click",
      pcCommand: "mouse_click",
      reply: "Clique executado.",
    }),
  },
  {
    intent: "media_play_pause",
    match: /\b(spotify|tocar musica|música|play|pause|pausar)\b/i,
    build: () => ({
      intent: "media_play_pause",
      pcCommand: "media_play_pause",
      reply: "Controle de mídia ativado.",
    }),
  },
  {
    intent: "media_next",
    match: /\b(próxima|proxima|pular|next|skip)\b.*?(música|musica|track|song)?/i,
    build: () => ({
      intent: "media_next",
      pcCommand: "media_next",
      reply: "Próxima faixa.",
    }),
  },
  {
    intent: "defense_mode",
    match: /(protocolo de defesa|defense mode|modo seguro|safe mode|lockdown)/i,
    build: () => ({
      intent: "defense_mode",
      pcCommand: "defense_mode",
      reply:
        "Protocolo de defesa engajado, senhor. Encerrando processos não-essenciais e ativando o monitor.",
    }),
  },
  {
    intent: "screenshot",
    match: /(screenshot|captura de tela|tirar print|print da tela)/i,
    build: () => ({
      intent: "screenshot",
      pcCommand: "screenshot",
      reply: "Capturando a tela.",
    }),
  },
  {
    intent: "system_status",
    match: /(status do sistema|system status|como esta o sistema|diagnostic)/i,
    build: () => ({
      intent: "system_status",
      pcCommand: "system_status",
      reply: "Executando diagnóstico do sistema.",
    }),
  },
  {
    intent: "lock_pc",
    match: /(bloquear (?:pc|tela|computador)|lock (?:pc|screen))/i,
    build: () => ({
      intent: "lock_pc",
      pcCommand: "lock_pc",
      reply: "Bloqueando a estação, senhor.",
    }),
  },

  // ─── N8N / External agent intents ────────────────────────────────────────────
  {
    intent: "gmail_send",
    match: /(?:manda|mandar|enviar?|send|escreve|escrever|redige|redigir|compõe|compor)\s+(?:um\s+)?(?:email|e-mail|mensagem|correio)/i,
    build: () => ({
      intent: "gmail_send",
      pcCommand: null,
      reply: "Encaminhando para o agente de email, senhor.",
    }),
  },
  {
    intent: "gmail_read",
    match: /(?:ler?|lê|checar?|checa|verificar?|verifica)\s+(?:(?:meus?|os?|as?)\s+)?(?:emails?|e-mails?|caixa de entrada|inbox)/i,
    build: () => ({
      intent: "gmail_read",
      pcCommand: null,
      reply: "Consultando seus emails, senhor.",
    }),
  },
  {
    intent: "calendar_create",
    match: /(?:criar?|cria|agendar?|agenda|adicionar?|adiciona|marcar?|marca)\s+(?:um\s+)?(?:evento|reunião|reuniao|compromisso|meeting|lembrete|reminder)/i,
    build: () => ({
      intent: "calendar_create",
      pcCommand: null,
      reply: "Criando evento na agenda, senhor.",
    }),
  },
  {
    intent: "calendar_list",
    match: /(?:(?:quais?|quê|que)\s+)?(?:eventos?|compromissos?|reuniões?|reunioes?|meetings?)\s+(?:tenho|terei|existem|tem)?\s*(?:hoje|amanhã|amanha|essa semana|this week)?/i,
    build: () => ({
      intent: "calendar_list",
      pcCommand: null,
      reply: "Verificando sua agenda, senhor.",
    }),
  },
  {
    intent: "web_search",
    match: /(?:pesquisar?|pesquisa|buscar?|busca|procurar?|procura|search|googlar?|googla)\s+(.+)/i,
    build: (_input, m) => ({
      intent: "web_search",
      pcCommand: null,
      reply: `Pesquisando "${m[1].trim()}", senhor.`,
    }),
  },
];

export function matchCommand(input: string): CommandIntent | null {
  if (!input.trim()) return null;
  // Strip common speech filler words first so natural phrases like
  // "Jarvis, por favor abra a página do github" match correctly.
  const text = stripFillers(input.trim());
  if (!text) return null;
  for (const p of PATTERNS) {
    const m = text.match(p.match);
    if (m) return p.build(text, m);
  }
  return null;
}

export const QUICK_ACTIONS = [
  { id: "open_chrome", label: "Abrir Chrome", text: "abrir chrome" },
  { id: "open_calc", label: "Calculadora", text: "abrir calculadora" },
  { id: "open_notepad", label: "Editor", text: "abrir notepad" },
  { id: "media_play_pause", label: "Play / Pause", text: "spotify play pause" },
  { id: "media_next", label: "Próxima", text: "próxima música" },
  { id: "screenshot", label: "Screenshot", text: "tirar print da tela" },
  { id: "lock_pc", label: "Bloquear PC", text: "bloquear pc" },
  { id: "defense_mode", label: "Protocolo de Defesa", text: "ativar protocolo de defesa" },
] as const;
