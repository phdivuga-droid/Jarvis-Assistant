import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Eye, EyeOff, Monitor, Camera, Zap } from "lucide-react";
import type { VisionMode, VisionAnalysis } from "@/hooks/use-vision";
import { cn } from "@/lib/utils";

interface Props {
  mode: VisionMode;
  lastAnalysis: VisionAnalysis | null;
  analyzing: boolean;
  error: string | null;
  agentOnline: boolean;
  onStartScreen: () => void;
  onStartCamera: () => void;
  onStop: () => void;
  onSnapshot: (prompt?: string) => void;
}

export function VisionModule({
  mode,
  lastAnalysis,
  analyzing,
  error,
  agentOnline,
  onStartScreen,
  onStartCamera,
  onStop,
  onSnapshot,
}: Props) {
  const [promptInput, setPromptInput] = useState("");

  const isActive = mode !== "off";

  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-lg p-4 hover:border-primary/30 transition-colors">
      <div className="flex items-center justify-between mb-3 pb-2 border-b border-white/5">
        <div className="flex items-center gap-2">
          <div className={cn("text-primary transition-colors", isActive && "text-green-400")}>
            <Eye className="w-4 h-4" />
          </div>
          <div className={cn("text-[10px] uppercase tracking-[0.3em] font-mono", isActive ? "text-green-400" : "text-primary")}>
            Vision
          </div>
        </div>
        {isActive && (
          <div className="flex items-center gap-1">
            <motion.div
              className="w-1.5 h-1.5 rounded-full bg-green-400"
              animate={{ opacity: [1, 0.3, 1] }}
              transition={{ duration: 1.5, repeat: Infinity }}
            />
            <span className="text-[9px] text-green-400 uppercase tracking-widest">
              {mode === "screen" ? "Screen" : "Camera"}
            </span>
          </div>
        )}
      </div>

      <div className="space-y-3">
        {/* Mode buttons */}
        <div className="grid grid-cols-3 gap-1.5">
          <button
            onClick={mode === "screen" ? onStop : onStartScreen}
            className={cn(
              "flex items-center justify-center gap-1 px-2 py-2 rounded border text-[10px] uppercase tracking-wider transition-all",
              mode === "screen"
                ? "bg-green-500/15 border-green-500/40 text-green-400"
                : "bg-white/5 border-white/10 text-muted-foreground hover:border-primary/40 hover:text-primary",
            )}
          >
            <Monitor className="w-3 h-3" />
            Screen
          </button>
          <button
            onClick={mode === "camera" ? onStop : onStartCamera}
            className={cn(
              "flex items-center justify-center gap-1 px-2 py-2 rounded border text-[10px] uppercase tracking-wider transition-all",
              mode === "camera"
                ? "bg-green-500/15 border-green-500/40 text-green-400"
                : "bg-white/5 border-white/10 text-muted-foreground hover:border-primary/40 hover:text-primary",
            )}
          >
            <Camera className="w-3 h-3" />
            Cam
          </button>
          <button
            onClick={() => onSnapshot(promptInput || undefined)}
            disabled={!isActive || analyzing}
            className={cn(
              "flex items-center justify-center gap-1 px-2 py-2 rounded border text-[10px] uppercase tracking-wider transition-all",
              "bg-white/5 border-white/10 text-muted-foreground hover:border-primary/40 hover:text-primary disabled:opacity-30",
            )}
          >
            <Zap className="w-3 h-3" />
            Snap
          </button>
        </div>

        {/* Status / analysis result */}
        <AnimatePresence mode="wait">
          {error ? (
            <motion.div
              key="error"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="text-[10px] text-orange-400 font-mono italic"
            >
              {error}
            </motion.div>
          ) : analyzing ? (
            <motion.div
              key="analyzing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-center gap-2 text-[10px] text-primary font-mono"
            >
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-primary"
                animate={{ scale: [1, 1.5, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
              />
              Analisando...
            </motion.div>
          ) : lastAnalysis ? (
            <motion.div
              key={lastAnalysis.timestamp}
              initial={{ opacity: 0, y: 4 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="space-y-1"
            >
              <div className="text-[9px] text-muted-foreground/50 uppercase tracking-widest">
                {new Date(lastAnalysis.timestamp).toLocaleTimeString()}
              </div>
              <div className="text-[11px] text-foreground/90 font-sans leading-relaxed">
                {lastAnalysis.description}
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="idle"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="font-mono text-[11px] text-muted-foreground/60 italic"
            >
              {isActive ? "Feed ativo — aguardando frame..." : "Inativo. Selecione Screen ou Camera."}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Custom prompt for snapshot */}
        {isActive && (
          <input
            type="text"
            value={promptInput}
            onChange={(e) => setPromptInput(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !analyzing) {
                onSnapshot(promptInput || undefined);
              }
            }}
            placeholder="Perguntar sobre a tela..."
            className="w-full bg-black/40 border border-white/10 focus:border-primary/40 rounded px-3 py-1.5 text-[11px] font-sans outline-none placeholder:text-muted-foreground/40 transition-colors"
          />
        )}

        {/* Agent online indicator */}
        <div className="flex items-center justify-between text-[9px] font-mono text-muted-foreground/60 pt-1 border-t border-white/5">
          <span>Local agent</span>
          <span className={agentOnline ? "text-green-400" : "text-orange-400/60"}>
            {agentOnline ? "CONNECTED" : "OFFLINE"}
          </span>
        </div>
      </div>
    </div>
  );
}
