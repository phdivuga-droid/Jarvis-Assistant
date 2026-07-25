import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { ShieldCheck, ShieldAlert, Key, Eye, Clock, AlertTriangle } from "lucide-react";

interface AccessEvent {
  id: string;
  timestamp: string;
  user: string;
  method: "voice" | "face" | "pin" | "app" | "manual";
  point: string;
  granted: boolean;
}

interface SecurityData {
  events: AccessEvent[];
}

const METHOD_ICON: Record<string, string> = {
  voice:  "🎙️",
  face:   "👤",
  pin:    "🔢",
  app:    "📱",
  manual: "🤚",
};

const BASE = "/api";

export function SecurityPanel() {
  const [events, setEvents] = useState<AccessEvent[]>([]);
  const [homeStatus, setHomeStatus] = useState({ securityOk: true, portaoFechado: true, alarmeAtivo: false });

  useEffect(() => {
    const fetch_ = async () => {
      try {
        const [logR, statusR] = await Promise.all([
          fetch(`${BASE}/home/security/log`),
          fetch(`${BASE}/home/status`),
        ]);
        const log = await logR.json() as SecurityData;
        const status = await statusR.json() as typeof homeStatus;
        setEvents(log.events ?? []);
        setHomeStatus({ securityOk: status.securityOk ?? true, portaoFechado: status.portaoFechado ?? true, alarmeAtivo: status.alarmeAtivo ?? false });
      } catch { /* ignore */ }
    };
    fetch_();
    const id = setInterval(fetch_, 15000);
    return () => clearInterval(id);
  }, []);

  const recent = events.slice(0, 5);
  const hasThreat = events.some((e) => !e.granted);

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <div className="hud-panel-header flex items-center justify-between mb-3 rounded-sm">
        <div className="flex items-center gap-2">
          {hasThreat
            ? <ShieldAlert className="w-3 h-3 text-red-400" />
            : <ShieldCheck className="w-3 h-3 text-green-400" />}
          <span className="tracking-[0.3em] font-bold text-[9px]">SEGURANÇA — ACESSO</span>
        </div>
        <motion.div
          className={`w-1.5 h-1.5 rounded-full ${hasThreat ? "status-dot-threat" : "status-dot-online"}`}
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </div>

      {/* Quick status */}
      <div className="grid grid-cols-3 gap-1.5 mb-3">
        <div className={`text-center p-1.5 rounded border ${homeStatus.securityOk ? "border-green-400/30 bg-green-400/8" : "border-red-400/30 bg-red-400/8"}`}>
          <div className={`text-[7px] font-bold ${homeStatus.securityOk ? "text-green-400" : "text-red-400"}`}>
            {homeStatus.securityOk ? "SEGURO" : "ALERTA"}
          </div>
          <div className="text-[6px] text-muted-foreground tracking-widest">SISTEMA</div>
        </div>
        <div className={`text-center p-1.5 rounded border ${homeStatus.portaoFechado ? "border-primary/30 bg-primary/8" : "border-amber-400/30 bg-amber-400/8"}`}>
          <div className={`text-[7px] font-bold ${homeStatus.portaoFechado ? "text-primary" : "text-amber-400"}`}>
            {homeStatus.portaoFechado ? "FECHADO" : "ABERTO"}
          </div>
          <div className="text-[6px] text-muted-foreground tracking-widest">PORTÃO</div>
        </div>
        <div className={`text-center p-1.5 rounded border ${homeStatus.alarmeAtivo ? "border-red-400/30 bg-red-400/8" : "border-zinc-600/30 bg-zinc-600/8"}`}>
          <div className={`text-[7px] font-bold ${homeStatus.alarmeAtivo ? "text-red-400" : "text-zinc-500"}`}>
            {homeStatus.alarmeAtivo ? "ATIVO" : "OFF"}
          </div>
          <div className="text-[6px] text-muted-foreground tracking-widest">ALARME</div>
        </div>
      </div>

      {/* Access log */}
      <div className="text-muted-foreground text-[7px] tracking-[0.3em] mb-2">LOG DE ACESSO RECENTE</div>
      <div className="space-y-1">
        <AnimatePresence initial={false}>
          {recent.map((ev) => (
            <motion.div
              key={ev.id}
              initial={{ opacity: 0, x: -8 }}
              animate={{ opacity: 1, x: 0 }}
              className={`flex items-center gap-2 py-1 px-2 rounded border ${
                ev.granted
                  ? "border-primary/15 bg-primary/5"
                  : "border-red-400/30 bg-red-400/8"
              }`}
            >
              <span className="text-base leading-none w-4 text-center">{METHOD_ICON[ev.method] ?? "❓"}</span>
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1">
                  <span className={`text-[7px] font-bold ${ev.granted ? "text-primary" : "text-red-400"}`}>
                    {ev.granted ? "✓" : "✗"}
                  </span>
                  <span className="text-[7px] truncate">{ev.user}</span>
                  <span className="text-[6px] text-muted-foreground truncate">— {ev.point}</span>
                </div>
                <div className="text-[6px] text-muted-foreground">
                  {new Date(ev.timestamp).toLocaleTimeString()}
                </div>
              </div>
            </motion.div>
          ))}
        </AnimatePresence>
        {recent.length === 0 && (
          <div className="text-muted-foreground text-[8px] text-center py-2">Sem eventos de acesso</div>
        )}
      </div>
    </div>
  );
}
