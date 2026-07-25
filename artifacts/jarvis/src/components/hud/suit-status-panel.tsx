import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { Wind, Zap, Shield, Eye, Cpu, Heart, Target } from "lucide-react";

type SysStatus = "ONLINE" | "STANDBY" | "OFFLINE" | "ATIVO" | "CRÍTICO";

interface SystemRow {
  label: string;
  status: SysStatus;
  icon: React.ElementType;
}

const STATUS_DOT: Record<SysStatus, string> = {
  ONLINE:   "status-dot-online",
  STANDBY:  "status-dot-standby",
  ATIVO:    "status-dot-energy",
  OFFLINE:  "status-dot-offline",
  CRÍTICO:  "status-dot-threat",
};

const STATUS_TEXT: Record<SysStatus, string> = {
  ONLINE:  "text-green-400",
  STANDBY: "text-cyan-400",
  ATIVO:   "text-amber-400",
  OFFLINE: "text-zinc-500",
  CRÍTICO: "text-red-400",
};

const SYSTEMS: SystemRow[] = [
  { label: "Propulsão", status: "STANDBY", icon: Wind },
  { label: "Armamentos", status: "STANDBY", icon: Target },
  { label: "Stealth", status: "OFFLINE", icon: Eye },
  { label: "Núcleo IA", status: "ONLINE", icon: Cpu },
  { label: "Suporte Vital", status: "ONLINE", icon: Heart },
  { label: "Blindagem", status: "STANDBY", icon: Shield },
];

export function SuitStatusPanel() {
  const [arcPower, setArcPower] = useState(87.4);
  const [integrity, setIntegrity] = useState(100);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const id = setInterval(() => {
      setArcPower((p) => {
        const delta = (Math.random() - 0.5) * 0.8;
        return Math.max(84, Math.min(93, +(p + delta).toFixed(1)));
      });
      setTick((t) => t + 1);
    }, 3200);
    return () => clearInterval(id);
  }, []);

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <div className="hud-panel-header flex items-center justify-between mb-3 rounded-sm">
        <div className="flex items-center gap-2">
          <Zap className="w-3 h-3 text-primary" />
          <span className="tracking-[0.3em] font-bold text-[9px]">MARK LXXXV — STATUS</span>
        </div>
        <motion.div
          className="w-1.5 h-1.5 rounded-full status-dot-online"
          animate={{ opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2, repeat: Infinity }}
        />
      </div>

      {/* Arc Reactor Power */}
      <div className="mb-2.5">
        <div className="flex justify-between items-center mb-1">
          <span className="text-muted-foreground tracking-[0.25em] text-[9px]">REATOR DE ARCO</span>
          <motion.span
            className="font-bold text-[10px]"
            style={{ color: "hsl(var(--primary))" }}
            animate={{ textShadow: ["0 0 6px hsl(193 95% 48% / 0.5)", "0 0 12px hsl(193 95% 48% / 0.9)", "0 0 6px hsl(193 95% 48% / 0.5)"] }}
            transition={{ duration: 3.2, repeat: Infinity }}
          >
            {arcPower.toFixed(1)}%
          </motion.span>
        </div>
        <div className="energy-bar-track">
          <motion.div
            className="energy-bar-fill"
            animate={{ width: `${arcPower}%` }}
            transition={{ duration: 1.2, ease: "easeInOut" }}
          />
        </div>
      </div>

      {/* Structural Integrity */}
      <div className="mb-3">
        <div className="flex justify-between items-center mb-1">
          <span className="text-muted-foreground tracking-[0.25em] text-[9px]">INTEGRIDADE ESTRUTURAL</span>
          <span className="font-bold text-[10px] text-green-400">{integrity}%</span>
        </div>
        <div className="energy-bar-track">
          <div className="energy-bar-fill green" style={{ width: `${integrity}%` }} />
        </div>
      </div>

      {/* Systems grid */}
      <div className="grid grid-cols-2 gap-1.5">
        {SYSTEMS.map((sys) => {
          const Icon = sys.icon;
          return (
            <div
              key={sys.label}
              className="flex items-center gap-2 bg-primary/5 border border-primary/10 rounded px-2 py-1.5"
            >
              <div className={`w-1.5 h-1.5 rounded-full flex-shrink-0 ${STATUS_DOT[sys.status]}`} />
              <div className="min-w-0">
                <div className="text-muted-foreground text-[7px] tracking-[0.2em] truncate">
                  {sys.label.toUpperCase()}
                </div>
                <div className={`text-[8px] font-bold ${STATUS_TEXT[sys.status]}`}>{sys.status}</div>
              </div>
            </div>
          );
        })}
      </div>

      {/* Footer */}
      <div className="mt-2.5 pt-2 border-t border-primary/15 flex items-center justify-between">
        <span className="text-muted-foreground text-[8px] tracking-widest">MODO OPERACIONAL</span>
        <span className="text-primary text-[8px] font-bold tracking-widest">STANDBY</span>
      </div>
    </div>
  );
}
