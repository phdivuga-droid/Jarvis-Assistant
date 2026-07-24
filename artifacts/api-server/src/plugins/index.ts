/**
 * Jarvis Plugin Registry
 * Each entry describes one capability module. Status:
 *   "active"           — fully functional, no external config needed
 *   "requires_config"  — needs an env var / API key to activate
 *   "stub"             — framework ready, external hardware/service required
 */

export type PluginStatus = "active" | "requires_config" | "stub";
export type PluginCategory =
  | "communication"
  | "web"
  | "productivity"
  | "media"
  | "iot"
  | "health"
  | "finance"
  | "ai"
  | "social"
  | "system";

export interface JarvisPlugin {
  id: string;
  name: string;
  description: string;
  category: PluginCategory;
  status: PluginStatus;
  /** Env vars needed for "requires_config" plugins */
  requiredConfig?: string[];
  /** Example voice commands */
  examples: string[];
}

export const PLUGIN_REGISTRY: JarvisPlugin[] = [
  // ── Communication ────────────────────────────────────────────────────────────
  {
    id: "whatsapp",
    name: "WhatsApp",
    category: "communication",
    status: "active",
    description: "Envio de mensagens WhatsApp via wa.me deep-link por comando de voz.",
    examples: ["enviar mensagem no WhatsApp para 11999998888: Olá!", "abrir WhatsApp com João"],
  },
  {
    id: "email",
    name: "E-mail (Gmail)",
    category: "communication",
    status: "requires_config",
    requiredConfig: ["N8N_WEBHOOK_GMAIL"],
    description: "Redigir e enviar e-mails via Gmail. Requer N8N configurado.",
    examples: ["enviar e-mail para cliente sobre proposta", "ler meus e-mails"],
  },
  {
    id: "sms",
    name: "SMS",
    category: "communication",
    status: "stub",
    requiredConfig: ["TWILIO_ACCOUNT_SID", "TWILIO_AUTH_TOKEN"],
    description: "Envio de SMS via Twilio. Integração pronta para conectar.",
    examples: ["enviar SMS para 11999998888: Chego em 10 minutos"],
  },
  // ── Web ──────────────────────────────────────────────────────────────────────
  {
    id: "web_search",
    name: "Pesquisa Web",
    category: "web",
    status: "active",
    description: "Busca com DuckDuckGo + validação de fontes + síntese via AI.",
    examples: ["notícias da Rede Globo", "pesquisar notícias sobre IA"],
  },
  {
    id: "web_open",
    name: "Abrir Sites",
    category: "web",
    status: "active",
    description: "Abre qualquer site no navegador por comando de voz.",
    examples: ["abra o YouTube", "abrir o site da globo.com"],
  },
  {
    id: "web_fetch",
    name: "Leitura de Sites",
    category: "web",
    status: "active",
    description: "Acessa URL, extrai texto e resume o conteúdo via AI.",
    examples: ["o que diz o site g1.globo.com", "resumir a página da bbc.com"],
  },
  {
    id: "news",
    name: "Notícias Personalizadas",
    category: "web",
    status: "active",
    description: "Curadoria de notícias com filtro anti-fake-news e fontes verificadas.",
    examples: ["últimas notícias de tecnologia", "notícias de economia hoje"],
  },
  {
    id: "shopping",
    name: "Sugestão de Compras",
    category: "web",
    status: "active",
    description: "Pesquisa preços e sugere onde comprar produtos.",
    examples: ["preço de iPhone 15", "onde comprar notebook bom e barato"],
  },
  {
    id: "routes",
    name: "Rotas e Navegação",
    category: "web",
    status: "active",
    description: "Sugere rotas via Google Maps por voz.",
    examples: ["rota para o aeroporto de Guarulhos", "como ir para o centro"],
  },
  // ── Productivity ─────────────────────────────────────────────────────────────
  {
    id: "agenda",
    name: "Agenda e Lembretes",
    category: "productivity",
    status: "active",
    description: "Cria e lista eventos, reuniões e lembretes.",
    examples: ["agendar reunião amanhã às 14h", "meus compromissos de hoje"],
  },
  {
    id: "tasks",
    name: "Gerenciamento de Tarefas",
    category: "productivity",
    status: "active",
    description: "Criação, listagem e conclusão de tarefas.",
    examples: ["criar tarefa: revisar relatório", "minhas tarefas pendentes"],
  },
  {
    id: "translation",
    name: "Tradução em Tempo Real",
    category: "ai",
    status: "active",
    description: "Traduz textos e frases para qualquer idioma via AI.",
    examples: ["traduzir 'hello world' para português", "como se diz obrigado em japonês"],
  },
  {
    id: "summary",
    name: "Resumos e Tutoriais",
    category: "ai",
    status: "active",
    description: "Resume textos, artigos, documentos e gera tutoriais estruturados.",
    examples: ["resumir este texto: ...", "tutorial de Python para iniciantes"],
  },
  {
    id: "learning",
    name: "Reforço de Aprendizagem",
    category: "ai",
    status: "active",
    description: "Cria planos de estudo, flashcards e revisões personalizadas.",
    examples: ["plano de estudos para AWS", "sugestões de estudo para hoje"],
  },
  {
    id: "productivity_analysis",
    name: "Análise de Produtividade",
    category: "productivity",
    status: "active",
    description: "Analisa padrões de uso, tempo por tarefa e sugere melhorias.",
    examples: ["análise de produtividade da minha semana", "dicas para ser mais produtivo"],
  },
  {
    id: "routine",
    name: "Rotina Diária",
    category: "productivity",
    status: "active",
    description: "Sugere e otimiza rotinas diárias personalizadas.",
    examples: ["sugerir minha rotina do dia", "montar rotina matinal"],
  },
  // ── Finance ──────────────────────────────────────────────────────────────────
  {
    id: "finance",
    name: "Gestão Financeira",
    category: "finance",
    status: "active",
    description: "Registra gastos, gera resumos e dá insights financeiros via AI.",
    examples: ["gastei R$ 50 no almoço", "resumo dos meus gastos esta semana"],
  },
  // ── Media ────────────────────────────────────────────────────────────────────
  {
    id: "media_control",
    name: "Controle de Mídia",
    category: "media",
    status: "active",
    description: "Controla Spotify e reprodução de mídia no PC local.",
    examples: ["tocar música", "próxima faixa", "pausar"],
  },
  {
    id: "music_suggest",
    name: "Sugestões Musicais",
    category: "media",
    status: "active",
    description: "Sugere músicas, playlists e artistas com base no humor e gosto.",
    examples: ["recomendar música para trabalhar", "sugestão de jazz relaxante"],
  },
  // ── AI ───────────────────────────────────────────────────────────────────────
  {
    id: "code_analysis",
    name: "Análise de Código",
    category: "ai",
    status: "active",
    description: "Audita código em busca de bugs, vulnerabilidades e otimizações.",
    examples: ["auditar este código: ...", "análise de performance do meu script"],
  },
  {
    id: "sentiment",
    name: "Análise de Sentimento",
    category: "ai",
    status: "active",
    description: "Analisa o tom emocional de textos e mensagens.",
    examples: ["analisar sentimento de 'Estou frustrado com o serviço'"],
  },
  {
    id: "voice_translation",
    name: "Tradução de Voz",
    category: "ai",
    status: "active",
    description: "Captura voz, transcreve e traduz em tempo real.",
    examples: ["traduzir o que eu disser para inglês", "interpretar em espanhol"],
  },
  {
    id: "pattern_recognition",
    name: "Reconhecimento de Padrões",
    category: "ai",
    status: "active",
    description: "Identifica padrões em dados, textos e comportamentos.",
    examples: ["encontrar padrões nestes dados: ...", "analisar tendências"],
  },
  // ── Health ───────────────────────────────────────────────────────────────────
  {
    id: "health",
    name: "Monitoramento de Saúde",
    category: "health",
    status: "active",
    description: "Registra métricas de saúde e oferece orientações via AI.",
    examples: ["registrar pressão 120/80", "registrar peso 78kg", "dicas de saúde"],
  },
  {
    id: "exercise",
    name: "Sugestões de Exercícios",
    category: "health",
    status: "active",
    description: "Monta treinos e rotinas de exercício personalizados.",
    examples: ["sugerir treino para perder peso", "exercícios para fazer em casa"],
  },
  // ── System ───────────────────────────────────────────────────────────────────
  {
    id: "weather",
    name: "Clima e Previsão",
    category: "system",
    status: "active",
    description: "Consulta clima atual e previsão para qualquer cidade via wttr.in.",
    examples: ["como está o tempo em São Paulo", "previsão do tempo para amanhã"],
  },
  {
    id: "voice_synthesis",
    name: "Síntese de Voz",
    category: "system",
    status: "active",
    description: "Lê respostas em voz alta via Web Speech API ou ElevenLabs.",
    examples: ["ativar voz", "responder por voz"],
  },
  {
    id: "voice_customize",
    name: "Personalização de Voz",
    category: "system",
    status: "requires_config",
    requiredConfig: ["ELEVENLABS_API_KEY"],
    description: "Voz realista via ElevenLabs com escolha de timbre e estilo.",
    examples: ["mudar voz para masculina grave", "ativar ElevenLabs"],
  },
  {
    id: "visual_customize",
    name: "Personalização Visual",
    category: "system",
    status: "active",
    description: "Ajusta tema, cores e identidade do HUD via painel de configurações.",
    examples: ["mudar tema do Jarvis", "personalizar aparência"],
  },
  {
    id: "multi_user",
    name: "Múltiplos Usuários",
    category: "system",
    status: "active",
    description: "Perfis separados com nome, preferências e memória independentes.",
    examples: ["mudar para perfil João", "criar novo usuário"],
  },
  // ── IoT ──────────────────────────────────────────────────────────────────────
  {
    id: "iot_lights",
    name: "Controle de Luzes (IoT)",
    category: "iot",
    status: "requires_config",
    requiredConfig: ["IOT_WEBHOOK_URL"],
    description: "Liga/desliga e ajusta luzes via Home Assistant ou N8N webhook.",
    examples: ["ligar luz da sala", "diminuir brilho do quarto"],
  },
  {
    id: "iot_thermostat",
    name: "Termostato (IoT)",
    category: "iot",
    status: "requires_config",
    requiredConfig: ["IOT_WEBHOOK_URL"],
    description: "Controla temperatura via dispositivos inteligentes.",
    examples: ["ajustar temperatura para 22 graus", "ligar ar-condicionado"],
  },
  // ── Social ───────────────────────────────────────────────────────────────────
  {
    id: "social",
    name: "Redes Sociais",
    category: "social",
    status: "requires_config",
    requiredConfig: ["N8N_WEBHOOK_SOCIAL"],
    description: "Publica, lê e gerencia posts via N8N + APIs das redes.",
    examples: ["postar no Twitter: ...", "ler meu feed do Instagram"],
  },
  {
    id: "cloud_files",
    name: "Arquivos em Nuvem",
    category: "system",
    status: "requires_config",
    requiredConfig: ["N8N_WEBHOOK_GDRIVE"],
    description: "Salva, lista e abre arquivos no Google Drive via N8N.",
    examples: ["salvar este texto no Drive", "listar meus arquivos"],
  },
  {
    id: "facial_recognition",
    name: "Reconhecimento Facial/Voz",
    category: "system",
    status: "stub",
    requiredConfig: ["FACE_API_KEY"],
    description: "Identifica usuário por rosto ou voz. Requer hardware + API.",
    examples: ["identificar quem está na câmera"],
  },
];

export function getPluginById(id: string): JarvisPlugin | undefined {
  return PLUGIN_REGISTRY.find((p) => p.id === id);
}

export function getPluginsByCategory(category: PluginCategory): JarvisPlugin[] {
  return PLUGIN_REGISTRY.filter((p) => p.category === category);
}

export function getActivePlugins(): JarvisPlugin[] {
  return PLUGIN_REGISTRY.filter((p) => p.status === "active");
}
