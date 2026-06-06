import { motion, AnimatePresence } from "framer-motion";
import { Newspaper, Loader2, Volume2, X } from "lucide-react";
import type { BriefingState } from "@/hooks/use-briefing";
import { cn } from "@/lib/utils";

interface Props {
  state: BriefingState;
  script: string;
  onStart: () => void;
  onCancel: () => void;
}

const STATE_CONFIG = {
  idle: {
    label: "Briefing",
    icon: <Newspaper className="w-4 h-4" />,
    className:
      "bg-cyan-500/10 border-cyan-500/40 text-cyan-400 hover:bg-cyan-500/20 hover:border-cyan-500/70",
    pulse: false,
  },
  loading: {
    label: "Analisando...",
    icon: <Loader2 className="w-4 h-4 animate-spin" />,
    className: "bg-cyan-500/15 border-cyan-500/50 text-cyan-300 cursor-wait",
    pulse: false,
  },
  speaking: {
    label: "Cancelar",
    icon: <X className="w-4 h-4" />,
    className:
      "bg-cyan-500/25 border-cyan-400 text-cyan-200 hover:bg-red-500/20 hover:border-red-400 hover:text-red-300",
    pulse: true,
  },
};

export function BriefingButton({ state, script, onStart, onCancel }: Props) {
  const cfg = STATE_CONFIG[state];
  const isActive = state === "speaking";

  return (
    <div className="flex flex-col items-center gap-1.5 w-full">
      <motion.button
        onClick={isActive ? onCancel : onStart}
        disabled={state === "loading"}
        whileTap={{ scale: 0.96 }}
        className={cn(
          "relative flex items-center gap-2 px-5 py-2 rounded-full border text-[11px] uppercase tracking-[0.2em] font-semibold transition-all disabled:opacity-60 disabled:cursor-wait select-none w-full justify-center",
          cfg.className
        )}
      >
        {/* Glow ring when speaking */}
        {cfg.pulse && (
          <motion.span
            className="absolute inset-0 rounded-full border border-cyan-400/60"
            animate={{ scale: [1, 1.06, 1], opacity: [0.6, 0, 0.6] }}
            transition={{ duration: 1.4, repeat: Infinity, ease: "easeInOut" }}
          />
        )}

        {/* Speaking wave indicator */}
        {isActive && (
          <span className="flex items-end gap-[2px] h-3.5">
            {[0.3, 0.7, 0.5, 1, 0.6].map((h, i) => (
              <motion.span
                key={i}
                className="w-[2px] bg-cyan-400 rounded-full"
                animate={{ scaleY: [h, 1, h * 0.6, 1, h] }}
                transition={{
                  duration: 0.7 + i * 0.1,
                  repeat: Infinity,
                  ease: "easeInOut",
                  delay: i * 0.08,
                }}
                style={{ height: "100%", transformOrigin: "bottom" }}
              />
            ))}
          </span>
        )}

        <span className="relative z-10 flex items-center gap-1.5">
          {cfg.icon}
          {cfg.label}
        </span>

        {isActive && <Volume2 className="w-3 h-3 opacity-60" />}
      </motion.button>

      {/* Script preview while speaking */}
      <AnimatePresence>
        {isActive && script && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            exit={{ opacity: 0, height: 0 }}
            className="w-full overflow-hidden"
          >
            <p className="text-[9px] text-cyan-400/60 font-mono leading-relaxed text-center px-2 line-clamp-3">
              {script}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
