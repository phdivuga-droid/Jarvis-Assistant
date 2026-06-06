import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  History,
  ChevronDown,
  ChevronUp,
  Trash2,
  Copy,
  Check,
  Mail,
  Calendar,
  Search,
  Loader2,
} from "lucide-react";

interface AgentAction {
  id: number;
  intent: string;
  input: string;
  result: string;
  source: string;
  createdAt: string;
}

const INTENT_META: Record<string, { label: string; icon: React.ReactNode; color: string }> = {
  gmail_send: { label: "E-mail", icon: <Mail className="w-3 h-3" />, color: "text-cyan-400" },
  gmail_read: { label: "Leitura", icon: <Mail className="w-3 h-3" />, color: "text-cyan-300" },
  calendar_create: { label: "Evento", icon: <Calendar className="w-3 h-3" />, color: "text-green-400" },
  calendar_list: { label: "Agenda", icon: <Calendar className="w-3 h-3" />, color: "text-green-300" },
  web_search: { label: "Busca", icon: <Search className="w-3 h-3" />, color: "text-violet-400" },
};

function CopyButton({ text }: { text: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(text).catch(() => {});
        setCopied(true);
        setTimeout(() => setCopied(false), 1500);
      }}
      className="p-1 rounded hover:bg-white/5 text-muted-foreground/50 hover:text-muted-foreground transition-colors"
      title="Copiar resultado"
    >
      {copied ? <Check className="w-3 h-3 text-green-400" /> : <Copy className="w-3 h-3" />}
    </button>
  );
}

interface Props {
  refreshTrigger?: number;
}

export function AgentHistoryPanel({ refreshTrigger }: Props) {
  const [open, setOpen] = useState(false);
  const [actions, setActions] = useState<AgentAction[]>([]);
  const [loading, setLoading] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);
  const [clearing, setClearing] = useState(false);

  const fetchHistory = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/jarvis/agent-history?limit=20");
      const data = await res.json();
      setActions(data.actions ?? []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) fetchHistory();
  }, [open, fetchHistory, refreshTrigger]);

  async function deleteAction(id: number) {
    await fetch(`/api/jarvis/agent-history/${id}`, { method: "DELETE" });
    setActions((prev) => prev.filter((a) => a.id !== id));
  }

  async function clearAll() {
    setClearing(true);
    await fetch("/api/jarvis/agent-history", { method: "DELETE" });
    setActions([]);
    setClearing(false);
  }

  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2">
          <History className="w-4 h-4 text-violet-400" />
          <span className="text-[10px] uppercase tracking-[0.3em] text-violet-400 font-mono">
            Historico de Acoes
          </span>
          {actions.length > 0 && (
            <span className="text-[8px] bg-violet-500/20 text-violet-300 border border-violet-500/30 rounded px-1.5 py-0.5">
              {actions.length}
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="w-3 h-3 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-2">
              {loading ? (
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Carregando historico...
                </div>
              ) : actions.length === 0 ? (
                <p className="text-[10px] text-muted-foreground/50 font-mono italic py-2">
                  Nenhuma acao registrada ainda. Use os botoes de Agentes para gerar rascunhos, eventos ou buscas.
                </p>
              ) : (
                <div className="space-y-1.5 max-h-72 overflow-y-auto scrollbar-thin pr-1">
                  {actions.map((action) => {
                    const meta = INTENT_META[action.intent] ?? {
                      label: action.intent,
                      icon: <History className="w-3 h-3" />,
                      color: "text-muted-foreground",
                    };
                    const isOpen = expanded === action.id;
                    return (
                      <div
                        key={action.id}
                        className="border border-white/5 rounded bg-black/10 overflow-hidden"
                      >
                        <div className="flex items-center gap-2 px-3 py-2">
                          <span className={`flex-shrink-0 ${meta.color}`}>{meta.icon}</span>
                          <span className={`text-[9px] uppercase tracking-wider font-mono flex-shrink-0 ${meta.color}`}>
                            {meta.label}
                          </span>
                          <span className="text-[10px] font-mono text-foreground/70 truncate flex-1 min-w-0">
                            {action.input}
                          </span>
                          <span className="text-[9px] text-muted-foreground/40 flex-shrink-0">
                            {new Date(action.createdAt).toLocaleString("pt-BR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit",
                            })}
                          </span>
                          <button
                            onClick={() => setExpanded(isOpen ? null : action.id)}
                            className="p-1 rounded hover:bg-white/5 text-muted-foreground/50 hover:text-muted-foreground transition-colors"
                          >
                            {isOpen ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                          </button>
                          <CopyButton text={action.result} />
                          <button
                            onClick={() => deleteAction(action.id)}
                            className="p-1 rounded hover:bg-red-500/10 text-muted-foreground/30 hover:text-red-400 transition-colors"
                          >
                            <Trash2 className="w-3 h-3" />
                          </button>
                        </div>
                        <AnimatePresence>
                          {isOpen && (
                            <motion.div
                              initial={{ height: 0 }}
                              animate={{ height: "auto" }}
                              exit={{ height: 0 }}
                              className="overflow-hidden border-t border-white/5"
                            >
                              <div className="px-3 py-2 text-[10px] font-mono text-foreground/70 leading-relaxed whitespace-pre-wrap bg-black/20 max-h-40 overflow-y-auto scrollbar-thin">
                                {action.result}
                              </div>
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </div>
                    );
                  })}
                </div>
              )}

              {actions.length > 0 && (
                <button
                  onClick={clearAll}
                  disabled={clearing}
                  className="flex items-center gap-1.5 text-[9px] font-mono text-muted-foreground/40 hover:text-red-400 transition-colors uppercase tracking-wider"
                >
                  {clearing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Trash2 className="w-3 h-3" />}
                  Limpar historico
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
