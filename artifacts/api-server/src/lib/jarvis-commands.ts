export interface CommandIntent {
  intent: string;
  pcCommand: string | null;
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

export const PATTERNS: Pattern[] = [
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
];

export function matchCommand(input: string): CommandIntent | null {
  const text = input.trim();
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
  {
    id: "media_play_pause",
    label: "Play / Pause",
    text: "spotify play pause",
  },
  { id: "media_next", label: "Próxima", text: "próxima música" },
  { id: "screenshot", label: "Screenshot", text: "tirar print da tela" },
  { id: "lock_pc", label: "Bloquear PC", text: "bloquear pc" },
  {
    id: "defense_mode",
    label: "Protocolo de Defesa",
    text: "ativar protocolo de defesa",
  },
] as const;
