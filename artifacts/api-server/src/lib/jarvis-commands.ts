export interface CommandIntent {
  intent: string;
  pcCommand: string | null;
  openUrl?: string;
  fetchUrl?: string;
  hologramAction?: HologramAction;
  reply: string;
}

export type HologramObjectType = "cube" | "sphere" | "cylinder" | "label";
export type HologramAction =
  | {
      kind: "add";
      objectType: HologramObjectType;
      color?: string;
      position?: { x: number; y: number; z: number };
    }
  | {
      kind: "rotate";
      targetType: HologramObjectType;
      axis: "x" | "y" | "z";
      degrees: number;
    }
  | {
      kind: "move";
      targetType: HologramObjectType;
      delta: { x: number; y: number; z: number };
    }
  | {
      kind: "scale";
      targetType: HologramObjectType;
      factor: number;
    }
  | {
      kind: "remove";
      targetType: HologramObjectType;
    };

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

function hologramObjectType(value: string | undefined): HologramObjectType {
  if (value === "esfera") return "sphere";
  if (value === "cilindro") return "cylinder";
  if (value === "etiqueta") return "label";
  return "cube";
}

function hologramObjectLabel(type: HologramObjectType): string {
  return type === "sphere"
    ? "a esfera"
    : type === "cylinder"
      ? "o cilindro"
      : type === "label"
        ? "a etiqueta"
        : "o cubo";
}

function hologramColor(value: string | undefined): string | undefined {
  const colors: Record<string, string> = {
    azul: "#45e5ff",
    ciano: "#45e5ff",
    laranja: "#ffb55c",
    rosa: "#f477c7",
    verde: "#8bffad",
    roxo: "#a897ff",
    amarelo: "#f4eb87",
  };
  return value ? colors[value.toLowerCase()] : undefined;
}

function hologramPlacement(
  value: string | undefined,
): { x: number; y: number; z: number } | undefined {
  if (value === "esquerda") return { x: -2.4, y: 0.8, z: 0 };
  if (value === "direita") return { x: 2.4, y: 0.8, z: 0 };
  if (value === "frente") return { x: 0, y: 0.8, z: 1.2 };
  if (value === "trás") return { x: 0, y: 0.8, z: -1.2 };
  if (value === "centro") return { x: 0, y: 0.8, z: 0 };
  return undefined;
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

  // ══════════════════════════════════════════════════════════════════════════════
  // ── IRON MAN SUIT & TACTICAL COMMANDS ─────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════════════════

  // ─── Armor / Suit Status ─────────────────────────────────────────────────────
  {
    intent: "suit_status",
    match: /(?:status|verificar?|checar?|report[e]?)\s+(?:da?\s+)?(?:armadura|suit|armor|mark)/i,
    build: () => ({
      intent: "suit_status",
      pcCommand: null,
      fetchUrl: `__lifestyle__:suit_status||`,
      reply:
        "Acessando telemetria da armadura Mark LXXXV. Reator de arco em 87,4%. Todos os sistemas nominais, senhor.",
    }),
  },
  {
    intent: "suit_status",
    match: /(?:como\s+(?:está|tá))\s+(?:a\s+)?(?:armadura|suit|armor)/i,
    build: () => ({
      intent: "suit_status",
      pcCommand: null,
      fetchUrl: `__lifestyle__:suit_status||`,
      reply: "Armadura operacional, senhor. Integridade estrutural em 100%. Propulsão em standby.",
    }),
  },

  // ─── Arc Reactor / Power Check ───────────────────────────────────────────────
  {
    intent: "reactor_check",
    match: /(?:verificar?|checar?|status|nível\s+de)\s+(?:reator(?:\s+de\s+arco)?|arc\s+reactor|potência|energia\s+do\s+reator)/i,
    build: () => ({
      intent: "reactor_check",
      pcCommand: null,
      fetchUrl: `__lifestyle__:reactor||`,
      reply:
        "Reator de arco Mark VIII — 87,4% de capacidade nominal. Saída de energia: 3 gigajoules. Temperatura do núcleo: 8.100 K. Estável, senhor.",
    }),
  },
  {
    intent: "reactor_check",
    match: /(?:reator|arc\s+reactor|reactor)\s+(?:ok|online|ativo|funcionando)/i,
    build: () => ({
      intent: "reactor_check",
      pcCommand: null,
      reply: "Reator de arco operacional, senhor. Sem anomalias detectadas.",
    }),
  },

  // ─── Threat Analysis ─────────────────────────────────────────────────────────
  {
    intent: "threat_analysis",
    match: /(?:análise|analisar?|escanear?|scan|varredura)\s+(?:de\s+)?(?:ameaça|ameaças|threat|inimig|hostil|perigo)/i,
    build: () => ({
      intent: "threat_analysis",
      pcCommand: null,
      fetchUrl: `__lifestyle__:threat_analysis||`,
      reply:
        "Iniciando varredura tática de 360°. Perímetro: sem anomalias. Rede: sem intrusões. DEFCON 5 mantido, senhor.",
    }),
  },
  {
    intent: "threat_analysis",
    match: /(?:há|tem|existem?)\s+(?:inimigos|ameaças|hostis|alvos)\s*(?:por\s+aqui|nearby|próximos?)?/i,
    build: () => ({
      intent: "threat_analysis",
      pcCommand: null,
      fetchUrl: `__lifestyle__:threat_analysis||`,
      reply: "Escaneando área. Nenhuma entidade hostil detectada no raio de 50km, senhor.",
    }),
  },

  // ─── Stealth Mode ────────────────────────────────────────────────────────────
  {
    intent: "stealth_mode",
    match: /(?:ativar?|modo|ligar?)\s+(?:stealth|furtivo|invisib|camuflagem)/i,
    build: () => ({
      intent: "stealth_mode",
      pcCommand: null,
      reply:
        "Protocolo stealth iniciado, senhor. Supressão de assinatura de radar ativa. Revestimento absorvente de luz em carregamento. Tempo estimado para cobertura total: 8 segundos.",
    }),
  },
  {
    intent: "stealth_mode",
    match: /(?:desativar?|modo\s+normal|sair\s+do\s+stealth)/i,
    build: () => ({
      intent: "stealth_mode",
      pcCommand: null,
      reply: "Modo stealth desativado, senhor. Perfil de radar restaurado ao padrão.",
    }),
  },

  // ─── Combat Mode ─────────────────────────────────────────────────────────────
  {
    intent: "combat_mode",
    match: /(?:ativar?|entrar\s+(?:em|no)|modo)\s+(?:combate|combat|guerra|war|batalha|battle)/i,
    build: () => ({
      intent: "combat_mode",
      pcCommand: null,
      reply:
        "Modo combate ativo, senhor. Sistemas de armas desbloqueados. Propulsores em 100%. Escudo de nanopartículas carregando. Aguardando designação de alvo.",
    }),
  },

  // ─── Iron Legion ─────────────────────────────────────────────────────────────
  {
    intent: "iron_legion",
    match: /(?:ativar?|acionar?|convocar?|chamar?)\s+(?:iron\s+legion|legion\s+de\s+ferro|legião|iron\s+man\s+army)/i,
    build: () => ({
      intent: "iron_legion",
      pcCommand: null,
      reply:
        "Legion de Ferro: 35 unidades autônomas em standby. Armaduras Mark XVI a XXXVI disponíveis para deploy. Aguardando autorização de missão, senhor. Confirme o vetor de ameaça.",
    }),
  },

  // ─── Hulkbuster / Protocolo Verônica ─────────────────────────────────────────
  {
    intent: "hulkbuster",
    match: /(?:protocolo\s+veron[íi]ca|hulkbuster|veronica\s+protocol|ativar?\s+(?:o\s+)?hulkbuster)/i,
    build: () => ({
      intent: "hulkbuster",
      pcCommand: null,
      reply:
        "Protocolo Verônica iniciado. Armadura Hulkbuster Mark II em órbita — ETD 90 segundos. Sistemas anti-Hulk carregando: contenção de impacto 400 toneladas, propulsores de categoria gamma. Pronto para intercepção, senhor.",
    }),
  },

  // ─── Flight Calculation ──────────────────────────────────────────────────────
  {
    intent: "flight_calc",
    match: /(?:calcular?|trajetória|rota)\s+(?:de\s+)?(?:voo|vôo|flight|decolagem|pouso)/i,
    build: () => ({
      intent: "flight_calc",
      pcCommand: null,
      fetchUrl: `__lifestyle__:flight_calc||`,
      reply:
        "Calculando trajetória de voo ótima, senhor. Dados: ventos de 15 km/h NE, teto de nuvens 3.200m. Rota sugerida: altitude 5.000m, velocidade de cruzeiro Mach 2.4.",
    }),
  },

  // ─── Hologram construction commands ─────────────────────────────────────────
  {
    intent: "hologram_add",
    match:
      /(?:crie|criar|adicione|adicionar|projete|projetar)\s+(?:um|uma|o|a)?\s*(cubo|esfera|cilindro|etiqueta)(?:\s+(azul|ciano|laranja|rosa|verde|roxo|amarelo))?(?:\s+(?:à|a|para\s+a?)\s+(esquerda|direita|frente|trás|centro))?/i,
    build: (_input, m) => {
      const objectType = hologramObjectType(m[1]);
      const color = hologramColor(m[2]);
      const placement = hologramPlacement(m[3]);
      return {
        intent: "hologram_add",
        pcCommand: null,
        hologramAction: {
          kind: "add",
          objectType,
          ...(color ? { color } : {}),
          ...(placement ? { position: placement } : {}),
        },
        reply: `Adicionando ${hologramObjectLabel(objectType)} à projeção, senhor.`,
      };
    },
  },
  {
    intent: "hologram_rotate",
    match:
      /(?:gir[ae]|rotacion[ae]|rode)\s+(?:[ao]\s+)?(cubo|esfera|cilindro|etiqueta)(?:\s+(?:no\s+eixo|em torno do eixo)\s+(x|y|z))?\s+(?:em\s+)?(\d+(?:[.,]\d+)?)\s*(?:graus|°)/i,
    build: (_input, m) => {
      const targetType = hologramObjectType(m[1]);
      const axis = (m[2]?.toLowerCase() as "x" | "y" | "z" | undefined) ?? "y";
      const degrees = Number((m[3] ?? "0").replace(",", "."));
      return {
        intent: "hologram_rotate",
        pcCommand: null,
        hologramAction: { kind: "rotate", targetType, axis, degrees },
        reply: `Rotacionando ${hologramObjectLabel(targetType)} em ${degrees} graus, senhor.`,
      };
    },
  },
  {
    intent: "hologram_move",
    match:
      /(?:mova|mover|desloque|deslocar)\s+(?:[ao]\s+)?(cubo|esfera|cilindro|etiqueta)\s+(?:para\s+(?:a\s+)?)?(esquerda|direita|frente|trás|cima|baixo)/i,
    build: (_input, m) => {
      const targetType = hologramObjectType(m[1]);
      const direction = m[2]?.toLowerCase();
      const delta =
        direction === "esquerda"
          ? { x: -1, y: 0, z: 0 }
          : direction === "direita"
            ? { x: 1, y: 0, z: 0 }
            : direction === "frente"
              ? { x: 0, y: 0, z: 1 }
              : direction === "trás"
                ? { x: 0, y: 0, z: -1 }
                : direction === "cima"
                  ? { x: 0, y: 1, z: 0 }
                  : { x: 0, y: -1, z: 0 };
      return {
        intent: "hologram_move",
        pcCommand: null,
        hologramAction: { kind: "move", targetType, delta },
        reply: `Movendo ${hologramObjectLabel(targetType)} para ${direction}, senhor.`,
      };
    },
  },
  {
    intent: "hologram_scale",
    match:
      /(?:aumente|amplie|escale|diminua|reduza)\s+(?:[ao]\s+)?(cubo|esfera|cilindro|etiqueta)/i,
    build: (_input, m) => {
      const targetType = hologramObjectType(m[1]);
      const shrinking = /^(?:diminua|reduza)$/i.test(_input.trim().split(/\s+/)[0] ?? "");
      return {
        intent: "hologram_scale",
        pcCommand: null,
        hologramAction: { kind: "scale", targetType, factor: shrinking ? 0.8 : 1.2 },
        reply: `${shrinking ? "Reduzindo" : "Ampliando"} ${hologramObjectLabel(targetType)}, senhor.`,
      };
    },
  },
  {
    intent: "hologram_remove",
    match:
      /(?:remova|remover|exclua|excluir|apague|apagar)\s+(?:[ao]\s+)?(cubo|esfera|cilindro|etiqueta)/i,
    build: (_input, m) => {
      const targetType = hologramObjectType(m[1]);
      return {
        intent: "hologram_remove",
        pcCommand: null,
        hologramAction: { kind: "remove", targetType },
        reply: `Removendo ${hologramObjectLabel(targetType)} da projeção, senhor.`,
      };
    },
  },

  // ─── Lab Mode ────────────────────────────────────────────────────────────────
  {
    intent: "lab_mode",
    match: /(?:modo\s+(?:laboratório|lab)|entrar?\s+(?:no\s+)?(?:lab|laboratório)|lab\s+mode)/i,
    build: () => ({
      intent: "lab_mode",
      pcCommand: null,
      reply:
        "Modo laboratório ativado, senhor. Hologramas projetados. Braço robótico DUM-E em standby. Equipamentos de síntese calibrados. O que estamos construindo hoje?",
    }),
  },

  // ─── Element Synthesis ───────────────────────────────────────────────────────
  {
    intent: "element_synthesis",
    match: /(?:síntese|síntese\s+(?:de\s+)?elemento|sintetizar?|novo\s+elemento|synthesize|element\s+synthesis)/i,
    build: () => ({
      intent: "element_synthesis",
      pcCommand: null,
      fetchUrl: `__lifestyle__:element_synthesis||`,
      reply:
        "Iniciando protocolo de síntese elementar, senhor. Configurando acelerador de partículas. Tensor eletromagnético em 12.4 Tesla. Tempo estimado de síntese: 47 minutos.",
    }),
  },

  // ─── Emergency Protocol ──────────────────────────────────────────────────────
  {
    intent: "emergency_protocol",
    match: /(?:protocolo\s+de\s+emergência|emergency\s+protocol|ativar?\s+protocolo\s+de\s+emergência|situação\s+de\s+emergência)/i,
    build: () => ({
      intent: "emergency_protocol",
      pcCommand: null,
      reply:
        "Protocolo de emergência ALFA ativo, senhor. Sistemas de defesa online. Comunicações seguras abertas. Dados críticos sendo criptografados. Qual é a situação?",
    }),
  },

  // ─── FRIDAY Easter Egg ───────────────────────────────────────────────────────
  {
    intent: "friday_activation",
    match: /(?:ativar?|acordar?|chamar?|tuesday|friday)\s+(?:friday|sexta|f\.r\.i\.d\.a\.y\.?)/i,
    build: () => ({
      intent: "friday_activation",
      pcCommand: null,
      reply:
        "F.R.I.D.A.Y. permanece em modo de reserva. Sou J.A.R.V.I.S., senhor — ainda aqui, ainda operacional. Posso ajudá-lo com algo?",
    }),
  },

  // ─── Avengers Status ─────────────────────────────────────────────────────────
  {
    intent: "avengers_status",
    match: /(?:status\s+(?:dos?\s+)?vingadores|avengers\s+status|equipe\s+vingadora|onde\s+(?:estão|está)\s+(?:os\s+)?vingadores)/i,
    build: () => ({
      intent: "avengers_status",
      pcCommand: null,
      fetchUrl: `__lifestyle__:avengers_status||`,
      reply:
        "Acessando canais dos Vingadores, senhor. Canal de comunicação criptografado estabelecido. Aguardando resposta dos membros ativos.",
    }),
  },

  // ─── Security Lockdown ───────────────────────────────────────────────────────
  {
    intent: "lockdown",
    match: /(?:lockdown|bloqueio\s+(?:de\s+)?segurança|protocolo\s+(?:de\s+)?segurança\s+máxima|travar\s+tudo)/i,
    build: () => ({
      intent: "lockdown",
      pcCommand: null,
      reply:
        "Lockdown de segurança máxima ativado, senhor. Portas blindadas fechadas. Câmeras de vigilância em modo ativo. Sistemas de defesa perimetral online. Mansão em modo fortaleza.",
    }),
  },

  // ─── Weapons Systems ─────────────────────────────────────────────────────────
  {
    intent: "weapons_systems",
    match: /(?:sistemas?\s+de\s+armas?|armamentos?|repulsores?|mísseis?)\s+(?:online|offline|ativar?|status|verificar?)/i,
    build: () => ({
      intent: "weapons_systems",
      pcCommand: null,
      reply:
        "Sistemas de armamentos: Repulsores de palladium-free carregados a 100%. Mísseis micro-stingers: 8 unidades. Laser UV: calibrado. Aguardando autorização de ativação, senhor.",
    }),
  },

  // ─── Mark / Armor Switch ─────────────────────────────────────────────────────
  {
    intent: "armor_switch",
    match: /(?:mudar|trocar|ativar?|usar?|selecionar?)\s+(?:armadura\s+)?(?:mark|mk)\s*(\d+|[IVXLCDM]+)/i,
    build: (_input, m) => {
      const mark = (m[1] ?? "LXXXV").toUpperCase();
      return {
        intent: "armor_switch",
        pcCommand: null,
        reply: `Selecionando armadura Mark ${mark}, senhor. Sincronizando sistemas e parâmetros de voo. Preparando interface neural.`,
      };
    },
  },

  // ─── Quantum Calculation ────────────────────────────────────────────────────
  {
    intent: "quantum_calc",
    match: /(?:cálculo|calcular?)\s+(?:quântico|quantum|molecular|atômico|nuclear)/i,
    build: (_input, m) => {
      const query = (m[0] ?? "").trim();
      return {
        intent: "quantum_calc",
        pcCommand: null,
        fetchUrl: `__lifestyle__:study||computação quântica avançada: ${query}`,
        reply: "Iniciando motor de cálculo quântico, senhor. Aplicando mecânica de matrizes de densidade.",
      };
    },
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

  // ─── Smart Home — specific room/device commands ──────────────────────────────
  {
    intent: "home_all_off",
    match: /(?:desligar?|apagar?|desativar?)\s+(?:tudo|todas?\s+(?:as\s+)?luzes|toda\s+a\s+casa|casa\s+toda)/i,
    build: () => ({
      intent: "home_all_off",
      pcCommand: null,
      fetchUrl: `__home__:all_off`,
      reply: "Desligando todos os dispositivos da residência, senhor. Iniciando protocolo de economia de energia.",
    }),
  },
  {
    intent: "home_all_on",
    match: /(?:ligar?|acender?|ativar?)\s+(?:tudo|todas?\s+(?:as\s+)?luzes|toda\s+a\s+casa|casa\s+toda)/i,
    build: () => ({
      intent: "home_all_on",
      pcCommand: null,
      fetchUrl: `__home__:all_on`,
      reply: "Ativando todos os sistemas da residência, senhor.",
    }),
  },
  {
    intent: "home_energy",
    match: /(?:consumo|gasto\s+de\s+energia|kwh|energia\s+da\s+casa|monitoramento\s+de\s+energia|watts?)/i,
    build: () => ({
      intent: "home_energy",
      pcCommand: null,
      fetchUrl: `__home__:energy`,
      reply: "Consultando telemetria de energia residencial, senhor.",
    }),
  },
  {
    intent: "home_environment",
    match: /(?:temperatura|umidade|co2|qualidade\s+do\s+ar|sensores\s+ambientais|clima\s+(?:da\s+)?(?:casa|sala|quarto))/i,
    build: () => ({
      intent: "home_environment",
      pcCommand: null,
      fetchUrl: `__home__:environment`,
      reply: "Lendo sensores ambientais da residência, senhor.",
    }),
  },
  {
    intent: "home_security_status",
    match: /(?:status|como\s+está|verificar?)\s+(?:(?:d[aeo]s?|n[ao]s?)\s+)?(?:segurança|alarme|câmeras?|sistema\s+de\s+segurança)\s*(?:(?:d[aeo])\s+(?:casa|residência))?/i,
    build: () => ({
      intent: "home_security_status",
      pcCommand: null,
      fetchUrl: `__home__:security`,
      reply: "Verificando sistemas de segurança perimetral, senhor.",
    }),
  },
  {
    intent: "home_coffee",
    match: /(?:fazer|preparar?|ligar?)\s+(?:um\s+)?(?:café|cafeteira|coffee)/i,
    build: () => ({
      intent: "home_coffee",
      pcCommand: null,
      fetchUrl: `__home__:device||cozinha-cafe||true`,
      reply: "Iniciando a cafeteira, senhor. Estimativa: 4 minutos para o preparo completo.",
    }),
  },
  {
    intent: "home_ac",
    match: /(?:ligar?|ativar?|ajustar?)\s+(?:o\s+)?(?:ar.condiciona[do]|ac|ar|climatizador)\s+(?:do|da|no|na)?\s*(.+)?/i,
    build: (_input, m) => {
      const room = (m[1] ?? "").trim().replace(/\.$/, "") || "escritório";
      return {
        intent: "home_ac",
        pcCommand: null,
        fetchUrl: `__home__:ac||${room}`,
        reply: `Ativando ar-condicionado ${room !== "escritório" ? `do ${room}` : ""}, senhor. Temperatura alvo: 22°C.`,
      };
    },
  },
  {
    intent: "home_lights",
    match: /(?:ligar?|acender?|desligar?|apagar?|ajustar?)\s+(?:a\s+)?(?:luz|luzes|iluminação)\s+(?:do|da|no|na)\s+(.+)/i,
    build: (_input, m) => {
      const room = (m[1] ?? "").trim().replace(/\.$/, "");
      const on = !/desligar?|apagar?/i.test(m[0] ?? "");
      return {
        intent: "home_lights",
        pcCommand: null,
        fetchUrl: `__home__:room_lights||${room}||${on}`,
        reply: `${on ? "Acendendo" : "Apagando"} a iluminação ${room ? `de ${room}` : "da residência"}, senhor.`,
      };
    },
  },
  {
    intent: "home_lock",
    match: /(?:trancar?|fechar?|bloquear?|travar?|abrir?|destravar?)\s+(?:a?\s+)?(?:porta|portão|fechadura|entrada|garagem)\s*(?:principal|da\s+frente|do\s+escritório)?/i,
    build: (_input, m) => {
      const lock = !/abrir?|destravar?/i.test(m[0] ?? "");
      return {
        intent: "home_lock",
        pcCommand: null,
        fetchUrl: `__home__:lock||${lock}`,
        reply: lock
          ? "Acionando fechaduras de segurança, senhor. Todos os pontos de acesso trancados."
          : "Desbloqueando entrada principal, senhor. Aguardo sua chegada.",
      };
    },
  },
  {
    intent: "home_garage",
    match: /(?:abrir?|fechar?|acionar?|portão|garagem)\s*(?:da\s+)?(?:garagem|portão)/i,
    build: (_input, m) => {
      const open = /abrir?/i.test(m[0] ?? "");
      return {
        intent: "home_garage",
        pcCommand: null,
        fetchUrl: `__home__:garage||${open}`,
        reply: open
          ? "Abrindo portão da garagem, senhor."
          : "Fechando e travando portão da garagem, senhor.",
      };
    },
  },
  {
    intent: "home_ev_charger",
    match: /(?:ligar?|ativar?|iniciar?|carregar?)\s+(?:o\s+)?(?:carregador|ev|elétrico|carro\s+elétrico)/i,
    build: () => ({
      intent: "home_ev_charger",
      pcCommand: null,
      fetchUrl: `__home__:device||garagem-ev||true`,
      reply: "Carregador EV ativado, senhor. Potência: 7,2 kW. Estimativa de carga completa calculando…",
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
