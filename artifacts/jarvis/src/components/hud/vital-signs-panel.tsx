import { motion } from "framer-motion";
import { useState, useEffect } from "react";
import { Activity, Brain } from "lucide-react";

// SVG ECG path — one full heartbeat cycle
const ECG_PATH =
  "M0,22 L15,22 L20,22 L24,4 L28,40 L32,12 L36,22 L56,22 L60,22 L64,4 L68,40 L72,12 L76,22 L100,22";

export function VitalSignsPanel() {
  const [bpm, setBpm] = useState(72);
  const [stressLevel, setStressLevel] = useState<"BAIXO" | "MODERADO" | "ALTO">("BAIXO");
  const [o2, setO2] = useState(99);
  const [toxicity] = useState(0); // Palladium-free in 2026 ✓

  useEffect(() => {
    const id = setInterval(() => {
      setBpm((prev) => {
        const next = prev + Math.round((Math.random() - 0.5) * 4);
        return Math.max(62, Math.min(82, next));
      });
      setO2((prev) => (Math.random() > 0.85 ? Math.max(97, Math.min(100, prev + (Math.random() > 0.5 ? 1 : -1))) : prev));
    }, 4500);
    return () => clearInterval(id);
  }, []);

  const bpmColor =
    bpm > 100 ? "text-red-400" : bpm > 85 ? "text-amber-400" : "text-green-400";

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <div className="hud-panel-header flex items-center justify-between mb-3 rounded-sm">
        <div className="flex items-center gap-2">
          <Activity className="w-3 h-3 text-primary" />
          <span className="tracking-[0.3em] font-bold text-[9px]">BIO-MONITORAMENTO</span>
        </div>
        <motion.div
          className="w-1.5 h-1.5 rounded-full status-dot-online"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1, repeat: Infinity }}
        />
      </div>

      {/* ECG Strip */}
      <div className="ecg-container h-12 mb-3 relative">
        <svg
          viewBox="0 0 100 44"
          className="absolute inset-0 w-full h-full"
          preserveAspectRatio="none"
        >
          <defs>
            <linearGradient id="ecgGrad" x1="0%" y1="0%" x2="100%" y2="0%">
              <stop offset="0%"   stopColor="hsl(193 95% 48%)" stopOpacity="0" />
              <stop offset="40%"  stopColor="hsl(193 95% 48%)" stopOpacity="1" />
              <stop offset="100%" stopColor="hsl(193 95% 48%)" stopOpacity="0" />
            </linearGradient>
          </defs>
          <motion.path
            d={ECG_PATH}
            fill="none"
            stroke="url(#ecgGrad)"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeDasharray="280"
            animate={{ strokeDashoffset: [280, -280] }}
            transition={{ duration: 2.2, ease: "linear", repeat: Infinity }}
          />
        </svg>

        {/* BPM overlay */}
        <div className="absolute right-2 top-1/2 -translate-y-1/2 text-right pointer-events-none">
          <motion.div
            className={`text-lg font-bold leading-none ${bpmColor}`}
            animate={{ textShadow: ["0 0 4px currentColor", "0 0 10px currentColor", "0 0 4px currentColor"] }}
            transition={{ duration: 1, repeat: Infinity }}
          >
            {bpm}
          </motion.div>
          <div className="text-[7px] text-muted-foreground tracking-widest">BPM</div>
        </div>
      </div>

      {/* Metrics */}
      <div className="space-y-2.5">
        {/* Blood toxicity */}
        <div>
          <div className="flex justify-between mb-1">
            <span className="text-muted-foreground text-[8px] tracking-[0.2em]">TOXICIDADE SANGUÍNEA</span>
            <span className="text-green-400 text-[8px] font-bold">{toxicity}% — NORMAL</span>
          </div>
          <div className="energy-bar-track">
            <div className="energy-bar-fill green" style={{ width: `${Math.max(1, toxicity)}%` }} />
          </div>
          <div className="text-[7px] text-muted-foreground mt-0.5">
            Limiar palladium: 19% · Limiar crítico: 35%
          </div>
        </div>

        {/* O2 */}
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-[8px] tracking-[0.2em]">SATURAÇÃO O₂</span>
          <span className="text-cyan-400 text-[8px] font-bold">{o2}%</span>
        </div>

        {/* Neural Interface */}
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5">
            <Brain className="w-2.5 h-2.5 text-violet-400" />
            <span className="text-muted-foreground text-[8px] tracking-[0.2em]">INTERFACE NEURAL</span>
          </div>
          <span className="text-violet-400 text-[8px] font-bold">SINCRONIZADA</span>
        </div>

        {/* Stress */}
        <div className="flex items-center justify-between">
          <span className="text-muted-foreground text-[8px] tracking-[0.2em]">ÍNDICE DE ESTRESSE</span>
          <span className="text-green-400 text-[8px] font-bold">{stressLevel}</span>
        </div>
      </div>
    </div>
  );
}
