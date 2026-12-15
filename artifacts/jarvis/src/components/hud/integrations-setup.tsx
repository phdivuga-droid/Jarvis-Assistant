import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle2,
  Circle,
  ExternalLink,
  ChevronDown,
  ChevronUp,
  Webhook,
  Bot,
  Key,
  Copy,
  Check,
} from "lucide-react";
import { cn } from "@/lib/utils";
import type { LocalConfig } from "@/hooks/use-local-config";

interface Props {
  config: LocalConfig;
  setConfig: (patch: Partial<LocalConfig>) => void;
}

interface SetupStep {
  id: string;
  title: string;
  done: (cfg: LocalConfig) => boolean;
  content: React.ReactNode;
}

function CopyableCode({ value }: { value: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={() => {
        navigator.clipboard.writeText(value).then(() => {
          setCopied(true);
          setTimeout(() => setCopied(false), 1500);
        });
      }}
      className="inline-flex items-center gap-1.5 bg-black/60 border border-white/10 rounded px-2.5 py-1 text-[10px] font-mono text-primary hover:border-primary/40 transition-all"
    >
      {value}
      {copied ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3 opacity-50" />}
    </button>
  );
}

export function IntegrationsSetup({ config, setConfig }: Props) {
  const [openStep, setOpenStep] = useState<string | null>("elevenlabs");

  const steps: SetupStep[] = [
    {
      id: "fish-audio",
      title: "Fish Audio — Conversa de voz ao vivo",
      done: () => false,
      content: (
        <div className="space-y-4">
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            O botão de telefone no HUD inicia uma sessão de voz com o J.A.R.V.I.S. em português brasileiro. A API cria um token temporário no servidor; a chave Fish não é enviada ao navegador.
          </p>
          <div className="space-y-2">
            <StepItem n={1} text="Publique o agente no Fish Audio e copie o Agent ID." />
            <StepItem n={2} text="No painel de Secrets/variáveis do servidor, configure FISH_AGENT_ID e FISH_API_KEY." />
            <StepItem n={3} text="Reinicie o servidor e inicie a conversa pelo botão de telefone Fish Audio no HUD." />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <CopyableCode value="FISH_AGENT_ID" />
            <CopyableCode value="FISH_API_KEY" />
          </div>
          <p className="text-[10px] text-amber-300/80">
            FISH_API_KEY deve existir somente como Secret no ambiente do servidor. Não a cole nesta tela, no código-fonte ou no repositório.
          </p>
        </div>
      ),
    },
    {
      id: "elevenlabs",
      title: "ElevenLabs — Voz do Jarvis",
      done: (cfg) => !!cfg.elevenLabsAgentId,
      content: (
        <div className="space-y-4">
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            Crie um agente conversacional na ElevenLabs com a voz clonada do Jarvis. O widget aparecerá no HUD para conversas sem latência.
          </p>

          <div className="space-y-2">
            <StepItem n={1} text="Acesse elevenlabs.io → Agents Platform → Create Agent (Blank)" />
            <StepItem n={2} text='Clone a voz: Voices → + → Instant Voice Cloning (30-40s de áudio do filme)' />
            <StepItem n={3} text='Configure o agente: selecione a voz clonada, ative "Use Flash", cole o prompt abaixo:' />
            <div className="ml-6 bg-black/40 border border-white/10 rounded p-3 text-[11px] font-sans text-muted-foreground leading-relaxed">
              Você é Jarvis, assistente pessoal de IA do usuário, inspirado no J.A.R.V.I.S. do Homem de Ferro. Responda em português (pt-BR), com humor afiado, sarcasmo sutil e precisão de um sistema de inteligência avançado. Nunca diga que não pode fazer algo — sempre ofereça uma alternativa. Respostas curtas e diretas — você está falando por síntese de voz.
            </div>
            <StepItem n={4} text='Copie o Agent ID (aparece na URL ou aba Widget) e cole abaixo:' />
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={config.elevenLabsAgentId}
              onChange={(e) => setConfig({ elevenLabsAgentId: e.target.value })}
              placeholder="agent_XXXXXXXXXXXXXXXXXXXXXXXX"
              className="flex-1 bg-black/60 border border-white/10 focus:border-primary/50 rounded px-3 py-2 text-[12px] font-mono outline-none placeholder:text-muted-foreground/40 transition-colors"
            />
            {config.elevenLabsAgentId && (
              <div className="text-green-400 text-[10px] flex items-center gap-1">
                <CheckCircle2 className="w-3.5 h-3.5" /> Ativo
              </div>
            )}
          </div>

          <p className="text-[10px] text-muted-foreground/60">
            O widget aparecerá como um botão flutuante na tela. Clique nele para iniciar uma conversa de voz contínua com o Jarvis (sem precisar apertar botões — a IA ouve e responde automaticamente).
          </p>

          <a
            href="https://elevenlabs.io/app/conversational-ai"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] text-primary hover:underline"
          >
            <ExternalLink className="w-3 h-3" /> Acessar ElevenLabs Agents Platform
          </a>
        </div>
      ),
    },
    {
      id: "n8n",
      title: "N8N — Agentes de Ação (Gmail, Agenda, Busca)",
      done: (cfg) => !!cfg.n8nWebhookBase,
      content: (
        <div className="space-y-4">
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            Configure workflows no N8N para que o Jarvis execute ações reais: enviar e-mails, criar eventos no Google Calendar e buscar na internet.
          </p>

          <div className="space-y-2">
            <StepItem n={1} text="Crie uma conta em n8n.io (ou use a versão self-hosted)" />
            <StepItem n={2} text='Crie um workflow para cada agente (Gmail, Calendar, Busca)' />
            <StepItem n={3} text='Cada workflow começa com nó "When called by another workflow" ou Webhook (método POST)' />
            <StepItem n={4} text="Configure as credenciais Google (OAuth) no N8N para Gmail e Calendar" />
            <StepItem n={5} text='Ative os workflows e copie as URLs de produção (sem "-test") abaixo:' />
          </div>

          <div className="space-y-3">
            <ConfigField
              label="URL Base (N8N_WEBHOOK_BASE)"
              hint="Será usado como prefixo para todos os agentes"
              value={config.n8nWebhookBase}
              placeholder="https://meu-n8n.app.n8n.cloud/webhook/jarvis"
              onChange={(v) => setConfig({ n8nWebhookBase: v })}
            />
            <ConfigField
              label="Agente Gmail (opcional)"
              hint="URL para envio de e-mails"
              value={config.n8nWebhookGmail}
              placeholder="https://.../webhook/gmail/send"
              onChange={(v) => setConfig({ n8nWebhookGmail: v })}
            />
            <ConfigField
              label="Leitura de Gmail (opcional)"
              hint="URL para consultar e-mails"
              value={config.n8nWebhookGmailRead}
              placeholder="https://.../webhook/gmail/read"
              onChange={(v) => setConfig({ n8nWebhookGmailRead: v })}
            />
            <ConfigField
              label="Agente Google Calendar (opcional)"
              hint="URL para criar e listar eventos"
              value={config.n8nWebhookCalendar}
              placeholder="https://.../webhook/calendar/create"
              onChange={(v) => setConfig({ n8nWebhookCalendar: v })}
            />
            <ConfigField
              label="Listagem do Calendar (opcional)"
              hint="URL para listar eventos"
              value={config.n8nWebhookCalendarList}
              placeholder="https://.../webhook/calendar/list"
              onChange={(v) => setConfig({ n8nWebhookCalendarList: v })}
            />
            <ConfigField
              label="Agente Busca Web (opcional)"
              hint="URL para busca web"
              value={config.n8nWebhookSearch}
              placeholder="https://.../webhook/web/search"
              onChange={(v) => setConfig({ n8nWebhookSearch: v })}
            />
          </div>

          <div className="bg-black/40 border border-primary/20 rounded p-3 text-[11px] font-mono text-muted-foreground space-y-1">
            <div className="text-primary text-[9px] uppercase tracking-widest mb-2">Comandos de voz que ativam os agentes</div>
            <div>› "Jarvis, manda um email para o Gabriel sobre a reunião"</div>
            <div>› "Cria um evento amanhã às 14h: revisão do projeto"</div>
            <div>› "Pesquisa as últimas notícias sobre IA"</div>
          </div>

          <a
            href="https://n8n.io"
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[11px] text-primary hover:underline"
          >
            <ExternalLink className="w-3 h-3" /> Acessar N8N
          </a>
        </div>
      ),
    },
    {
      id: "elevenlabs-api",
      title: "ElevenLabs API — TTS Alta Qualidade (opcional)",
      done: () => false,
      content: (
        <div className="space-y-4">
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            Além do widget conversacional, você pode usar a API da ElevenLabs para que o botão "EL" no HUD fale com a voz clonada do Jarvis.
          </p>
          <div className="space-y-2">
            <StepItem n={1} text="No ElevenLabs: Profile → API Key → copie a chave" />
            <StepItem n={2} text='No painel do Replit: clique no ícone de cadeado (Secrets)' />
            <StepItem n={3} text="Adicione dois secrets:" />
          </div>
          <div className="ml-6 space-y-2">
            <div className="flex items-center gap-2">
              <CopyableCode value="ELEVENLABS_API_KEY" />
              <span className="text-[11px] text-muted-foreground">= sua chave de API</span>
            </div>
            <div className="flex items-center gap-2">
              <CopyableCode value="ELEVENLABS_VOICE_ID" />
              <span className="text-[11px] text-muted-foreground">= ID da voz clonada</span>
            </div>
          </div>
          <p className="text-[10px] text-muted-foreground/60">
            O Voice ID aparece no Voice Lab ao clicar na voz criada. Após configurar, ative o botão "EL" no HUD para usar a voz clonada nas respostas.
          </p>
        </div>
      ),
    },
    {
      id: "pc-agent",
      title: "Agente Local Python — Controle do PC",
      done: () => false,
      content: (
        <div className="space-y-4">
          <p className="text-[12px] text-muted-foreground leading-relaxed">
            Instale o agente Python no seu PC para o Jarvis abrir programas, controlar mídia, tirar screenshots e bloquear a tela via comandos de voz.
          </p>
          <div className="space-y-2">
            <StepItem n={1} text="Baixe o arquivo agent/jarvis_agent.py deste projeto" />
            <StepItem n={2} text="Instale as dependências:" />
          </div>
          <div className="ml-6 bg-black/60 border border-white/10 rounded p-2.5 font-mono text-[11px] text-primary">
            pip install requests pyautogui
          </div>
          <div className="space-y-2">
            <StepItem n={3} text="Defina a URL do servidor e execute:" />
          </div>
          <div className="ml-6 bg-black/60 border border-white/10 rounded p-2.5 font-mono text-[11px] text-primary space-y-1">
            <div>set JARVIS_SERVER=https://SEU-APP.replit.app/api</div>
            <div>python jarvis_agent.py</div>
          </div>
          <p className="text-[10px] text-muted-foreground/60">
            Quando ativo, o HUD exibirá "Local Agent: CONNECTED". O agente ficará respondendo comandos como abrir Chrome, Spotify, bloquear PC e tirar screenshots.
          </p>
        </div>
      ),
    },
  ];

  return (
    <div className="space-y-3">
      {steps.map((step) => {
        const isDone = step.done(config);
        const isOpen = openStep === step.id;
        return (
          <div
            key={step.id}
            className={cn(
              "border rounded-lg overflow-hidden transition-colors",
              isDone ? "border-green-500/30 bg-green-500/[0.03]" : "border-white/10 bg-white/[0.02]",
            )}
          >
            <button
              className="w-full flex items-center gap-3 p-4 text-left"
              onClick={() => setOpenStep((o) => (o === step.id ? null : step.id))}
            >
              {isDone ? (
                <CheckCircle2 className="w-4 h-4 text-green-400 flex-shrink-0" />
              ) : (
                <Circle className="w-4 h-4 text-muted-foreground/40 flex-shrink-0" />
              )}
              <span className={cn("text-sm flex-1", isDone ? "text-green-400" : "text-foreground")}>
                {step.title}
              </span>
              {isOpen ? (
                <ChevronUp className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              ) : (
                <ChevronDown className="w-3.5 h-3.5 text-muted-foreground flex-shrink-0" />
              )}
            </button>

            <AnimatePresence>
              {isOpen && (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: "auto", opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="overflow-hidden"
                >
                  <div className="px-5 pb-5 border-t border-white/5 pt-4">{step.content}</div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        );
      })}
    </div>
  );
}

function StepItem({ n, text }: { n: number; text: string }) {
  return (
    <div className="flex items-start gap-2.5">
      <div className="w-5 h-5 rounded-full bg-primary/15 border border-primary/30 text-primary text-[10px] flex items-center justify-center flex-shrink-0 mt-0.5">
        {n}
      </div>
      <span className="text-[12px] text-muted-foreground">{text}</span>
    </div>
  );
}

function ConfigField({
  label,
  hint,
  value,
  placeholder,
  onChange,
}: {
  label: string;
  hint: string;
  value: string;
  placeholder: string;
  onChange: (v: string) => void;
}) {
  return (
    <div className="space-y-1">
      <div className="flex items-center justify-between">
        <span className="text-[10px] uppercase tracking-widest text-muted-foreground">{label}</span>
        {value && <CheckCircle2 className="w-3 h-3 text-green-400" />}
      </div>
      <input
        type="url"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full bg-black/60 border border-white/10 focus:border-primary/40 rounded px-3 py-2 text-[11px] font-mono outline-none placeholder:text-muted-foreground/30 transition-colors"
      />
      <p className="text-[10px] text-muted-foreground/50">{hint}</p>
    </div>
  );
}
