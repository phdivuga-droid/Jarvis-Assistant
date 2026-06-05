import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Shield, Wifi, Search, ChevronDown, ChevronUp, Loader2, CheckCircle2, XCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface ScanResult {
  ok: boolean;
  host: string;
  report: string;
  reply: string;
  latency?: number | null;
  status?: number | null;
  openPorts?: number[];
}

interface Props {
  onReply?: (reply: string) => void;
  speak?: (text: string) => void;
}

export function TacticalScanModule({ onReply, speak }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [target, setTarget] = useState("");
  const [mode, setMode] = useState<"ping" | "ports">("ping");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  const handleScan = async () => {
    const t = target.trim();
    if (!t || loading) return;
    setLoading(true);
    setResult(null);
    try {
      const res = await fetch("/api/jarvis/scan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ target: t, mode }),
      });
      const data: ScanResult = await res.json();
      setResult(data);
      if (data.reply) {
        onReply?.(data.reply);
        speak?.(data.reply);
      }
    } catch {
      setResult({ ok: false, host: t, report: "Falha na varredura.", reply: "Não foi possível completar a varredura, senhor." });
    } finally {
      setLoading(false);
    }
  };

  const quickTargets = ["google.com", "github.com", "openai.com"];

  return (
    <div className={cn(
      "bg-white/[0.02] border rounded-lg overflow-hidden transition-colors",
      "border-white/10 hover:border-primary/20",
    )}>
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-between p-4 pb-3"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-muted-foreground" />
          <div className="text-[10px] uppercase tracking-[0.3em] font-mono text-muted-foreground">
            Módulo Tático
          </div>
          <div className="text-[9px] text-muted-foreground/50 font-mono">Varredura de Rede</div>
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
              {/* Mode selector */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setMode("ping")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-1.5 rounded border text-[10px] uppercase tracking-wider transition-all",
                    mode === "ping"
                      ? "bg-primary/15 border-primary/40 text-primary"
                      : "bg-white/5 border-white/10 text-muted-foreground hover:border-white/20",
                  )}
                >
                  <Wifi className="w-3 h-3" /> Ping HTTP
                </button>
                <button
                  onClick={() => setMode("ports")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-1.5 rounded border text-[10px] uppercase tracking-wider transition-all",
                    mode === "ports"
                      ? "bg-primary/15 border-primary/40 text-primary"
                      : "bg-white/5 border-white/10 text-muted-foreground hover:border-white/20",
                  )}
                >
                  <Search className="w-3 h-3" /> Portas
                </button>
              </div>

              {/* Quick targets */}
              <div className="flex gap-1.5 flex-wrap">
                {quickTargets.map((q) => (
                  <button
                    key={q}
                    onClick={() => setTarget(q)}
                    className="px-2 py-0.5 rounded border border-white/10 text-[9px] font-mono text-muted-foreground/60 hover:border-primary/30 hover:text-primary/70 transition-all"
                  >
                    {q}
                  </button>
                ))}
              </div>

              {/* Target input */}
              <div className="flex gap-1.5">
                <input
                  type="text"
                  value={target}
                  onChange={(e) => setTarget(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") handleScan(); }}
                  placeholder="ex: google.com ou 192.168.1.1"
                  className="flex-1 bg-black/40 border border-white/10 focus:border-primary/40 rounded px-3 py-1.5 text-[11px] font-mono outline-none placeholder:text-muted-foreground/30 transition-colors"
                />
                <button
                  onClick={handleScan}
                  disabled={!target.trim() || loading}
                  className="px-3 py-1.5 bg-primary/15 hover:bg-primary/25 border border-primary/40 rounded text-[10px] text-primary disabled:opacity-40 transition-all flex items-center gap-1"
                >
                  {loading ? <Loader2 className="w-3 h-3 animate-spin" /> : <Shield className="w-3 h-3" />}
                  {loading ? "..." : "Varrer"}
                </button>
              </div>

              {/* Result */}
              <AnimatePresence>
                {result && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className={cn(
                      "rounded border p-3 space-y-2",
                      result.ok ? "bg-green-500/5 border-green-500/20" : "bg-orange-500/5 border-orange-500/20",
                    )}
                  >
                    <div className="flex items-center gap-1.5 text-[10px] font-mono uppercase tracking-widest">
                      {result.ok
                        ? <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />
                        : <XCircle className="w-3.5 h-3.5 text-orange-400" />}
                      <span className={result.ok ? "text-green-400" : "text-orange-400"}>
                        {result.host}
                        {result.latency != null && ` — ${result.latency}ms`}
                        {result.status != null && ` — HTTP ${result.status}`}
                      </span>
                    </div>

                    {result.openPorts && result.openPorts.length > 0 && (
                      <div className="flex gap-1 flex-wrap">
                        {result.openPorts.map((p) => (
                          <span key={p} className="px-1.5 py-0.5 bg-primary/15 border border-primary/30 rounded text-[9px] font-mono text-primary">
                            :{p}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="text-[11px] font-sans italic text-foreground/80 border-l-2 border-primary/40 pl-2">
                      {result.reply}
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
