export interface CommandIntent {
  intent: string;
  pcCommand: string | null;
  openUrl?: string;
  fetchUrl?: string;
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

  // ─── Goal / Project memory registration ──────────────────────────────────────
  {
    intent: "goal_register",
    match:
      /(?:registrar?|anotar?|salvar?|guardar?|memorizar?)\s+(?:(?:meu|este|esse|novo)\s+)?(?:objetivo|meta|propósito|alvo)\s*[:\-]?\s*(.+)/i,
    build: (_input, m) => {
      const goal = (m[1] ?? "").trim().replace(/\.$/, "");
      return {
        intent: "goal_register",
        pcCommand: null,
        fetchUrl: `__goal__:${goal}`,
        reply: `Objetivo registrado na memória de longo prazo: "${goal}", senhor.`,
      };
    },
  },
  {
    intent: "project_register",
    match:
      /(?:registrar?|anotar?|salvar?|guardar?|memorizar?)\s+(?:(?:meu|este|esse|novo)\s+)?(?:projeto|projeto)\s*[:\-]?\s*(.+)/i,
    build: (_input, m) => {
      const project = (m[1] ?? "").trim().replace(/\.$/, "");
      return {
        intent: "project_register",
        pcCommand: null,
        fetchUrl: `__goal__:projeto||${project}`,
        reply: `Projeto "${project}" adicionado à memória de longo prazo, senhor.`,
      };
    },
  },
  {
    intent: "goals_list",
    match:
      /(?:meus?\s+(?:objetivos?|metas?|projetos?)|listar?\s+(?:objetivos?|metas?|projetos?)|o\s+que\s+(?:eu\s+quero|estou\s+buscando|tenho\s+planejado))/i,
    build: () => ({
      intent: "goals_list",
      pcCommand: null,
      fetchUrl: `__goal__:list`,
      reply: "Consultando seus objetivos e projetos registrados, senhor.",
    }),
  },

  // ─── Weather ─────────────────────────────────────────────────────────────────
  {
    intent: "weather",
    match: /(?:(?:como\s+(?:está|tá|vai|fica)\s+(?:o\s+)?(?:clima|tempo))|(?:clima|tempo|previsão|temperatura|vai\s+chover))\s+(?:em|de|para|hoje|amanhã)?\s*(.+)?/i,
    build: (_input, m) => {
      const city = (m[1] ?? "").trim().replace(/\.$/, "") || "local";
      return {
        intent: "weather",
        pcCommand: null,
        fetchUrl: `__weather__:${city}`,
        reply: `Consultando condições meteorológicas${city !== "local" ? ` para ${city}` : ""}, senhor.`,
      };
    },
  },
  {
    intent: "weather",
    match: /(?:previsão\s+do\s+tempo|previsão\s+(?:para|de))\s*(.+)?/i,
    build: (_input, m) => {
      const city = (m[1] ?? "").trim().replace(/\.$/, "") || "local";
      return {
        intent: "weather",
        pcCommand: null,
        fetchUrl: `__weather__:${city}`,
        reply: `Buscando previsão do tempo${city !== "local" ? ` para ${city}` : ""}, senhor.`,
      };
    },
  },

  // ─── Translation ─────────────────────────────────────────────────────────────
  {
    intent: "translation",
    match: /(?:traduzir?|traduza|translate)\s+(.+?)\s+(?:para|into|to|em)\s+([\wÀ-ú\s]+)$/i,
    build: (_input, m) => {
      const text = (m[1] ?? "").trim();
      const lang = (m[2] ?? "").trim();
      return {
        intent: "translation",
        pcCommand: null,
        fetchUrl: `__translate__:${lang}||${text}`,
        reply: `Traduzindo para ${lang}, senhor.`,
      };
    },
  },
  {
    intent: "translation",
    match: /como\s+(?:se\s+)?(?:diz|fala|escreve)\s+["']?(.+?)["']?\s+em\s+([\wÀ-ú\s]+)$/i,
    build: (_input, m) => {
      const text = (m[1] ?? "").trim();
      const lang = (m[2] ?? "").trim();
      return {
        intent: "translation",
        pcCommand: null,
        fetchUrl: `__translate__:${lang}||${text}`,
        reply: `Consultando a tradução em ${lang}, senhor.`,
      };
    },
  },

  // ─── Shopping / Prices ───────────────────────────────────────────────────────
  {
    intent: "shopping",
    match: /(?:preço|valor|quanto\s+custa?|onde\s+comprar|buscar?\s+preços?\s+(?:de|do|da)?|sugest[aã]o\s+de\s+compra)\s+(.+)/i,
    build: (_input, m) => {
      const query = (m[1] ?? "").trim().replace(/\.$/, "");
      return {
        intent: "shopping",
        pcCommand: null,
        fetchUrl: `__lifestyle__:shopping||${query}`,
        reply: `Pesquisando preços e opções para ${query}, senhor.`,
      };
    },
  },

  // ─── Routes / Navigation ─────────────────────────────────────────────────────
  {
    intent: "routes",
    match: /(?:rota|caminho|direç[õo]es?|como\s+(?:chegar|ir)|navegar)\s+(?:para|até|pra)\s+(.+)/i,
    build: (_input, m) => {
      const dest = (m[1] ?? "").trim().replace(/\.$/, "");
      const url = `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(dest)}`;
      return {
        intent: "routes",
        pcCommand: null,
        openUrl: url,
        reply: `Abrindo rota para ${dest} no Google Maps, senhor.`,
      };
    },
  },

  // ─── Music suggestions ───────────────────────────────────────────────────────
  {
    intent: "music_suggest",
    match: /(?:recomendar?|sugerir?|sugest[aã]o\s+de|indicar?)\s+(?:música|musica|playlist|som|artista|banda)\s*(?:de|para|sobre)?\s*(.+)?/i,
    build: (_input, m) => {
      const context = (m[1] ?? "").trim().replace(/\.$/, "") || "bom gosto";
      return {
        intent: "music_suggest",
        pcCommand: null,
        fetchUrl: `__lifestyle__:music||${context}`,
        reply: `Gerando sugestões musicais para ${context}, senhor.`,
      };
    },
  },

  // ─── Exercise ────────────────────────────────────────────────────────────────
  {
    intent: "exercise",
    match: /(?:exerc[ií]cio|treino|atividade\s+f[ií]sica|sugest[aã]o\s+de\s+exerc[ií]cio|workout)\s*(?:para|de)?\s*(.+)?/i,
    build: (_input, m) => {
      const goal = (m[1] ?? "").trim().replace(/\.$/, "") || "saúde geral";
      return {
        intent: "exercise",
        pcCommand: null,
        fetchUrl: `__lifestyle__:exercise||${goal}`,
        reply: `Montando plano de exercícios para ${goal}, senhor.`,
      };
    },
  },

  // ─── Study / Learning ────────────────────────────────────────────────────────
  {
    intent: "study",
    match: /(?:plano\s+de\s+estudos?|sugest[aã]o\s+de\s+estudo|estudar|aprender|curriculum)\s+(?:de|sobre|para)?\s+(.+)/i,
    build: (_input, m) => {
      const topic = (m[1] ?? "").trim().replace(/\.$/, "");
      return {
        intent: "study",
        pcCommand: null,
        fetchUrl: `__lifestyle__:study||${topic}`,
        reply: `Criando plano de estudos para ${topic}, senhor.`,
      };
    },
  },

  // ─── Daily Routine ───────────────────────────────────────────────────────────
  {
    intent: "routine",
    match: /(?:rotina\s+di[aá]ria|minha\s+rotina|sugerir?\s+rotina|organizar\s+meu\s+dia|montar\s+rotina)/i,
    build: () => ({
      intent: "routine",
      pcCommand: null,
      fetchUrl: `__lifestyle__:routine||`,
      reply: "Elaborando sugestão de rotina personalizada, senhor.",
    }),
  },

  // ─── Sentiment analysis ──────────────────────────────────────────────────────
  {
    intent: "sentiment",
    match: /(?:analisar?\s+sentimento|qual\s+(?:o|é\s+o)\s+sentimento|tom\s+(?:emocional|de))\s+(?:d[aeo]\s+)?(.+)/i,
    build: (_input, m) => {
      const text = (m[1] ?? "").trim().replace(/\.$/, "");
      return {
        intent: "sentiment",
        pcCommand: null,
        fetchUrl: `__lifestyle__:sentiment||${text}`,
        reply: "Analisando o sentimento do texto, senhor.",
      };
    },
  },

  // ─── Finance / Spending ──────────────────────────────────────────────────────
  {
    intent: "finance_log",
    match: /(?:gastei|gasto|despesa|registrar?\s+gasto|anotar?\s+despesa)\s+(?:r\$\s*)?(\d+(?:[,. ]\d+)?)\s*(?:reais|R\$)?\s*(?:(?:n?[oa]|em)\s+)?(.+)?/i,
    build: (_input, m) => {
      const amount = (m[1] ?? "0").replace(",", ".");
      const category = (m[2] ?? "geral").trim().replace(/\.$/, "");
      return {
        intent: "finance_log",
        pcCommand: null,
        fetchUrl: `__finance__:log||${amount}||${category}`,
        reply: `Registrando gasto de R$ ${amount} em ${category}, senhor.`,
      };
    },
  },
  {
    intent: "finance_summary",
    match: /(?:resumo|relat[oó]rio)\s+(?:d[eo]s?\s+)?(?:gastos?|despesas?|finanças?|financeiro)/i,
    build: () => ({
      intent: "finance_summary",
      pcCommand: null,
      fetchUrl: `__finance__:summary||`,
      reply: "Gerando relatório financeiro, senhor.",
    }),
  },

  // ─── Health monitoring ───────────────────────────────────────────────────────
  {
    intent: "health_log",
    match: /(?:registrar?|anotar?)\s+(?:meu\s+)?(?:peso|press[aã]o|glicemia|batimento|sono|humor|calorias)\s+(.+)/i,
    build: (_input, m) => {
      const data = (m[0] ?? "").replace(/^(?:registrar?|anotar?)\s+(?:meu\s+)?/i, "").trim();
      return {
        intent: "health_log",
        pcCommand: null,
        fetchUrl: `__lifestyle__:health||${data}`,
        reply: `Registrando métrica de saúde: ${data}, senhor.`,
      };
    },
  },

  // ─── Productivity analysis ───────────────────────────────────────────────────
  {
    intent: "productivity",
    match: /(?:an[aá]lise|analisar?)\s+(?:de\s+)?(?:produtividade|minha\s+semana|meu\s+desempenho|minha\s+performance)/i,
    build: () => ({
      intent: "productivity",
      pcCommand: null,
      fetchUrl: `__lifestyle__:productivity||`,
      reply: "Analisando seus padrões de produtividade, senhor.",
    }),
  },

  // ─── IoT stubs (routes to N8N or webhook) ────────────────────────────────────
  {
    intent: "iot_lights",
    match: /(?:ligar?|desligar?|acender?|apagar?|dimmer?|ajustar?)\s+(?:a\s+)?(?:luz|lâmpada|iluminação)\s*(?:d[aeo]\s+)?(.+)?/i,
    build: (_input, m) => {
      const room = (m[1] ?? "").trim().replace(/\.$/, "") || "ambiente";
      return {
        intent: "iot_lights",
        pcCommand: null,
        fetchUrl: `__iot__:lights||${(m[0] ?? "").toLowerCase()}`,
        reply: `Enviando comando de iluminação para ${room}, senhor.`,
      };
    },
  },
  {
    intent: "iot_thermostat",
    match: /(?:ajustar?|configurar?|mudar?)\s+(?:a\s+)?(?:temperatura|termostato|ar.condiciona[do])\s*(?:para)?\s*(\d+)?/i,
    build: (_input, m) => {
      const temp = m[1] ?? "";
      return {
        intent: "iot_thermostat",
        pcCommand: null,
        fetchUrl: `__iot__:thermostat||${temp}`,
        reply: temp
          ? `Ajustando temperatura para ${temp}°C, senhor.`
          : "Consultando configuração do termostato, senhor.",
      };
    },
  },

  // ─── Multiple users ───────────────────────────────────────────────────────────
  {
    intent: "switch_user",
    match: /(?:mudar|trocar|alternar)\s+(?:para\s+)?(?:o\s+)?(?:usu[aá]rio|perfil|conta)\s+(.+)/i,
    build: (_input, m) => {
      const user = (m[1] ?? "").trim().replace(/\.$/, "");
      return {
        intent: "switch_user",
        pcCommand: null,
        reply: `Alternando para o perfil de ${user}. Acesse o painel de Treinamento para gerenciar perfis, senhor.`,
        openUrl: undefined,
      };
    },
  },

  // ─── WhatsApp ─────────────────────────────────────────────────────────────────
  // "enviar mensagem no whatsapp para 11999998888 Olá, tudo bem?"
  // "mandar zap para João: oi"
  {
    intent: "whatsapp_send",
    match:
      /(?:(?:enviar?|envie|manda|mandar|send)\s+)?(?:mensagem|msg|zap|wpp)\s+(?:no\s+)?(?:whatsapp|zap|wpp)?\s*(?:para?|pra)\s+([+\d\s().,-]+|[\wÀ-ú\s]+?)\s*[,:][ ]?(.+)/i,
    build: (_input, m) => {
      const contact = (m[1] ?? "").trim();
      const message = (m[2] ?? "").trim();
      const digits = contact.replace(/\D/g, "");
      const phone = digits.length >= 8
        ? (digits.startsWith("55") ? digits : `55${digits}`)
        : null;
      const url = phone
        ? `https://wa.me/${phone}?text=${encodeURIComponent(message)}`
        : `https://web.whatsapp.com/`;
      const spoken = phone
        ? `Abrindo conversa com ${contact} no WhatsApp, senhor. A mensagem "${message}" está pré-preenchida.`
        : `Abrindo WhatsApp Web, senhor. Selecione o contato "${contact}" e envie: "${message}"`;
      return { intent: "whatsapp_send", pcCommand: null, openUrl: url, reply: spoken };
    },
  },
  // "abrir whatsapp com João" / "abrir zap para 11999998888"
  {
    intent: "whatsapp_open",
    match:
      /(?:abrir?|abre|open)\s+(?:o\s+)?(?:whatsapp|zap|wpp)\s+(?:com|para?|pra)\s+(.+)/i,
    build: (_input, m) => {
      const contact = (m[1] ?? "").trim();
      const digits = contact.replace(/\D/g, "");
      const phone = digits.length >= 8
        ? (digits.startsWith("55") ? digits : `55${digits}`)
        : null;
      const url = phone
        ? `https://wa.me/${phone}`
        : `https://web.whatsapp.com/`;
      return {
        intent: "whatsapp_open",
        pcCommand: null,
        openUrl: url,
        reply: phone
          ? `Abrindo WhatsApp com ${contact}, senhor.`
          : `Abrindo WhatsApp Web, senhor. Procure "${contact}" na lista de contatos.`,
      };
    },
  },

  // ─── Fetch & summarize a URL server-side ──────────────────────────────────────
  // "o que diz o site globo.com" / "resumir página da bbc.com" / "leia o artigo em ..."
  {
    intent: "fetch_url_content",
    match:
      /(?:(?:o\s+que|o\s+quê)\s+(?:diz|fala|tem|está)\s+(?:n?[oa]\s+)?(?:site\s+)?|conteúdo\s+d[aeo]\s+|resumi[rr]?\s+(?:[ao]\s+)?(?:site|página|artigo|conteúdo)\s+d[ae]\s+|lei[ae]?\s+(?:[ao]\s+)?(?:site|artigo|página)\s+)(.+)/i,
    build: (_input, m) => {
      const raw = (m[1] ?? "").trim().replace(/\.$/, "");
      const url = /^https?:\/\//i.test(raw) ? raw : `https://${raw}`;
      return {
        intent: "fetch_url_content",
        pcCommand: null,
        fetchUrl: url,
        reply: `Acessando e analisando ${raw}, senhor. Aguarde um momento.`,
      };
    },
  },

  // ─── Smart news/source search (server-side, validated) ───────────────────────
  // "notícias da Rede Globo" / "últimas notícias sobre IA" / "buscar notícias de tecnologia"
  {
    intent: "news_search",
    match:
      /(?:(?:últimas?\s+)?notícias?\s+(?:d[aeo]\s+|sobre\s+|de\s+)?(.+)|buscar?\s+notícias?\s+(?:d[aeo]\s+|sobre\s+)?(.+)|pesquisar?\s+notícias?\s+(?:sobre\s+)?(.+))/i,
    build: (_input, m) => {
      const query = ((m[1] ?? m[2] ?? m[3]) || "").trim().replace(/\.$/, "");
      return {
        intent: "news_search",
        pcCommand: null,
        fetchUrl: `__search__:${query}`,
        reply: `Pesquisando notícias sobre "${query}" com validação de fontes, senhor.`,
      };
    },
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
