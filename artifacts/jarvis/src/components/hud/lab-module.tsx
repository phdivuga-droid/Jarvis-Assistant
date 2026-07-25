import { motion } from "framer-motion";
import { useState } from "react";
import { FlaskConical, Atom, Calculator, Microscope, Cpu, Zap } from "lucide-react";

interface LabProcess {
  id: string;
  label: string;
  status: "IDLE" | "RUNNING" | "COMPLETE" | "STANDBY";
  progress?: number;
}

const DEFAULT_PROCESSES: LabProcess[] = [
  { id: "element",  label: "Síntese Elementar",   status: "STANDBY",  progress: 0   },
  { id: "quantum",  label: "Cálculo Quântico",     status: "IDLE",     progress: 0   },
  { id: "alloy",    label: "Análise de Liga",       status: "STANDBY",  progress: 0   },
  { id: "reaction", label: "Modelagem de Reação",  status: "IDLE",     progress: 0   },
];

const STATUS_COLOR = {
  IDLE:     "text-zinc-500",
  STANDBY:  "text-cyan-400",
  RUNNING:  "text-amber-400",
  COMPLETE: "text-green-400",
};

const QUICK_CALCS = [
  { label: "ΔE₀", cmd: "calcular energia de formação do elemento" },
  { label: "ΔH",  cmd: "calcular entalpia de reação" },
  { label: "σ",   cmd: "análise de resistência da liga de titânio" },
  { label: "Q",   cmd: "síntese de novo elemento estável" },
];

interface LabModuleProps {
  onCommand?: (text: string) => void;
}

export function LabModule({ onCommand }: LabModuleProps) {
  const [processes, setProcesses] = useState<LabProcess[]>(DEFAULT_PROCESSES);
  const [activeProcess, setActiveProcess] = useState<string | null>(null);

  const runProcess = (id: string, cmd?: string) => {
    if (cmd && onCommand) {
      onCommand(cmd);
      return;
    }
    setActiveProcess(id);
    setProcesses((prev) =>
      prev.map((p) =>
        p.id === id ? { ...p, status: "RUNNING", progress: 0 } : p
      )
    );

    // Simulate progress
    let prog = 0;
    const interval = setInterval(() => {
      prog += Math.random() * 15 + 5;
      if (prog >= 100) {
        prog = 100;
        clearInterval(interval);
        setTimeout(() => {
          setProcesses((prev) =>
            prev.map((p) => (p.id === id ? { ...p, status: "COMPLETE", progress: 100 } : p))
          );
          setActiveProcess(null);
          setTimeout(() => {
            setProcesses((prev) =>
              prev.map((p) => (p.id === id ? { ...p, status: "STANDBY", progress: 0 } : p))
            );
          }, 4000);
        }, 300);
      }
      setProcesses((prev) =>
        prev.map((p) => (p.id === id ? { ...p, progress: Math.min(100, prog) } : p))
      );
    }, 250);
  };

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <div className="hud-panel-header flex items-center justify-between mb-3 rounded-sm">
        <div className="flex items-center gap-2">
          <FlaskConical className="w-3 h-3 text-primary" />
          <span className="tracking-[0.3em] font-bold text-[9px]">STARK LABORATORY</span>
        </div>
        <motion.div
          className="text-[7px] text-primary tracking-widest"
          animate={{ opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 3, repeat: Infinity }}
        >
          R&amp;D CORE ACTIVE
        </motion.div>
      </div>

      {/* Element status */}
      <div className="mb-3 p-2 rounded bg-primary/5 border border-primary/15">
        <div className="flex items-center gap-1.5 mb-1.5">
          <Atom className="w-2.5 h-2.5 text-primary" />
          <span className="text-muted-foreground text-[8px] tracking-[0.2em]">SÍNTESE ELEMENTAR</span>
        </div>
        <div className="flex items-center justify-between">
          <span className="text-primary text-[9px] font-bold">PALLADIUM-FREE v3.2</span>
          <span className="text-green-400 text-[8px] font-bold">ESTÁVEL</span>
        </div>
        <div className="mt-1.5 energy-bar-track">
          <div className="energy-bar-fill" style={{ width: "100%" }} />
        </div>
      </div>

      {/* Process list */}
      <div className="space-y-1.5 mb-3">
        {processes.map((proc) => (
          <button
            key={proc.id}
            onClick={() => runProcess(proc.id)}
            disabled={proc.status === "RUNNING"}
            className="w-full text-left"
          >
            <div className="flex items-center justify-between bg-primary/5 border border-primary/10 hover:border-primary/30 rounded px-2 py-1.5 transition-colors cursor-pointer disabled:cursor-default">
              <span className="text-muted-foreground text-[8px] tracking-[0.15em]">{proc.label.toUpperCase()}</span>
              <span className={`text-[7px] font-bold ${STATUS_COLOR[proc.status]}`}>{proc.status}</span>
            </div>
            {proc.status === "RUNNING" && (
              <div className="mt-0.5 energy-bar-track">
                <motion.div
                  className="energy-bar-fill gold"
                  animate={{ width: `${proc.progress ?? 0}%` }}
                  transition={{ duration: 0.3 }}
                />
              </div>
            )}
          </button>
        ))}
      </div>

      {/* Quick calculations */}
      <div>
        <div className="text-muted-foreground text-[7px] tracking-[0.3em] mb-1.5">CÁLCULOS RÁPIDOS</div>
        <div className="grid grid-cols-4 gap-1">
          {QUICK_CALCS.map((q) => (
            <button
              key={q.label}
              onClick={() => onCommand?.(q.cmd)}
              className="text-center bg-primary/8 border border-primary/20 hover:border-primary/50 hover:bg-primary/15 rounded px-1 py-1.5 text-primary text-[9px] font-bold tracking-widest transition-all"
            >
              {q.label}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
