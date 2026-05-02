import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { BrainCircuit, Play, CheckCircle2, Loader2, XCircle, ChevronDown, ChevronUp, Target } from "lucide-react";
import { cn } from "@/lib/utils";

export interface PlanStep {
  id: number;
  label: string;
  intent: string;
  prompt: string;
}

type StepStatus = "pending" | "running" | "done" | "error";

interface StepState {
  status: StepStatus;
  reply?: string;
}

interface Props {
  goal: string;
  steps: PlanStep[];
  reply: string;
  onExecuteStep: (step: PlanStep) => Promise<string | null>;
  onClose: () => void;
}

const INTENT_COLOR: Record<string, string> = {
  gmail_send: "hsl(200 90% 55%)",
  gmail_read: "hsl(200 90% 55%)",
  calendar_create: "hsl(150 70% 50%)",
  calendar_list: "hsl(150 70% 50%)",
  web_search: "hsl(270 70% 60%)",
  screenshot: "hsl(40 90% 55%)",
  chat: "hsl(195 80% 50%)",
};

export function TaskPlanner({ goal, steps, reply, onExecuteStep, onClose }: Props) {
  const [stepStates, setStepStates] = useState<Record<number, StepState>>({});
  const [expanded, setExpanded] = useState(true);
  const [running, setRunning] = useState(false);

  const setStep = (id: number, patch: Partial<StepState>) =>
    setStepStates((s) => ({ ...s, [id]: { ...s[id], ...patch } as StepState }));

  const runAll = async () => {
    if (running) return;
    setRunning(true);
    for (const step of steps) {
      setStep(step.id, { status: "running" });
      try {
        const result = await onExecuteStep(step);
        setStep(step.id, { status: "done", reply: result || undefined });
      } catch {
        setStep(step.id, { status: "error" });
      }
    }
    setRunning(false);
  };

  const runStep = async (step: PlanStep) => {
    if (stepStates[step.id]?.status === "running" || running) return;
    setStep(step.id, { status: "running" });
    try {
      const result = await onExecuteStep(step);
      setStep(step.id, { status: "done", reply: result || undefined });
    } catch {
      setStep(step.id, { status: "error" });
    }
  };

  const doneCount = steps.filter((s) => stepStates[s.id]?.status === "done").length;
  const allDone = doneCount === steps.length;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      className="bg-white/[0.02] border border-primary/30 rounded-lg overflow-hidden"
    >
      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/5">
        <div className="flex items-center gap-2">
          <BrainCircuit className="w-4 h-4 text-primary" />
          <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-mono">Plano Autônomo</div>
          {allDone && <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />}
        </div>
        <div className="flex items-center gap-2">
          <span className="text-[9px] text-muted-foreground font-mono">{doneCount}/{steps.length}</span>
          <button onClick={() => setExpanded((e) => !e)} className="text-muted-foreground hover:text-foreground">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          <button onClick={onClose} className="text-muted-foreground hover:text-red-400 transition-colors">
            <XCircle className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>

      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            className="overflow-hidden"
          >
            <div className="px-4 py-3 space-y-3">
              {/* Goal + Jarvis reply */}
              <div className="space-y-1">
                <div className="flex items-center gap-1.5 text-[9px] text-muted-foreground/60 font-mono uppercase tracking-widest">
                  <Target className="w-3 h-3" /> Objetivo
                </div>
                <div className="text-[11px] text-foreground/80 font-sans">{goal}</div>
                <div className="text-[11px] text-primary/80 italic font-sans border-l-2 border-primary/30 pl-2">{reply}</div>
              </div>

              {/* Steps */}
              <div className="space-y-1.5">
                {steps.map((step) => {
                  const ss = stepStates[step.id];
                  const color = INTENT_COLOR[step.intent] || "hsl(195 80% 50%)";
                  return (
                    <motion.div
                      key={step.id}
                      layout
                      className={cn(
                        "flex items-center gap-2 rounded px-3 py-2 border transition-all cursor-pointer",
                        ss?.status === "running" && "border-primary/40 bg-primary/5",
                        ss?.status === "done" && "border-green-400/30 bg-green-400/5",
                        ss?.status === "error" && "border-red-400/30 bg-red-400/5",
                        !ss?.status && "border-white/10 bg-white/[0.01] hover:border-white/20",
                      )}
                      onClick={() => !ss?.status && runStep(step)}
                    >
                      {/* Status icon */}
                      <div className="flex-shrink-0 w-5 h-5 flex items-center justify-center">
                        {ss?.status === "running" && <Loader2 className="w-3.5 h-3.5 text-primary animate-spin" />}
                        {ss?.status === "done" && <CheckCircle2 className="w-3.5 h-3.5 text-green-400" />}
                        {ss?.status === "error" && <XCircle className="w-3.5 h-3.5 text-red-400" />}
                        {!ss?.status && (
                          <div
                            className="w-2 h-2 rounded-full border"
                            style={{ borderColor: color, background: `${color}30` }}
                          />
                        )}
                      </div>

                      {/* Step info */}
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[9px] font-mono text-muted-foreground/50">{step.id}.</span>
                          <span className="text-[11px] font-mono text-foreground/80 truncate">{step.label}</span>
                          <span
                            className="text-[8px] font-mono px-1 py-0.5 rounded"
                            style={{ color, background: `${color}20` }}
                          >
                            {step.intent}
                          </span>
                        </div>
                        {ss?.reply && (
                          <div className="text-[10px] text-muted-foreground italic truncate mt-0.5">{ss.reply}</div>
                        )}
                      </div>
                    </motion.div>
                  );
                })}
              </div>

              {/* Run all button */}
              {!allDone && (
                <button
                  onClick={runAll}
                  disabled={running}
                  className="w-full flex items-center justify-center gap-2 py-2 bg-primary/10 hover:bg-primary/20 border border-primary/30 rounded text-[10px] text-primary uppercase tracking-widest font-mono disabled:opacity-50 transition-all"
                >
                  {running ? (
                    <><Loader2 className="w-3 h-3 animate-spin" /> Executando...</>
                  ) : (
                    <><Play className="w-3 h-3" /> Executar Tudo</>
                  )}
                </button>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
