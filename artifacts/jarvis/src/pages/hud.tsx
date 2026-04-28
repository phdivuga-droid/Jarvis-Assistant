import { useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Send,
  Activity,
  Wifi,
  WifiOff,
  ShieldAlert,
  Zap,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  useSendJarvisCommand,
  useGetHudState,
  useListJarvisLog,
  getGetHudStateQueryKey,
  getListJarvisLogQueryKey,
} from "@workspace/api-client-react";
import { ArcReactor, type ReactorState } from "@/components/hud/arc-reactor";
import {
  SystemModule,
  VisionModule,
  MediaModule,
  NetworkModule,
  MemoryModule,
} from "@/components/hud/system-modules";
import { useVoiceRecognition, useSpeechSynthesis } from "@/hooks/use-voice";
import { cn } from "@/lib/utils";

const QUICK_ACTIONS = [
  { label: "Chrome", text: "abrir chrome" },
  { label: "Calculadora", text: "abrir calculadora" },
  { label: "Editor", text: "abrir notepad" },
  { label: "Spotify", text: "spotify play pause" },
  { label: "Próxima", text: "próxima música" },
  { label: "Screenshot", text: "tirar print da tela" },
  { label: "Bloquear", text: "bloquear pc" },
  { label: "Defesa", text: "ativar protocolo de defesa", danger: true },
];

export default function HudPage() {
  const queryClient = useQueryClient();
  const sendCommand = useSendJarvisCommand();
  const { data: hud } = useGetHudState({
    query: {
      queryKey: getGetHudStateQueryKey(),
      refetchInterval: 2500,
    },
  });
  const { data: log = [] } = useListJarvisLog({
    query: {
      queryKey: getListJarvisLogQueryKey(),
      refetchInterval: 4000,
    },
  });

  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [textInput, setTextInput] = useState("");
  const [reactorState, setReactorState] = useState<ReactorState>("idle");
  const [lastReply, setLastReply] = useState<string | null>(null);
  const inflightRef = useRef(false);

  const tts = useSpeechSynthesis();

  const handleSubmit = async (text: string, source: "voice" | "text" | "button") => {
    const trimmed = text.trim();
    if (!trimmed || inflightRef.current) return;
    inflightRef.current = true;
    setReactorState("processing");
    try {
      const result = await sendCommand.mutateAsync({
        data: { text: trimmed, source },
      });
      setLastReply(result.reply);
      if (voiceEnabled && tts.supported) {
        setReactorState("speaking");
        tts.speak(result.reply);
      } else {
        setReactorState("idle");
      }
      queryClient.invalidateQueries({ queryKey: getListJarvisLogQueryKey() });
      queryClient.invalidateQueries({ queryKey: getGetHudStateQueryKey() });
    } catch {
      setLastReply("Senhor, houve uma falha na conexão com o sistema central.");
      setReactorState("idle");
    } finally {
      inflightRef.current = false;
    }
  };

  const voice = useVoiceRecognition({
    lang: "pt-BR",
    onFinal: (text) => {
      handleSubmit(text, "voice");
    },
  });

  // Reactor state syncing
  useEffect(() => {
    if (tts.speaking) {
      setReactorState("speaking");
      return;
    }
    if (sendCommand.isPending) {
      setReactorState("processing");
      return;
    }
    if (voice.listening) {
      setReactorState("listening");
      return;
    }
    setReactorState("idle");
  }, [tts.speaking, sendCommand.isPending, voice.listening]);

  // Stop TTS when leaving
  useEffect(() => {
    return () => tts.cancel();
  }, [tts]);

  const statusLabel = useMemo(() => {
    if (!hud) return "INITIALIZING";
    return hud.status.toUpperCase();
  }, [hud]);

  return (
    <div className="h-full flex flex-col bg-black text-foreground overflow-hidden font-mono">
      {/* Top status bar */}
      <div className="flex-shrink-0 border-b border-primary/20 bg-black/80 backdrop-blur px-6 py-3 flex items-center justify-between text-[11px]">
        <div className="flex items-center gap-6">
          <div className="flex items-center gap-2 text-primary">
            <div className="w-2 h-2 rounded-full bg-primary jarvis-glow animate-pulse" />
            <span className="tracking-[0.4em] font-bold">J.A.R.V.I.S. HUD</span>
          </div>
          <StatusPill label="System" value={statusLabel} ok={hud?.status === "optimal"} />
          <StatusPill
            label="Local Agent"
            value={hud?.agentOnline ? "CONNECTED" : "OFFLINE"}
            ok={!!hud?.agentOnline}
            icon={hud?.agentOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          />
          <StatusPill
            label="Queue"
            value={`${hud?.pendingCommands ?? 0} pending`}
            ok={(hud?.pendingCommands ?? 0) === 0}
          />
        </div>
        <div className="flex items-center gap-4 text-muted-foreground">
          <span>{new Date().toLocaleTimeString()}</span>
          <span>{hud?.commandsToday ?? 0} cmds today</span>
        </div>
      </div>

      <div className="flex-1 grid grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* Left column - modules */}
        <div className="col-span-3 flex flex-col gap-3 overflow-y-auto pr-1 scrollbar-thin">
          {hud && (
            <>
              <SystemModule
                metrics={{
                  cpuLoad: hud.cpuLoad,
                  memoryLoad: hud.memoryLoad,
                  networkLoad: hud.networkLoad,
                  coreTemp: hud.coreTemp,
                }}
              />
              <NetworkModule networkLoad={hud.networkLoad} />
              <MemoryModule
                factCount={hud.memoryFactCount}
                uptimeSeconds={hud.uptimeSeconds}
              />
            </>
          )}
        </div>

        {/* Center - reactor + transcript + input */}
        <div className="col-span-6 flex flex-col items-center justify-between relative">
          {/* Background grid */}
          <div
            className="absolute inset-0 opacity-[0.04] pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)",
              backgroundSize: "30px 30px",
            }}
          />

          {/* Reactor */}
          <div className="flex-1 flex items-center justify-center w-full relative">
            <ArcReactor state={reactorState} size={340} />
          </div>

          {/* Live transcript */}
          <div className="w-full px-4 mb-2 min-h-[80px] flex items-center justify-center">
            <AnimatePresence mode="wait">
              {voice.listening && (voice.transcript || voice.interim) ? (
                <motion.div
                  key="transcript"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-center"
                >
                  <div className="text-[10px] uppercase tracking-[0.4em] text-primary mb-2">
                    Listening
                  </div>
                  <div className="text-lg text-foreground font-sans">
                    {voice.transcript}{" "}
                    <span className="text-muted-foreground italic">{voice.interim}</span>
                  </div>
                </motion.div>
              ) : lastReply ? (
                <motion.div
                  key="reply"
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0 }}
                  className="text-center max-w-2xl"
                >
                  <div className="text-[10px] uppercase tracking-[0.4em] text-primary mb-2 flex items-center justify-center gap-2">
                    <Zap className="w-3 h-3" /> Jarvis
                  </div>
                  <div className="text-base text-foreground font-sans leading-relaxed">
                    "{lastReply}"
                  </div>
                </motion.div>
              ) : (
                <motion.div
                  key="standby"
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center text-muted-foreground text-xs"
                >
                  <div className="tracking-[0.4em] uppercase">Awaiting Directive</div>
                  <div className="text-[10px] mt-1 opacity-60">
                    Press the mic or type a command below
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Input bar */}
          <div className="w-full px-4 pb-3 space-y-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => (voice.listening ? voice.stop() : voice.start())}
                disabled={!voice.supported}
                className={cn(
                  "flex-shrink-0 w-12 h-12 rounded-full border-2 transition-all flex items-center justify-center",
                  voice.listening
                    ? "bg-primary/20 border-primary text-primary jarvis-glow"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-primary/40 hover:text-primary",
                  !voice.supported && "opacity-30 cursor-not-allowed",
                )}
                title={voice.supported ? "Toggle voice input" : "Voice not supported in this browser"}
              >
                {voice.listening ? (
                  <motion.div
                    animate={{ scale: [1, 1.2, 1] }}
                    transition={{ duration: 1, repeat: Infinity }}
                  >
                    <Mic className="w-5 h-5" />
                  </motion.div>
                ) : (
                  <Mic className="w-5 h-5" />
                )}
              </button>

              <button
                onClick={() => {
                  if (tts.speaking) tts.cancel();
                  setVoiceEnabled((v) => !v);
                }}
                className={cn(
                  "flex-shrink-0 w-12 h-12 rounded-full border-2 transition-all flex items-center justify-center",
                  voiceEnabled
                    ? "bg-primary/10 border-primary/50 text-primary"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-white/40",
                )}
                title="Toggle voice response"
              >
                {voiceEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
              </button>

              <form
                className="flex-1 flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (textInput.trim()) {
                    handleSubmit(textInput, "text");
                    setTextInput("");
                  }
                }}
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Type a directive, sir..."
                  className="flex-1 bg-black/60 border-2 border-primary/30 focus:border-primary rounded-full px-5 py-3 text-sm font-sans outline-none transition-all jarvis-border-glow placeholder:text-muted-foreground/50"
                />
                <button
                  type="submit"
                  disabled={!textInput.trim() || sendCommand.isPending}
                  className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/15 hover:bg-primary/30 border-2 border-primary/50 hover:border-primary text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center jarvis-border-glow"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Quick actions */}
            <div className="flex flex-wrap gap-1.5 justify-center">
              {QUICK_ACTIONS.map((action) => (
                <button
                  key={action.label}
                  onClick={() => handleSubmit(action.text, "button")}
                  disabled={sendCommand.isPending}
                  className={cn(
                    "px-3 py-1.5 rounded-full border text-[11px] uppercase tracking-wider transition-all disabled:opacity-40",
                    action.danger
                      ? "bg-orange-500/10 border-orange-500/40 text-orange-400 hover:bg-orange-500/20 hover:border-orange-500"
                      : "bg-white/5 border-white/10 text-muted-foreground hover:bg-primary/10 hover:border-primary/40 hover:text-primary",
                  )}
                >
                  {action.danger && <ShieldAlert className="w-3 h-3 inline mr-1" />}
                  {action.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Right column - vision + media + logs */}
        <div className="col-span-3 flex flex-col gap-3 overflow-hidden">
          <VisionModule active={hud?.agentOnline ?? false} />
          <MediaModule onAction={(_, label) => handleSubmit(label, "button")} />

          {/* Activity log */}
          <div className="flex-1 bg-white/[0.02] border border-white/10 rounded-lg p-4 flex flex-col min-h-0">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/5">
              <Activity className="w-4 h-4 text-primary" />
              <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-mono">
                Command Log
              </div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 scrollbar-thin pr-1 font-mono text-[11px]">
              {log.length === 0 ? (
                <div className="text-muted-foreground/60 italic text-[11px]">
                  No commands yet. System standing by.
                </div>
              ) : (
                log.map((entry) => (
                  <div key={entry.id} className="border-l-2 border-primary/40 pl-2 py-1">
                    <div className="flex items-center justify-between text-[9px] text-muted-foreground/60 uppercase tracking-wider">
                      <span>{entry.source}</span>
                      <span>{new Date(entry.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-foreground truncate">› {entry.command}</div>
                    {entry.reply && (
                      <div className="text-primary/80 truncate text-[10px] italic">
                        {entry.reply}
                      </div>
                    )}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function StatusPill({
  label,
  value,
  ok,
  icon,
}: {
  label: string;
  value: string;
  ok: boolean;
  icon?: React.ReactNode;
}) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-muted-foreground uppercase tracking-widest text-[9px]">{label}</span>
      <div
        className={cn(
          "flex items-center gap-1.5 px-2 py-0.5 rounded border text-[10px] uppercase tracking-widest",
          ok
            ? "bg-primary/10 border-primary/40 text-primary"
            : "bg-orange-500/10 border-orange-500/40 text-orange-400",
        )}
      >
        {icon}
        {value}
      </div>
    </div>
  );
}
