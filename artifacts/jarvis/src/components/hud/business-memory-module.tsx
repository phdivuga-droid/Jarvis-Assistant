import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Brain,
  ChevronDown,
  ChevronUp,
  Save,
  Play,
  Clock,
  Webhook,
  ToggleLeft,
  ToggleRight,
  Loader2,
} from "lucide-react";

interface BusinessMemoryState {
  businessMemory: string;
  autonomyEnabled: boolean;
  autonomyIntervalHours: number;
  autonomyWebhook: string;
  autonomyLastRunAt: string | null;
}

interface Props {
  speak?: (text: string) => void;
}

export function BusinessMemoryModule({ speak }: Props) {
  const [open, setOpen] = useState(false);
  const [tab, setTab] = useState<"memory" | "autonomy" | "report">("memory");
  const [state, setState] = useState<BusinessMemoryState>({
    businessMemory: "",
    autonomyEnabled: false,
    autonomyIntervalHours: 24,
    autonomyWebhook: "",
    autonomyLastRunAt: null,
  });
  const [memoryDraft, setMemoryDraft] = useState("");
  const [savingMemory, setSavingMemory] = useState(false);
  const [savingConfig, setSavingConfig] = useState(false);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState("");
  const [status, setStatus] = useState("");

  const fetchState = useCallback(async () => {
    try {
      const res = await fetch("/api/jarvis/business-memory");
      if (!res.ok) return;
      const data: BusinessMemoryState = await res.json();
      setState(data);
      setMemoryDraft(data.businessMemory);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    fetchState();
  }, [fetchState]);

  async function saveMemory() {
    setSavingMemory(true);
    setStatus("");
    try {
      const res = await fetch("/api/jarvis/business-memory", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ businessMemory: memoryDraft }),
      });
      if (res.ok) {
        setState((s) => ({ ...s, businessMemory: memoryDraft }));
        setStatus("Memoria salva. Jarvis ja usa esse contexto em todas as respostas.");
      } else {
        setStatus("Falha ao salvar.");
      }
    } catch {
      setStatus("Erro de conexao.");
    } finally {
      setSavingMemory(false);
    }
  }

  async function saveConfig() {
    setSavingConfig(true);
    setStatus("");
    try {
      const res = await fetch("/api/jarvis/autonomy/config", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          autonomyEnabled: state.autonomyEnabled,
          autonomyIntervalHours: state.autonomyIntervalHours,
          autonomyWebhook: state.autonomyWebhook,
        }),
      });
      if (res.ok) {
        setStatus("Configuracao de autonomia salva.");
      } else {
        setStatus("Falha ao salvar configuracao.");
      }
    } catch {
      setStatus("Erro de conexao.");
    } finally {
      setSavingConfig(false);
    }
  }

  async function runNow() {
    setRunning(true);
    setReport("");
    setStatus("");
    setTab("report");
    try {
      const res = await fetch("/api/jarvis/autonomy/run", { method: "POST" });
      const data = await res.json();
      const text: string = data.report ?? "Relatorio indisponivel.";
      setReport(text);
      setState((s) => ({ ...s, autonomyLastRunAt: new Date().toISOString() }));
      if (speak) {
        const summary = text.slice(0, 400);
        speak("Relatorio gerado. " + summary);
      }
    } catch {
      setReport("Falha na execucao autonoma.");
    } finally {
      setRunning(false);
    }
  }

  function formatLastRun(ts: string | null) {
    if (!ts) return "Nunca executado";
    return new Date(ts).toLocaleString("pt-BR");
  }

  const TABS = [
    { id: "memory" as const, label: "Memoria" },
    { id: "autonomy" as const, label: "Autonomia" },
    { id: "report" as const, label: "Relatorio" },
  ];

  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2">
          <Brain className="w-4 h-4 text-violet-400" />
          <span className="text-[10px] uppercase tracking-[0.3em] text-violet-400 font-mono">
            Memoria de Negocio
          </span>
          {state.autonomyEnabled && (
            <span className="text-[8px] bg-violet-500/20 text-violet-300 border border-violet-500/30 rounded px-1.5 py-0.5 uppercase tracking-wider">
              Autonomia ativa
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
            <div className="px-4 pb-4 space-y-3">
              {/* Tabs */}
              <div className="flex gap-1 border-b border-white/10 pb-2">
                {TABS.map((t) => (
                  <button
                    key={t.id}
                    onClick={() => setTab(t.id)}
                    className={`text-[10px] uppercase tracking-wider font-mono px-3 py-1 rounded transition-colors ${
                      tab === t.id
                        ? "bg-violet-500/20 text-violet-300 border border-violet-500/30"
                        : "text-muted-foreground hover:text-foreground"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {/* Memory tab */}
              {tab === "memory" && (
                <div className="space-y-3">
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    Salve aqui os dados do seu negocio. O Jarvis usa esse contexto automaticamente em todos os diagnosticos, estrategias e respostas.
                  </p>
                  <textarea
                    value={memoryDraft}
                    onChange={(e) => setMemoryDraft(e.target.value)}
                    rows={8}
                    placeholder={`Exemplos:\n- Negocio: agencia de marketing digital\n- Meta atual: chegar a R$50k/mes ate dezembro\n- Produto principal: gestao de trafego pago\n- Clientes ideais: PMEs do varejo\n- Maior dor atual: aquisicao de novos clientes\n- Time: 3 pessoas`}
                    className="w-full bg-black/30 border border-white/10 rounded text-[11px] text-foreground placeholder:text-muted-foreground/40 p-3 resize-none focus:outline-none focus:border-violet-500/50 font-mono leading-relaxed"
                  />
                  <button
                    onClick={saveMemory}
                    disabled={savingMemory}
                    className="flex items-center gap-2 px-4 py-2 bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/40 rounded text-violet-300 text-[10px] uppercase tracking-wider font-mono transition-colors disabled:opacity-50"
                  >
                    {savingMemory ? (
                      <Loader2 className="w-3 h-3 animate-spin" />
                    ) : (
                      <Save className="w-3 h-3" />
                    )}
                    Salvar na Memoria
                  </button>
                </div>
              )}

              {/* Autonomy tab */}
              {tab === "autonomy" && (
                <div className="space-y-4">
                  <p className="text-[10px] text-muted-foreground leading-relaxed">
                    O Jarvis gera relatorios autonomos de progresso e os envia automaticamente para um webhook (N8N, WhatsApp, email, etc.).
                  </p>

                  {/* Enable toggle */}
                  <div className="flex items-center justify-between">
                    <span className="text-[11px] font-mono text-foreground/80">
                      Loop autonomo
                    </span>
                    <button
                      onClick={() =>
                        setState((s) => ({
                          ...s,
                          autonomyEnabled: !s.autonomyEnabled,
                        }))
                      }
                      className="flex items-center gap-1.5 text-[10px] font-mono"
                    >
                      {state.autonomyEnabled ? (
                        <>
                          <ToggleRight className="w-5 h-5 text-violet-400" />
                          <span className="text-violet-400">Ativo</span>
                        </>
                      ) : (
                        <>
                          <ToggleLeft className="w-5 h-5 text-muted-foreground" />
                          <span className="text-muted-foreground">Inativo</span>
                        </>
                      )}
                    </button>
                  </div>

                  {/* Interval */}
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-mono">
                      Intervalo (horas)
                    </label>
                    <div className="flex gap-2">
                      {[6, 12, 24, 48].map((h) => (
                        <button
                          key={h}
                          onClick={() =>
                            setState((s) => ({ ...s, autonomyIntervalHours: h }))
                          }
                          className={`px-3 py-1 rounded text-[10px] font-mono border transition-colors ${
                            state.autonomyIntervalHours === h
                              ? "bg-violet-500/20 border-violet-500/40 text-violet-300"
                              : "border-white/10 text-muted-foreground hover:border-white/20"
                          }`}
                        >
                          {h}h
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Webhook */}
                  <div className="space-y-1">
                    <label className="text-[10px] text-muted-foreground uppercase tracking-wider font-mono flex items-center gap-1">
                      <Webhook className="w-3 h-3" />
                      Webhook de destino (N8N / WhatsApp)
                    </label>
                    <input
                      type="url"
                      value={state.autonomyWebhook}
                      onChange={(e) =>
                        setState((s) => ({ ...s, autonomyWebhook: e.target.value }))
                      }
                      placeholder="https://phdivuga.app.n8n.cloud/webhook/jarvis/report"
                      className="w-full bg-black/30 border border-white/10 rounded text-[10px] text-foreground placeholder:text-muted-foreground/30 p-2 focus:outline-none focus:border-violet-500/50 font-mono"
                    />
                  </div>

                  {/* Last run */}
                  <div className="flex items-center gap-1.5 text-[10px] text-muted-foreground font-mono">
                    <Clock className="w-3 h-3" />
                    Ultima execucao: {formatLastRun(state.autonomyLastRunAt)}
                  </div>

                  <div className="flex gap-2 flex-wrap">
                    <button
                      onClick={saveConfig}
                      disabled={savingConfig}
                      className="flex items-center gap-2 px-4 py-2 bg-violet-600/20 hover:bg-violet-600/30 border border-violet-500/40 rounded text-violet-300 text-[10px] uppercase tracking-wider font-mono transition-colors disabled:opacity-50"
                    >
                      {savingConfig ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Save className="w-3 h-3" />
                      )}
                      Salvar Config
                    </button>
                    <button
                      onClick={runNow}
                      disabled={running}
                      className="flex items-center gap-2 px-4 py-2 bg-cyan-600/20 hover:bg-cyan-600/30 border border-cyan-500/40 rounded text-cyan-300 text-[10px] uppercase tracking-wider font-mono transition-colors disabled:opacity-50"
                    >
                      {running ? (
                        <Loader2 className="w-3 h-3 animate-spin" />
                      ) : (
                        <Play className="w-3 h-3" />
                      )}
                      Executar Agora
                    </button>
                  </div>
                </div>
              )}

              {/* Report tab */}
              {tab === "report" && (
                <div className="space-y-3">
                  {running ? (
                    <div className="flex items-center gap-3 text-[11px] text-violet-300 font-mono py-4">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      Gerando relatorio tatico...
                    </div>
                  ) : report ? (
                    <div className="bg-black/20 border border-white/10 rounded p-3 text-[11px] font-mono text-foreground/90 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto scrollbar-thin">
                      {report}
                    </div>
                  ) : (
                    <div className="text-[11px] text-muted-foreground font-mono py-4 text-center">
                      Nenhum relatorio gerado ainda.
                      <br />
                      <button
                        onClick={runNow}
                        className="mt-2 px-4 py-1.5 bg-violet-600/20 border border-violet-500/40 rounded text-violet-300 text-[10px] uppercase tracking-wider hover:bg-violet-600/30 transition-colors"
                      >
                        Gerar Relatorio
                      </button>
                    </div>
                  )}
                </div>
              )}

              {status && (
                <p className="text-[10px] text-violet-400 font-mono">{status}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
