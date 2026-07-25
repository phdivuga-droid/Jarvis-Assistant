import { motion, AnimatePresence } from "framer-motion";
import { useState, useEffect, useCallback } from "react";
import { Radar, Shield, Wifi, Globe, AlertTriangle } from "lucide-react";

type ThreatLevel = 0 | 1 | 2 | 3 | 4;

const THREAT_LABEL: Record<ThreatLevel, string> = {
  0: "ELIMINADA",
  1: "BAIXA",
  2: "MODERADA",
  3: "ALTA",
  4: "CRÍTICA",
};

const THREAT_COLOR: Record<ThreatLevel, string> = {
  0: "text-zinc-400",
  1: "text-green-400",
  2: "text-amber-400",
  3: "text-orange-500",
  4: "text-red-400",
};

const THREAT_GLOW: Record<ThreatLevel, string> = {
  0: "",
  1: "0 0 8px hsl(145 75% 44% / 0.5)",
  2: "0 0 8px hsl(38 92% 54% / 0.5)",
  3: "0 0 12px hsl(25 85% 55% / 0.7)",
  4: "0 0 16px hsl(0 86% 55% / 0.8)",
};

const DEFCON: Record<ThreatLevel, number> = { 0: 5, 1: 5, 2: 4, 3: 3, 4: 1 };

interface ThreatAnalysisPanelProps {
  /** Optionally override threat level from outside (e.g. from backend events) */
  threatLevel?: ThreatLevel;
}

export function ThreatAnalysisPanel({ threatLevel: externalLevel }: ThreatAnalysisPanelProps) {
  const [level, setLevel] = useState<ThreatLevel>(externalLevel ?? 0);
  const [lastScan, setLastScan] = useState(new Date());
  const [entities, setEntities] = useState(0);
  const [networkStatus, setNetworkStatus] = useState<"SEGURA" | "MONITORANDO" | "ALERTA">("SEGURA");
  const [scanAngle, setScanAngle] = useState(0);

  useEffect(() => {
    if (externalLevel !== undefined) setLevel(externalLevel);
  }, [externalLevel]);

  // Rotate scanner
  useEffect(() => {
    const id = setInterval(() => {
      setScanAngle((a) => (a + 3) % 360);
      setLastScan(new Date());
    }, 50);
    return () => clearInterval(id);
  }, []);

  const perimeterOk = level < 2;
  const networkOk   = level < 3;

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <div className="hud-panel-header flex items-center justify-between mb-3 rounded-sm">
        <div className="flex items-center gap-2">
          <Radar className="w-3 h-3 text-primary" />
          <span className="tracking-[0.3em] font-bold text-[9px]">ANÁLISE DE AMEAÇAS</span>
        </div>
        {/* Animated scan dot */}
        <motion.div
          className="w-1.5 h-1.5 rounded-full"
          style={{ background: level >= 3 ? "hsl(0 86% 55%)" : "hsl(var(--primary))" }}
          animate={{ opacity: [1, 0.2, 1] }}
          transition={{ duration: 1.5, repeat: Infinity }}
        />
      </div>

      {/* Radar mini-display */}
      <div className="relative w-full aspect-square max-h-[90px] mb-3 flex items-center justify-center">
        <svg viewBox="0 0 100 100" className="w-full h-full" style={{ maxHeight: 90 }}>
          {/* Rings */}
          {[40, 28, 16].map((r, i) => (
            <circle
              key={r}
              cx={50} cy={50} r={r}
              fill="none"
              stroke="hsl(var(--primary))"
              strokeOpacity={0.15 + i * 0.05}
              strokeWidth={0.6}
            />
          ))}
          {/* Cross hairs */}
          <line x1={10} y1={50} x2={90} y2={50} stroke="hsl(var(--primary))" strokeOpacity={0.1} strokeWidth={0.5} />
          <line x1={50} y1={10} x2={50} y2={90} stroke="hsl(var(--primary))" strokeOpacity={0.1} strokeWidth={0.5} />
          {/* Sweeping sector */}
          <defs>
            <radialGradient id="sweepGrad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity={level >= 2 ? 0.5 : 0.25} />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity={0} />
            </radialGradient>
          </defs>
          <path
            d={`M50,50 L${50 + 40 * Math.cos((scanAngle * Math.PI) / 180)},${50 + 40 * Math.sin((scanAngle * Math.PI) / 180)} A40,40 0 0,1 ${50 + 40 * Math.cos(((scanAngle + 60) * Math.PI) / 180)},${50 + 40 * Math.sin(((scanAngle + 60) * Math.PI) / 180)} Z`}
            fill="url(#sweepGrad)"
            opacity={0.6}
          />
          {/* Center dot */}
          <circle cx={50} cy={50} r={2} fill="hsl(var(--primary))" />
        </svg>
      </div>

      {/* Threat level badge */}
      <div
        className="text-center mb-3 p-2 rounded border border-primary/15 bg-primary/5"
        style={{ boxShadow: THREAT_GLOW[level] }}
      >
        <div className="text-[7px] text-muted-foreground tracking-[0.3em] mb-0.5">NÍVEL DE AMEAÇA</div>
        <AnimatePresence mode="wait">
          <motion.div
            key={level}
            className={`text-sm font-bold tracking-[0.2em] ${THREAT_COLOR[level]}`}
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 1.1 }}
            transition={{ duration: 0.3 }}
          >
            {THREAT_LABEL[level]}
          </motion.div>
        </AnimatePresence>
        <div className="text-[7px] text-muted-foreground tracking-widest mt-0.5">
          DEFCON {DEFCON[level]}
        </div>
      </div>

      {/* Status rows */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <div className={`w-1.5 h-1.5 rounded-full ${perimeterOk ? "status-dot-online" : "status-dot-threat"}`} />
            <span className="text-muted-foreground text-[8px] tracking-[0.2em]">PERÍMETRO</span>
          </div>
          <span className={`text-[8px] font-bold ${perimeterOk ? "text-green-400" : "text-red-400"}`}>
            {perimeterOk ? "SEGURO" : "COMPROMETIDO"}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Wifi className={`w-2.5 h-2.5 ${networkOk ? "text-green-400" : "text-amber-400"}`} />
            <span className="text-muted-foreground text-[8px] tracking-[0.2em]">REDE</span>
          </div>
          <span className={`text-[8px] font-bold ${networkOk ? "text-green-400" : "text-amber-400"}`}>
            {networkOk ? "SEM INTRUSÕES" : "MONITORANDO"}
          </span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-[8px] tracking-[0.2em]">ENTIDADES RASTREADAS</span>
          <span className="text-primary text-[8px] font-bold">{entities}</span>
        </div>

        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-[8px] tracking-[0.2em]">ÚLTIMO SCAN</span>
          <span className="text-primary text-[8px]">{lastScan.toLocaleTimeString()}</span>
        </div>
      </div>
    </div>
  );
}
