import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Shield, Wifi, Search, ChevronDown, ChevronUp, Loader2,
  CheckCircle2, XCircle, AlertTriangle, MapPin, Lock, Code2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type ScanMode = "ping" | "ports" | "headers" | "geo";

interface ScanResult {
  ok: boolean;
  host: string;
  report: string;
  reply: string;
  latency?: number | null;
  status?: number | null;
  openPorts?: number[];
  missing?: string[];
  ip?: string;
  country?: string;
  city?: string;
  region?: string;
  isp?: string;
}

interface AuditResult {
  ok: boolean;
  audit: string;
}

interface Props {
  onReply?: (reply: string) => void;
  speak?: (text: string) => void;
}

const MODES: { id: ScanMode; label: string; icon: React.ReactNode }[] = [
  { id: "ping",    label: "Ping",    icon: <Wifi className="w-3 h-3" /> },
  { id: "ports",   label: "Portas",  icon: <Search className="w-3 h-3" /> },
  { id: "headers", label: "Headers", icon: <Lock className="w-3 h-3" /> },
  { id: "geo",     label: "Geo IP",  icon: <MapPin className="w-3 h-3" /> },
];

const QUICK_TARGETS = ["google.com", "github.com", "openai.com"];

export function TacticalScanModule({ onReply, speak }: Props) {
  const [expanded, setExpanded] = useState(false);
  const [tab, setTab] = useState<"scan" | "audit">("scan");
  const [target, setTarget] = useState("");
  const [mode, setMode] = useState<ScanMode>("ping");
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<ScanResult | null>(null);

  const [code, setCode] = useState("");
  const [auditing, setAuditing] = useState(false);
  const [auditResult, setAuditResult] = useState<AuditResult | null>(null);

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
      if (data.reply) { onReply?.(data.reply); speak?.(data.reply); }
    } catch {
      setResult({ ok: false, host: t, report: "Falha na varredura.", reply: "Varredura falhou, senhor." });
    } finally {
      setLoading(false);
    }
  };

  const handleAudit = async () => {
    const c = code.trim();
    if (!c || auditing) return;
    setAuditing(true);
    setAuditResult(null);
    try {
      const res = await fetch("/api/jarvis/audit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: c }),
      });
      const data: AuditResult = await res.json();
      setAuditResult(data);
      if (data.ok) {
        const summary = "Auditoria de código concluída, senhor. Verifique o relatório tático.";
        onReply?.(summary); speak?.(summary);
      }
    } catch {
      setAuditResult({ ok: false, audit: "Falha na auditoria, senhor." });
    } finally {
      setAuditing(false);
    }
  };

  return (
    <div className="bg-white/[0.02] border border-white/10 hover:border-primary/20 rounded-lg overflow-hidden transition-colors">
      <button
        onClick={() => setExpanded((e) => !e)}
        className="w-full flex items-center justify-between p-4 pb-3"
      >
        <div className="flex items-center gap-2">
          <Shield className="w-4 h-4 text-muted-foreground" />
          <span className="text-[10px] uppercase tracking-[0.3em] font-mono text-muted-foreground">Módulo Tático</span>
          <span className="text-[9px] text-muted-foreground/50 font-mono">Rede · Segurança · Código</span>
        </div>
        {expanded ? <ChevronUp className="w-3 h-3 text-muted-foreground" /> : <ChevronDown className="w-3 h-3 text-muted-foreground" />}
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
              {/* Tab switcher */}
              <div className="grid grid-cols-2 gap-1.5">
                <button
                  onClick={() => setTab("scan")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-1.5 rounded border text-[10px] uppercase tracking-wider transition-all",
                    tab === "scan" ? "bg-primary/15 border-primary/40 text-primary" : "bg-white/5 border-white/10 text-muted-foreground hover:border-white/20",
                  )}
                >
                  <Shield className="w-3 h-3" /> Varredura
                </button>
                <button
                  onClick={() => setTab("audit")}
                  className={cn(
                    "flex items-center justify-center gap-1.5 py-1.5 rounded border text-[10px] uppercase tracking-wider transition-all",
                    tab === "audit" ? "bg-primary/15 border-primary/40 text-primary" : "bg-white/5 border-white/10 text-muted-foreground hover:border-white/20",
                  )}
                >
                  <Code2 className="w-3 h-3" /> Auditoria
                </button>
              </div>

              {tab === "scan" && (
                <>
                  {/* Mode selector */}
                  <div className="grid grid-cols-4 gap-1">
                    {MODES.map((m) => (
                      <button
                        key={m.id}
                        onClick={() => setMode(m.id)}
                        className={cn(
                          "flex flex-col items-center justify-center gap-0.5 py-1.5 rounded border text-[9px] uppercase tracking-wider transition-all",
                          mode === m.id
                            ? "bg-primary/15 border-primary/40 text-primary"
                            : "bg-white/5 border-white/10 text-muted-foreground hover:border-white/20",
                        )}
                      >
                        {m.icon}
                        {m.label}
                      </button>
                    ))}
                  </div>

                  {/* Quick targets */}
                  <div className="flex gap-1.5 flex-wrap">
                    {QUICK_TARGETS.map((q) => (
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
                      placeholder="ex: google.com"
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

                  {/* Scan result */}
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
                            {result.ip && ` — ${result.ip}`}
                          </span>
                        </div>

                        {/* Port badges */}
                        {result.openPorts && result.openPorts.length > 0 && (
                          <div className="flex gap-1 flex-wrap">
                            {result.openPorts.map((p) => (
                              <span key={p} className="px-1.5 py-0.5 bg-primary/15 border border-primary/30 rounded text-[9px] font-mono text-primary">:{p}</span>
                            ))}
                          </div>
                        )}

                        {/* Geo data */}
                        {result.country && (
                          <div className="text-[10px] font-mono text-muted-foreground space-y-0.5">
                            <div>› {result.city}, {result.region} — {result.country}</div>
                            {result.isp && <div>› ISP: {result.isp}</div>}
                          </div>
                        )}

                        {/* Missing headers */}
                        {result.missing && result.missing.length > 0 && (
                          <div className="space-y-0.5">
                            {result.missing.map((m, i) => (
                              <div key={i} className="flex items-center gap-1 text-[9px] font-mono text-orange-400/80">
                                <AlertTriangle className="w-2.5 h-2.5 flex-shrink-0" /> {m}
                              </div>
                            ))}
                          </div>
                        )}

                        <div className="text-[11px] font-sans italic text-foreground/80 border-l-2 border-primary/40 pl-2">
                          {result.reply}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}

              {tab === "audit" && (
                <>
                  <p className="text-[10px] text-muted-foreground/60 font-mono">
                    Cole um trecho de código para o Jarvis auditar vulnerabilidades e bugs.
                  </p>
                  <textarea
                    value={code}
                    onChange={(e) => setCode(e.target.value)}
                    placeholder={`def login(user, senha):\n    query = f"SELECT * FROM users WHERE name='{user}'"\n    # Cole seu código aqui...`}
                    rows={6}
                    className="w-full bg-black/40 border border-white/10 focus:border-primary/40 rounded px-3 py-2 text-[11px] font-mono outline-none placeholder:text-muted-foreground/30 transition-colors resize-none"
                  />
                  <button
                    onClick={handleAudit}
                    disabled={!code.trim() || auditing}
                    className="w-full py-1.5 bg-primary/15 hover:bg-primary/25 border border-primary/40 rounded text-[10px] text-primary disabled:opacity-40 transition-all flex items-center justify-center gap-1.5"
                  >
                    {auditing ? <Loader2 className="w-3 h-3 animate-spin" /> : <Code2 className="w-3 h-3" />}
                    {auditing ? "Auditando..." : "Iniciar Auditoria de Segurança"}
                  </button>

                  <AnimatePresence>
                    {auditResult && (
                      <motion.div
                        initial={{ opacity: 0, y: -4 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0 }}
                        className="bg-black/40 border border-primary/20 rounded p-3 text-[11px] font-sans text-foreground/80 leading-relaxed whitespace-pre-wrap max-h-64 overflow-y-auto scrollbar-thin"
                      >
                        {auditResult.audit}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
