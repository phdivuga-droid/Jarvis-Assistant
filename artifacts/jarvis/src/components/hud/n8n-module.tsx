import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Webhook, Mail, Calendar, Search, ChevronDown, ChevronUp, CheckCircle2, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";
import { useLocalConfig } from "@/hooks/use-local-config";

interface N8nAction {
  intent: string;
  label: string;
  icon: React.ReactNode;
  placeholder: string;
  color: string;
  configKey: "n8nWebhookGmail" | "n8nWebhookGmailRead" | "n8nWebhookCalendar" | "n8nWebhookCalendarList" | "n8nWebhookSearch";
}

const N8N_ACTIONS: N8nAction[] = [
  {
    intent: "gmail_send",
    label: "E-mail",
    icon: <Mail className="w-3.5 h-3.5" />,
    placeholder: "Para quem? Sobre o que?",
    color: "hsl(200 90% 55%)",
    configKey: "n8nWebhookGmail",
  },
  {
    intent: "gmail_read",
    label: "Ler",
    icon: <Mail className="w-3.5 h-3.5" />,
    placeholder: "Buscar e-mails como?",
    color: "hsl(200 90% 55%)",
    configKey: "n8nWebhookGmailRead",
  },
  {
    intent: "calendar_create",
    label: "Agenda",
    icon: <Calendar className="w-3.5 h-3.5" />,
    placeholder: "Que evento criar?",
    color: "hsl(150 70% 50%)",
    configKey: "n8nWebhookCalendar",
  },
  {
    intent: "calendar_list",
    label: "Listar",
    icon: <Calendar className="w-3.5 h-3.5" />,
    placeholder: "Período da agenda?",
    color: "hsl(150 70% 50%)",
    configKey: "n8nWebhookCalendarList",
  },
  {
    intent: "web_search",
    label: "Busca",
    icon: <Search className="w-3.5 h-3.5" />,
    placeholder: "O que pesquisar?",
    color: "hsl(270 70% 60%)",
    configKey: "n8nWebhookSearch",
  },
];

interface Props {
  onAction: (intent: string, text: string) => Promise<string | null>;
}

export function N8nModule({ onAction }: Props) {
  const { config } = useLocalConfig();
  const [expanded, setExpanded] = useState(false);
  const [activeIntent, setActiveIntent] = useState<string | null>(null);
  const [text, setText] = useState("");
  const [loading, setLoading] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);

  const isBaseConfigured = !!config.n8nWebhookBase && !config.n8nWebhookBase.includes("example.com");
  const isNativeMode = !isBaseConfigured;
  const configuredCount = N8N_ACTIONS.filter((a) => !!config[a.configKey] || isBaseConfigured).length;

  const handleSubmit = async (intent: string) => {
    if (!text.trim() || loading) return;
    setLoading(true);
    setLastResult(null);
    const reply = await onAction(intent, text.trim());
    setText("");
    setLoading(false);
    setLastResult(reply);
  };

  return (
    <div className={cn(
      "bg-white/[0.02] border rounded-lg overflow-hidden transition-colors",
      isBaseConfigured ? "border-primary/20 hover:border-primary/40" : "border-white/10 hover:border-primary/20",
    )}>
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-between p-4 pb-3"
      >
        <div className="flex items-center gap-2">
          <Webhook className={cn("w-4 h-4", isBaseConfigured ? "text-primary" : "text-muted-foreground")} />
          <div className={cn("text-[10px] uppercase tracking-[0.3em] font-mono", isBaseConfigured ? "text-primary" : "text-muted-foreground")}>
            Agentes N8N
          </div>
              {isBaseConfigured ? (
            <div className="flex items-center gap-1 text-[9px] text-green-400">
              <CheckCircle2 className="w-3 h-3" />
              N8N {configuredCount}/5
            </div>
          ) : (
            <div className="flex items-center gap-1 text-[9px] text-cyan-400/70">
              <CheckCircle2 className="w-3 h-3" />
              Modo nativo IA
            </div>
          )}
        </div>
        {expanded ? (
          <ChevronUp className="w-3 h-3 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {isNativeMode && (
                <div className="flex items-center gap-2 bg-cyan-500/5 border border-cyan-500/20 rounded p-2.5 text-[10px] text-cyan-400/70">
                  <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
                  <span>Modo nativo ativo. O Jarvis usa IA diretamente. Para sincronizar com Gmail/Agenda reais, configure N8N em <strong>Treinamento Neural → Integracoes</strong>.</span>
                </div>
              )}

              {/* Action buttons */}
              <div className="grid grid-cols-3 gap-1.5">
                {N8N_ACTIONS.map((action) => {
                  const isConfigured = !!config[action.configKey] || isBaseConfigured;
                  return (
                    <button
                      key={action.intent}
                      onClick={() =>
                        setActiveIntent((i) => (i === action.intent ? null : action.intent))
                      }
                      style={
                        activeIntent === action.intent
                          ? { borderColor: `${action.color}60`, background: `${action.color}15`, color: action.color }
                          : {}
                      }
                      className={cn(
                        "flex flex-col items-center justify-center gap-1 px-2 py-2 rounded border text-[10px] uppercase tracking-wider transition-all relative",
                        activeIntent === action.intent
                          ? ""
                          : "bg-white/5 border-white/10 text-muted-foreground hover:border-white/20 hover:text-foreground",
                      )}
                    >
                      {action.icon}
                      {action.label}
                      {isConfigured && (
                        <div className="absolute top-1 right-1 w-1.5 h-1.5 rounded-full bg-green-400" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Input for active action */}
              <AnimatePresence>
                {activeIntent && (
                  <motion.div
                    key={activeIntent}
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="space-y-2"
                  >
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={text}
                        onChange={(e) => setText(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === "Enter") handleSubmit(activeIntent);
                        }}
                        placeholder={N8N_ACTIONS.find((a) => a.intent === activeIntent)?.placeholder}
                        className="flex-1 bg-black/40 border border-white/10 focus:border-primary/40 rounded px-3 py-1.5 text-[11px] font-sans outline-none placeholder:text-muted-foreground/40 transition-colors"
                        autoFocus
                      />
                      <button
                        onClick={() => handleSubmit(activeIntent)}
                        disabled={!text.trim() || loading}
                        className="px-3 py-1.5 bg-primary/15 hover:bg-primary/25 border border-primary/40 rounded text-[10px] text-primary disabled:opacity-40 transition-all"
                      >
                        {loading ? "..." : "Enviar"}
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Result */}
              <AnimatePresence>
                {lastResult && (
                  <motion.div
                    key={lastResult}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="text-[11px] font-sans text-foreground/80 italic border-l-2 border-primary/40 pl-2"
                  >
                    {lastResult}
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Voice command examples */}
              <div className="pt-1 border-t border-white/5 space-y-1">
                <div className="text-[9px] text-muted-foreground/40 font-mono uppercase tracking-widest">Exemplos de voz</div>
                <div className="text-[9px] text-muted-foreground/50 font-mono space-y-0.5">
                  <div>› "manda um email para o Gabriel"</div>
                  <div>› "cria evento amanhã às 14h"</div>
                  <div>› "pesquisa notícias sobre IA"</div>
                </div>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
