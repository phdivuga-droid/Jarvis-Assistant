import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic,
  MicOff,
  Bot,
  Volume2,
  VolumeX,
  Send,
  Activity,
  Wifi,
  WifiOff,
  ShieldAlert,
  Zap,
  EarOff,
  Ear,
  Radio,
  Hand,
  BrainCircuit,
  Phone,
  PhoneOff,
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
  NetworkModule,
  MemoryModule,
  MediaModule,
} from "@/components/hud/system-modules";
import { VisionModule } from "@/components/hud/vision-module";
import { N8nModule } from "@/components/hud/n8n-module";
import { TacticalScanModule } from "@/components/hud/tactical-scan-module";
import { BusinessMemoryModule } from "@/components/hud/business-memory-module";
import { SystemHealthPanel } from "@/components/hud/system-health-panel";
import { AgendaModule } from "@/components/hud/agenda-module";
import { AgentHistoryPanel } from "@/components/hud/agent-history-panel";
import { TaskPlanner, type PlanStep } from "@/components/hud/task-planner";
import { useVoiceRecognition, useSpeechSynthesis } from "@/hooks/use-voice";
import { useWakeWord } from "@/hooks/use-wake-word";
import { useElevenLabsTts } from "@/hooks/use-elevenlabs";
import { useElevenLabsWidget } from "@/hooks/use-elevenlabs-widget";
import { useVision } from "@/hooks/use-vision";
import { useGestureControl, GESTURE_LABELS, type GestureType } from "@/hooks/use-gesture-control";
import { useLocalConfig } from "@/hooks/use-local-config";
import { useHudNotifications } from "@/hooks/use-hud-notifications";
import { HudNotifications, NotificationBadge } from "@/components/hud/hud-notifications";
import { FirstTimeTutorial } from "@/components/hud/first-time-tutorial";
import { CapabilitiesModule } from "@/components/hud/capabilities-module";
import { SuitStatusPanel } from "@/components/hud/suit-status-panel";
import { VitalSignsPanel } from "@/components/hud/vital-signs-panel";
import { ThreatAnalysisPanel } from "@/components/hud/threat-analysis-panel";
import { LabModule } from "@/components/hud/lab-module";
import { SmartHomePanel } from "@/components/hud/smart-home-panel";
import { EnergyMonitor } from "@/components/hud/energy-monitor";
import { EnvironmentPanel } from "@/components/hud/environment-panel";
import { SecurityPanel } from "@/components/hud/security-panel";
import { ManusOperatorPanel } from "@/components/hud/manus-operator-panel";
import { useBriefing } from "@/hooks/use-briefing";
import { BriefingButton } from "@/components/hud/briefing-button";
import { cn } from "@/lib/utils";
import { applyHologramAction, type HologramAction } from "@/lib/hologram-actions";
import { useFishAudioAgent } from "@/hooks/use-fish-audio-agent";

const QUICK_ACTIONS = [
  { label: "STATUS",    text: "status da armadura" },
  { label: "REATOR",   text: "verificar reator de arco" },
  { label: "AMEAÇAS",  text: "análise de ameaças" },
  { label: "CLIMA",    text: "como está o tempo hoje" },
  { label: "NOTÍCIAS", text: "resumo de notícias" },
  { label: "SCREEN",   text: "tirar print da tela" },
  { label: "LEGION",   text: "ativar iron legion" },
  { label: "PROTOCOLO", text: "ativar protocolo de emergência", danger: true },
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

  const { config } = useLocalConfig();

  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [microphoneMuted, setMicrophoneMuted] = useState(!config.wakeWordDefault);
  const [useElevenLabs, setUseElevenLabs] = useState(false);
  const [wakeWordEnabled, setWakeWordEnabled] = useState(config.wakeWordDefault);
  const [textInput, setTextInput] = useState("");
  const [reactorState, setReactorState] = useState<ReactorState>("idle");
  const [lastReply, setLastReply] = useState<string | null>(null);
  const [visionContext, setVisionContext] = useState<string | null>(null);
  const inflightRef = useRef(false);
  const microphoneMutedRef = useRef(!config.wakeWordDefault);
  const [gestureEnabled, setGestureEnabled] = useState(false);
  const [activePlan, setActivePlan] = useState<{ goal: string; reply: string; steps: PlanStep[] } | null>(null);
  const [planLoading, setPlanLoading] = useState(false);
  const { notifications, dismiss: dismissNotif } = useHudNotifications();
  const briefing = useBriefing();
  const fishAgent = useFishAudioAgent();

  // TTS: ElevenLabs (high quality) or browser fallback
  const elTts = useElevenLabsTts();
  const browserTts = useSpeechSynthesis();

  const isSpeaking = useElevenLabs ? elTts.speaking : browserTts.speaking;

  const speak = useCallback(
    (text: string) => {
      if (!voiceEnabled) return;
      if (useElevenLabs) {
        elTts.speak(text);
      } else {
        browserTts.speak(text);
      }
    },
    [voiceEnabled, useElevenLabs, elTts, browserTts],
  );

  const cancelSpeech = useCallback(() => {
    elTts.cancel();
    browserTts.cancel();
  }, [elTts, browserTts]);

  // Vision
  const vision = useVision();
  useEffect(() => {
    if (vision.lastAnalysis) {
      setVisionContext(vision.lastAnalysis.description);
    }
  }, [vision.lastAnalysis]);

  // N8N action handler — passes client-configured webhook URLs to backend
  const handleN8nAction = useCallback(async (intent: string, text: string): Promise<string | null> => {
    const webhooks = {
      base: config.n8nWebhookBase || undefined,
      gmail: config.n8nWebhookGmail || undefined,
      gmailRead: config.n8nWebhookGmailRead || undefined,
      calendar: config.n8nWebhookCalendar || undefined,
      calendarList: config.n8nWebhookCalendarList || undefined,
      search: config.n8nWebhookSearch || undefined,
    };
    try {
      const res = await fetch("/api/jarvis/action", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ intent, text, webhooks }),
      });
      const data = await res.json().catch(() => ({}));
      const reply = data.reply || (res.ok ? "Tarefa encaminhada." : "Falha na integração externa, senhor.");
      setLastReply(reply);
      if (voiceEnabled) speak(reply);
      return reply;
    } catch {
      return "Falha ao contatar agente externo.";
    }
  }, [voiceEnabled, speak, config]);

  // N8N intents that should be automatically routed to external agents
  const N8N_INTENTS = new Set(["gmail_send", "gmail_read", "calendar_create", "calendar_list", "web_search"]);

  // Task planner — sends complex goal to backend and returns step-by-step plan
  const triggerPlan = useCallback(async (goal: string) => {
    setPlanLoading(true);
    setLastReply("Planejando, senhor...");
    try {
      const res = await fetch("/api/jarvis/plan", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ goal }),
      });
      const data = await res.json();
      if (data.ok && data.steps?.length) {
        setActivePlan({ goal, reply: data.reply, steps: data.steps });
        setLastReply(data.reply);
        if (voiceEnabled) speak(data.reply);
      } else {
        setLastReply(data.reply || "Plano não disponível.");
      }
    } catch {
      setLastReply("Falha ao criar plano, senhor.");
    } finally {
      setPlanLoading(false);
    }
  }, [voiceEnabled, speak]);

  // Planning trigger keywords
  const PLAN_TRIGGERS = /^(?:planej[ae]|planejar|me ajud[ae] a|organize|organiz[ae]|cri[ae] um plano|objetivo:|goal:)\s+(.+)/i;

  const handleSubmit = useCallback(
    async (text: string, source: "voice" | "text" | "button") => {
      const trimmed = text.trim();
      if (!trimmed || inflightRef.current) return;

      // Check if this is a planning request
      const planMatch = trimmed.match(PLAN_TRIGGERS);
      if (planMatch) {
        triggerPlan(trimmed);
        return;
      }

      inflightRef.current = true;
      cancelSpeech();
      setReactorState("processing");
      try {
        const result = await sendCommand.mutateAsync({
          data: { text: trimmed, source },
        });
        setLastReply(result.reply);
        if (voiceEnabled) {
          setReactorState("speaking");
          speak(result.reply);
        } else {
          setReactorState("idle");
        }
        queryClient.invalidateQueries({ queryKey: getListJarvisLogQueryKey() });
        queryClient.invalidateQueries({ queryKey: getGetHudStateQueryKey() });

        // Smart browser open — checks connection, handles popup block, reports errors
        const openUrl = (result as unknown as Record<string, unknown>).openUrl as string | undefined;
        const agentOnlineNow = (result as unknown as Record<string, unknown>).agentOnline as boolean | undefined;
        const hologramAction = (result as unknown as Record<string, unknown>).hologramAction as HologramAction | undefined;
        if (hologramAction) {
          const applied = applyHologramAction(hologramAction);
          if (!applied) {
            const hologramReply = "Senhor, a cena holográfica não pôde ser atualizada neste navegador.";
            setLastReply(hologramReply);
            if (voiceEnabled) { cancelSpeech(); speak(hologramReply); }
          }
        }
        if (openUrl) {
          if (!navigator.onLine) {
            const offlineMsg = "Senhor, a conexão de rede está inativa. Reconectando ao canal antes de abrir o site.";
            setLastReply(offlineMsg);
            if (voiceEnabled) { cancelSpeech(); speak(offlineMsg); }
          } else {
            const win = window.open(openUrl, "_blank", "noopener");
            if (!win) {
              // Popup was blocked by browser
              const blockedMsg = `Senhor, o navegador bloqueou a abertura da página. Clique no ícone de pop-up na barra de endereços e selecione "Sempre permitir" para este domínio.`;
              setLastReply(blockedMsg);
              if (voiceEnabled) { cancelSpeech(); speak(blockedMsg); }
            } else if (agentOnlineNow === false) {
              // Agent was offline — browser fallback was used, notify user briefly
              const fallbackMsg = result.reply + " (Agente local offline — usando navegador diretamente.)";
              setLastReply(fallbackMsg);
            }
          }
        }

        // When agent is offline and a PC-only command was sent, warn the user
        const pcCmd = result.pcCommand;
        if (pcCmd && agentOnlineNow === false && !openUrl) {
          const pcOfflineMsg = `Senhor, o agente local está offline. O comando "${result.intent}" requer a aplicação desktop em execução no seu PC.`;
          setTimeout(() => {
            setLastReply(pcOfflineMsg);
            if (voiceEnabled) speak(pcOfflineMsg);
          }, 2000);
        }

        // Dispatch server-side capability based on fetchUrl prefix
        const fetchUrl = (result as unknown as Record<string, unknown>).fetchUrl as string | undefined;
        if (fetchUrl) {
          // Fire async — speak initial reply first, then speak the real content
          (async () => {
            try {
              let endpoint = "";
              let method: "GET" | "POST" = "POST";
              let body: Record<string, unknown> = {};

              if (fetchUrl.startsWith("__search__:")) {
                endpoint = "/api/jarvis/search";
                body = { query: fetchUrl.replace("__search__:", "") };
              } else if (fetchUrl.startsWith("__weather__:")) {
                endpoint = "/api/jarvis/weather";
                body = { city: fetchUrl.replace("__weather__:", "") };
              } else if (fetchUrl.startsWith("__translate__:")) {
                const [langPart, ...textParts] = fetchUrl.replace("__translate__:", "").split("||");
                endpoint = "/api/jarvis/translate";
                body = { targetLanguage: langPart?.trim(), text: textParts.join("||").trim() };
              } else if (fetchUrl.startsWith("__lifestyle__:")) {
                const [typePart, ...dataParts] = fetchUrl.replace("__lifestyle__:", "").split("||");
                endpoint = "/api/jarvis/lifestyle";
                body = { type: typePart?.trim(), input: dataParts.join("||").trim() };
              } else if (fetchUrl.startsWith("__finance__:")) {
                const [actionPart, amountPart, ...catParts] = fetchUrl.replace("__finance__:", "").split("||");
                const action = actionPart?.trim();
                if (action === "log") {
                  endpoint = "/api/jarvis/finance";
                  body = { action: "log", amount: amountPart?.trim(), category: catParts.join(" ").trim() };
                } else {
                  endpoint = "/api/jarvis/finance";
                  body = { action: "summary" };
                }
              } else if (fetchUrl.startsWith("__iot__:")) {
                const [typePart, ...cmdParts] = fetchUrl.replace("__iot__:", "").split("||");
                endpoint = "/api/jarvis/iot";
                body = { type: typePart?.trim(), command: cmdParts.join("||").trim() };
              } else if (fetchUrl.startsWith("__home__:")) {
                const [actionPart, ...dataParts] = fetchUrl.replace("__home__:", "").split("||");
                const action = actionPart?.trim();
                const data = dataParts.map((part) => part.trim());

                if (action === "energy") {
                  endpoint = "/api/home/energy";
                  method = "GET";
                } else if (action === "environment") {
                  endpoint = "/api/home/environment";
                  method = "GET";
                } else if (action === "security") {
                  endpoint = "/api/home/security/log";
                  method = "GET";
                } else if (action === "all_on" || action === "all_off") {
                  endpoint = "/api/home/all/toggle";
                  body = { on: action === "all_on" };
                } else if (action === "device") {
                  endpoint = `/api/home/devices/${encodeURIComponent(data[0] ?? "")}/state`;
                  body = { value: data[1] === "true" };
                } else if (action === "room_lights") {
                  const roomAliases: Record<string, string> = {
                    sala: "sala",
                    "sala de estar": "sala",
                    escritório: "escritorio",
                    escritorio: "escritorio",
                    lab: "escritorio",
                    quarto: "quarto",
                    cozinha: "cozinha",
                    garagem: "garagem",
                  };
                  const room = roomAliases[data[0]?.toLowerCase() ?? ""] ?? "sala";
                  endpoint = `/api/home/rooms/${room}/toggle`;
                  body = { on: data[1] === "true" };
                } else if (action === "ac") {
                  const roomAliases: Record<string, string> = {
                    sala: "sala-ac",
                    "sala de estar": "sala-ac",
                    escritório: "lab-ac",
                    escritorio: "lab-ac",
                    lab: "lab-ac",
                    quarto: "quarto-ac",
                  };
                  endpoint = `/api/home/devices/${roomAliases[data[0]?.toLowerCase() ?? ""] ?? "lab-ac"}/thermostat`;
                  body = { target: 22 };
                } else if (action === "lock") {
                  endpoint = "/api/home/devices/seg-lock-main/state";
                  body = { value: data[0] === "true" };
                } else if (action === "garage") {
                  endpoint = "/api/home/devices/garagem-portao/state";
                  body = { value: data[0] !== "true" };
                } else {
                  throw new Error(`Unknown home action: ${action}`);
                }
              } else if (fetchUrl.startsWith("__goal__:")) {
                endpoint = "/api/jarvis/goals";
                const payload = fetchUrl.replace("__goal__:", "");
                if (payload === "list") {
                  body = { action: "list" };
                } else if (payload.startsWith("projeto||")) {
                  body = { action: "add", type: "projeto", text: payload.replace("projeto||", "") };
                } else {
                  body = { action: "add", type: "objetivo", text: payload };
                }
              } else {
                // Plain URL fetch
                endpoint = "/api/jarvis/web-fetch";
                body = { url: fetchUrl };
              }

              const fetchRes = await fetch(endpoint, {
                method,
                ...(method === "POST"
                  ? {
                      headers: { "Content-Type": "application/json" },
                      body: JSON.stringify(body),
                    }
                  : {}),
              });
              const data = await fetchRes.json().catch(() => ({ reply: "Erro ao processar, senhor." })) as { reply?: string };
              const deepReply = data.reply ?? "Não foi possível obter o conteúdo, senhor.";
              setLastReply(deepReply);
              if (voiceEnabled) {
                cancelSpeech();
                speak(deepReply);
              }
              queryClient.invalidateQueries({ queryKey: getListJarvisLogQueryKey() });
            } catch {
              const errMsg = "Falha ao executar o comando, senhor.";
              setLastReply(errMsg);
              if (voiceEnabled) speak(errMsg);
            }
          })();
        }

        // If the backend detected an N8N intent, forward to the external agent
        if (result.intent && N8N_INTENTS.has(result.intent)) {
          // Fire-and-forget: call N8N in the background and speak the real reply
          handleN8nAction(result.intent, trimmed).then((n8nReply) => {
            if (n8nReply && n8nReply !== result.reply) {
              setLastReply(n8nReply);
            }
          });
        }
      } catch {
        setLastReply("Senhor, houve uma falha na conexão com o sistema central.");
        setReactorState("idle");
      } finally {
        inflightRef.current = false;
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [cancelSpeech, sendCommand, voiceEnabled, speak, queryClient, handleN8nAction, triggerPlan],
  );

  // Wake word — activates voice recognition automatically
  const voice = useVoiceRecognition({
    lang: "pt-BR",
    onFinal: (text) => {
      if (microphoneMutedRef.current) return;
      if (fishAgent.isActive) return;
      // Ignore if this is just the wake word itself
      const lower = text.toLowerCase().trim();
      if (lower === "jarvis" || lower === "jarvis." || lower.length < 4) return;
      // Strip wake word from the beginning if present
      const cleaned = lower.replace(/^jarvis[,.]?\s*/i, "");
      if (cleaned) handleSubmit(cleaned, "voice");
    },
  });

  const wakeWord = useWakeWord({
    wakeWord: "jarvis",
    lang: "pt-BR",
    enabled: wakeWordEnabled && !microphoneMuted && !voice.listening && !fishAgent.isActive,
    onWake: () => {
      if (!microphoneMutedRef.current && !voice.listening && !fishAgent.isActive) {
        voice.start();
      }
    },
  });

  // Gesture control — uses camera video element when available
  const gesture = useGestureControl({
    enabled: gestureEnabled && vision.mode === "camera" && !fishAgent.isActive,
    videoElement: vision.videoRef.current,
    onGesture: (g: GestureType) => {
      if (g === "open_hand") { if (!microphoneMutedRef.current && !voice.listening) voice.start(); }
      else if (g === "fist") { voice.stop(); cancelSpeech(); }
      else if (g === "peace") { handleSubmit("tirar print da tela", "button"); }
      else if (g === "pinch") { if (voice.listening) voice.stop(); }
    },
  });

  // Execute a single step from the task planner
  const executeStep = useCallback(async (step: PlanStep): Promise<string | null> => {
    if (N8N_INTENTS.has(step.intent)) {
      return handleN8nAction(step.intent, step.prompt);
    }
    return new Promise((resolve) => {
      sendCommand.mutate(
        { data: { text: step.prompt, source: "button" } },
        { onSuccess: (r) => resolve(r.reply), onError: () => resolve(null) },
      );
    });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [handleN8nAction, sendCommand]);

  // ElevenLabs widget (conversational agent embed) — must be before reactor useEffect
  const elWidget = useElevenLabsWidget(microphoneMuted ? null : config.elevenLabsAgentId || null);

  const toggleMicrophone = useCallback(() => {
    const currentlyMuted = microphoneMutedRef.current;
    if (!currentlyMuted && !wakeWordEnabled && !voice.listening && !fishAgent.isActive && !elWidget.isCallActive) {
      voice.start();
      return;
    }

    const nextMuted = !currentlyMuted;
    microphoneMutedRef.current = nextMuted;
    setMicrophoneMuted(nextMuted);

    if (nextMuted) {
      voice.stop();
      void fishAgent.stop();
    } else if (!wakeWordEnabled) {
      voice.start();
    }
  }, [elWidget.isCallActive, fishAgent.isActive, fishAgent.stop, voice, wakeWordEnabled]);

  const toggleFishAgent = useCallback(() => {
    if (microphoneMutedRef.current) return;
    if (fishAgent.isActive) {
      void fishAgent.stop();
      return;
    }
    if (elWidget.isCallActive) return;
    voice.stop();
    void fishAgent.start();
  }, [elWidget.isCallActive, fishAgent, voice]);

  // Reactor state — EL widget overrides local state when active
  useEffect(() => {
    if (fishAgent.isActive) {
      setReactorState(fishAgent.mode === "speaking" ? "speaking" : fishAgent.status === "connecting" ? "processing" : "listening");
      return;
    }
    if (elWidget.state === "speaking") { setReactorState("speaking"); return; }
    if (elWidget.state === "listening") { setReactorState("listening"); return; }
    if (elWidget.state === "connecting") { setReactorState("processing"); return; }
    if (isSpeaking) { setReactorState("speaking"); return; }
    if (sendCommand.isPending) { setReactorState("processing"); return; }
    if (voice.listening) { setReactorState("listening"); return; }
    if (wakeWord.active) { setReactorState("listening"); return; }
    setReactorState("idle");
  }, [elWidget.state, fishAgent.isActive, fishAgent.mode, fishAgent.status, isSpeaking, sendCommand.isPending, voice.listening, wakeWord.active]);

  // Vision snapshot on demand from voice
  const handleVisionSnapshot = useCallback(
    async (prompt?: string) => {
      const desc = await vision.snapshot(prompt || (visionContext ? `Com contexto anterior: "${visionContext}". O que mudou?` : undefined));
      if (desc) {
        setLastReply(desc);
        if (voiceEnabled) speak(desc);
      }
    },
    [vision, visionContext, voiceEnabled, speak],
  );

  // Spacebar shortcut: toggle mic (when not typing in an input)
  useEffect(() => {
    if (!config.spacebarMic) return;
    const handler = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName?.toLowerCase();
      if (tag === "input" || tag === "textarea") return;
      if (e.code === "Space") {
        e.preventDefault();
        if (microphoneMutedRef.current || fishAgent.isActive) return;
        if (voice.listening) {
          voice.stop();
        } else {
          voice.start();
        }
      }
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [config.spacebarMic, fishAgent.isActive, voice]);

  // Cleanup
  useEffect(() => { return () => { cancelSpeech(); vision.stop(); void fishAgent.stop(); }; }, [cancelSpeech, fishAgent.stop, vision.stop]);

  const statusLabel = useMemo(() => {
    if (!hud) return "OPERATIONAL";
    return hud.status === "optimal" ? "OPERATIONAL" : hud.status.toUpperCase();
  }, [hud]);

  const microphoneStatus = microphoneMuted
    ? "MIC MUTADO"
    : fishAgent.isActive || elWidget.isCallActive
      ? "CONVERSA AO VIVO"
      : voice.listening
        ? "OUVINDO"
        : wakeWordEnabled
          ? "WAKE WORD ATIVO"
          : "PRONTO";
  const microphoneNeedsActivation = microphoneMuted || (
    !wakeWordEnabled && !voice.listening && !fishAgent.isActive && !elWidget.isCallActive
  );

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
            value={hud?.agentOnline ? "ONLINE" : "OFFLINE"}
            ok={!!hud?.agentOnline}
            icon={hud?.agentOnline ? <Wifi className="w-3 h-3" /> : <WifiOff className="w-3 h-3" />}
          />
          <StatusPill
            label="Queue"
            value={`${hud?.pendingCommands ?? 0} pending`}
            ok={(hud?.pendingCommands ?? 0) === 0}
          />
          {wakeWordEnabled && !microphoneMuted && (
            <div className="flex items-center gap-1.5 text-[10px] text-primary/70">
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-primary"
                animate={{ opacity: [1, 0.3, 1] }}
                transition={{ duration: 2, repeat: Infinity }}
              />
              Wake word ativo
            </div>
          )}
          {vision.mode !== "off" && (
            <StatusPill
              label="Visão"
              value={vision.mode === "screen" ? "SCREEN" : "CAMERA"}
              ok={true}
            />
          )}
          {gestureEnabled && vision.mode === "camera" && (
            <div className="flex items-center gap-1.5 text-[10px] text-violet-400">
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-violet-400"
                animate={{ opacity: [1, 0.4, 1] }}
                transition={{ duration: 1.5, repeat: Infinity }}
              />
              {gesture.active ? GESTURE_LABELS[gesture.gesture] : "Gestos ativos"}
            </div>
          )}
          {planLoading && (
            <div className="flex items-center gap-1.5 text-[10px] text-amber-400">
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-amber-400"
                animate={{ scale: [1, 1.4, 1] }}
                transition={{ duration: 0.6, repeat: Infinity }}
              />
              Planejando...
            </div>
          )}
          {elWidget.isCallActive && (
            <div className="flex items-center gap-1.5 text-[10px] text-orange-400">
              <motion.div
                className="w-1.5 h-1.5 rounded-full bg-orange-400"
                animate={{ opacity: [1, 0.3, 1], scale: [1, 1.3, 1] }}
                transition={{ duration: 0.8, repeat: Infinity }}
              />
              {elWidget.state === "speaking" ? "EL Falando" : elWidget.state === "listening" ? "EL Ouvindo" : "EL Conectando"}
            </div>
          )}
          <NotificationBadge count={notifications.length} />
        </div>
        <div className="flex items-center gap-4 text-muted-foreground">
          <span>{new Date().toLocaleTimeString()}</span>
          <span>{hud?.commandsToday ?? 0} comandos hoje</span>
        </div>
      </div>

      <div className="flex-shrink-0 flex justify-center px-3 py-2 border-b border-primary/10 bg-black/60">
        <MiniAssistantWidget muted={microphoneMuted} needsActivation={microphoneNeedsActivation} status={microphoneStatus} onToggle={toggleMicrophone} />
      </div>

      <SystemHealthPanel />

      <div className="flex-1 grid grid-cols-12 gap-3 p-3 overflow-hidden">
        {/* Left column */}
        <div className="col-span-3 flex flex-col gap-3 overflow-y-auto pr-1 scrollbar-thin">
          <SuitStatusPanel />
          <VitalSignsPanel />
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
              <MemoryModule factCount={hud.memoryFactCount} uptimeSeconds={hud.uptimeSeconds} />
            </>
          )}
        </div>

        {/* Center */}
        <div className="col-span-6 flex flex-col items-center justify-between relative">
          <div
            className="absolute inset-0 opacity-[0.04] pointer-events-none"
            style={{
              backgroundImage:
                "linear-gradient(hsl(var(--primary)) 1px, transparent 1px), linear-gradient(90deg, hsl(var(--primary)) 1px, transparent 1px)",
              backgroundSize: "30px 30px",
            }}
          />

          {/* Wake word indicator */}
          <AnimatePresence>
            {wakeWord.active && (
              <motion.div
                className="absolute top-4 left-1/2 -translate-x-1/2 text-primary text-[11px] tracking-[0.4em] uppercase"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0 }}
              >
                Wake word detectado!
              </motion.div>
            )}
          </AnimatePresence>

          {/* Reactor */}
          <div className="flex-1 flex items-center justify-center w-full relative">
            <ArcReactor state={reactorState} size={340} powerPercent={87} />
            {/* EL widget glow ring when active */}
            <AnimatePresence>
              {elWidget.isCallActive && (
                <motion.div
                  className="absolute rounded-full pointer-events-none"
                  style={{ width: 360, height: 360 }}
                  initial={{ opacity: 0, scale: 0.9 }}
                  animate={{
                    opacity: elWidget.state === "speaking" ? [0.4, 0.8, 0.4] : [0.2, 0.4, 0.2],
                    scale: elWidget.state === "speaking" ? [1, 1.04, 1] : [1, 1.02, 1],
                    boxShadow: elWidget.state === "speaking"
                      ? ["0 0 40px 10px rgba(249,115,22,0.3)", "0 0 70px 20px rgba(249,115,22,0.5)", "0 0 40px 10px rgba(249,115,22,0.3)"]
                      : ["0 0 20px 5px rgba(249,115,22,0.15)", "0 0 40px 10px rgba(249,115,22,0.25)", "0 0 20px 5px rgba(249,115,22,0.15)"],
                  }}
                  exit={{ opacity: 0, scale: 0.95 }}
                  transition={{ duration: elWidget.state === "speaking" ? 0.6 : 1.5, repeat: Infinity, ease: "easeInOut" }}
                />
              )}
            </AnimatePresence>
          </div>

          {/* Live transcript / reply */}
          <div className="w-full px-4 mb-2 min-h-[80px] flex items-center justify-center">
            <AnimatePresence mode="wait">
              {fishAgent.isActive ? (
                <motion.div key="fish-agent-session" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="w-full max-w-2xl text-center" aria-live="polite">
                  <div className="text-[10px] uppercase tracking-[0.4em] text-sky-400 mb-2">
                    Fish Audio · {fishAgent.status === "connecting" ? "conectando" : fishAgent.mode === "speaking" ? "J.A.R.V.I.S. falando" : "ouvindo"}
                  </div>
                  <div className="max-h-20 overflow-y-auto space-y-1 text-sm text-foreground font-sans">
                    {fishAgent.transcript.slice(-4).map((segment) => (
                      <div key={`${segment.segmentId}-${segment.role}`} className={segment.role === "user" ? "text-muted-foreground" : "text-primary"}>
                        <span className="font-mono text-[10px] uppercase">{segment.role === "user" ? "Senhor" : "J.A.R.V.I.S."}: </span>{segment.text}
                      </div>
                    ))}
                  </div>
                </motion.div>
              ) : fishAgent.error ? (
                <motion.div key="fish-agent-error" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center text-sm text-destructive" role="alert">{fishAgent.error}</motion.div>
              ) : voice.listening && (voice.transcript || voice.interim) ? (
                <motion.div key="transcript" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center">
                  <div className="text-[10px] uppercase tracking-[0.4em] text-primary mb-2">Ouvindo</div>
                  <div className="text-lg text-foreground font-sans">
                    {voice.transcript}{" "}
                    <span className="text-muted-foreground italic">{voice.interim}</span>
                  </div>
                </motion.div>
              ) : elWidget.isCallActive ? (
                <motion.div key="el-widget-active" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center">
                  <div className="text-[10px] uppercase tracking-[0.4em] text-orange-400 mb-2 flex items-center justify-center gap-2">
                    <motion.div
                      className="w-2 h-2 rounded-full bg-orange-400"
                      animate={{ scale: [1, 1.5, 1], opacity: [1, 0.5, 1] }}
                      transition={{ duration: 0.8, repeat: Infinity }}
                    />
                    {elWidget.state === "speaking" ? "Jarvis falando" : elWidget.state === "listening" ? "Jarvis ouvindo" : "Jarvis conectando..."}
                  </div>
                  {elWidget.state === "speaking" && (
                    <div className="flex items-center justify-center gap-1 mt-2">
                      {[0, 0.1, 0.2, 0.15, 0.05].map((delay, i) => (
                        <motion.div
                          key={i}
                          className="w-1 bg-orange-400 rounded-full"
                          animate={{ height: ["4px", "20px", "4px"] }}
                          transition={{ duration: 0.6, repeat: Infinity, delay }}
                        />
                      ))}
                    </div>
                  )}
                </motion.div>
              ) : lastReply ? (
                <motion.div key="reply" initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="text-center max-w-2xl">
                  <div className="text-[10px] uppercase tracking-[0.4em] text-primary mb-2 flex items-center justify-center gap-2">
                    <Zap className="w-3 h-3" /> Jarvis
                  </div>
                  <div className="text-base text-foreground font-sans leading-relaxed">"{lastReply}"</div>
                </motion.div>
              ) : (
                <motion.div key="standby" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-center text-muted-foreground text-xs">
                  <div className="tracking-[0.4em] uppercase">Aguardando direção</div>
                  <div className="text-[10px] mt-1 opacity-60">
                    {microphoneMuted
                    ? "Microfone mutado • toque no assistente para ativar"
                    : wakeWordEnabled
                    ? 'Diga "Jarvis" para ativar • ou pressione Espaço'
                    : config.spacebarMic
                    ? 'Pressione Espaço ou use o microfone abaixo'
                    : config.elevenLabsAgentId
                    ? 'Clique no botão laranja (canto inferior direito) para conversa por voz'
                    : "Pressione o microfone para um comando ou use Fish para conversa ao vivo"}
                  </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>

          {/* Input bar */}
          <div className="w-full px-4 pb-3 space-y-3">
            <div className="flex items-center gap-2">
              {/* Wake word toggle */}
              <button
                onClick={() => setWakeWordEnabled((v) => !v)}
                title={wakeWordEnabled ? 'Desativar wake word "Jarvis"' : 'Ativar wake word "Jarvis"'}
                className={cn(
                  "flex-shrink-0 w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center",
                  wakeWordEnabled
                    ? "bg-primary/20 border-primary text-primary jarvis-glow"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-primary/40 hover:text-primary",
                )}
              >
                {wakeWordEnabled ? <Ear className="w-4 h-4" /> : <EarOff className="w-4 h-4" />}
              </button>

              {/* Mic toggle */}
              <button
                onClick={toggleMicrophone}
                aria-label={microphoneNeedsActivation ? "Ativar microfone do J.A.R.V.I.S." : "Mutar microfone do J.A.R.V.I.S."}
                aria-pressed={!microphoneMuted}
                title={microphoneNeedsActivation ? "Ativar o microfone e a escuta do J.A.R.V.I.S." : "Mutar todas as entradas de voz do J.A.R.V.I.S."}
                className={cn(
                  "flex-shrink-0 w-12 h-12 rounded-full border-2 transition-all flex items-center justify-center",
                  !microphoneMuted
                    ? "bg-primary/20 border-primary text-primary jarvis-glow"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-primary/40 hover:text-primary",
                )}
              >
                {!microphoneMuted && (voice.listening || wakeWordEnabled || fishAgent.isActive || elWidget.isCallActive) ? (
                  <motion.div animate={{ scale: [1, 1.15, 1] }} transition={{ duration: 1.4, repeat: Infinity }}>
                    <Mic className="w-5 h-5" />
                  </motion.div>
                ) : (
                  microphoneMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />
                )}
              </button>

              {/* TTS toggle */}
              <button
                onClick={() => { cancelSpeech(); setVoiceEnabled((v) => !v); }}
                title={voiceEnabled ? "Silenciar respostas" : "Ativar respostas em voz"}
                className={cn(
                  "flex-shrink-0 w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center",
                  voiceEnabled
                    ? "bg-primary/10 border-primary/50 text-primary"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-white/40",
                )}
              >
                {voiceEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
              </button>

              {/* ElevenLabs toggle */}
              <button
                onClick={() => setUseElevenLabs((v) => !v)}
                title={useElevenLabs ? "Usando voz ElevenLabs" : "Usando voz do navegador — clique para ElevenLabs"}
                className={cn(
                  "flex-shrink-0 w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center text-[9px] font-bold tracking-tight",
                  useElevenLabs
                    ? "bg-orange-500/15 border-orange-500/50 text-orange-400"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-white/40",
                )}
              >
                EL
              </button>

              {/* Fish Audio live agent — independent from the existing ElevenLabs TTS/widget */}
              <button
                onClick={toggleFishAgent}
                disabled={microphoneMuted || elWidget.isCallActive || fishAgent.status === "connecting"}
                title={microphoneMuted ? "Ative o microfone antes de iniciar Fish Audio" : elWidget.isCallActive ? "Encerre a conversa ElevenLabs antes de iniciar Fish Audio" : fishAgent.isActive ? "Encerrar conversa Fish Audio" : "Iniciar conversa ao vivo com J.A.R.V.I.S. (Fish Audio)"}
                aria-label={fishAgent.isActive ? "Encerrar conversa Fish Audio" : "Iniciar conversa Fish Audio"}
                className={cn(
                  "flex-shrink-0 w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center",
                  fishAgent.isActive
                    ? "bg-sky-500/15 border-sky-400/60 text-sky-300"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-sky-400/50 hover:text-sky-300",
                  (microphoneMuted || elWidget.isCallActive || fishAgent.status === "connecting") && "opacity-40 cursor-not-allowed",
                )}
              >
                {fishAgent.isActive ? <PhoneOff className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
              </button>

              {/* Gesture toggle — only active when camera is on */}
              <button
                onClick={() => setGestureEnabled((v) => !v)}
                title={
                  vision.mode !== "camera"
                    ? "Ative a câmera para usar gestos"
                    : gestureEnabled
                    ? "Desativar controle por gestos"
                    : "Ativar controle por gestos (câmera ativa)"
                }
                disabled={vision.mode !== "camera"}
                className={cn(
                  "flex-shrink-0 w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center",
                  gestureEnabled && vision.mode === "camera"
                    ? "bg-violet-500/15 border-violet-500/50 text-violet-400"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-white/40 disabled:opacity-30 disabled:cursor-not-allowed",
                )}
              >
                <Hand className="w-4 h-4" />
              </button>

              {/* Plan trigger button */}
              <button
                onClick={() => {
                  const goal = textInput.trim();
                  if (goal) { triggerPlan(goal); setTextInput(""); }
                  else { setTextInput("planeje "); }
                }}
                disabled={planLoading}
                title="Criar plano autônomo para o objetivo"
                className={cn(
                  "flex-shrink-0 w-10 h-10 rounded-full border-2 transition-all flex items-center justify-center",
                  planLoading
                    ? "bg-amber-500/15 border-amber-500/50 text-amber-400"
                    : "bg-white/5 border-white/20 text-muted-foreground hover:border-primary/40 hover:text-primary",
                )}
              >
                <BrainCircuit className="w-4 h-4" />
              </button>

              {/* Text input */}
              <form
                className="flex-1 flex items-center gap-2"
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!textInput.trim()) return;
                  if (fishAgent.isActive) {
                    if (fishAgent.sendText(textInput)) setTextInput("");
                    return;
                  }
                  handleSubmit(textInput, "text");
                  setTextInput("");
                }}
              >
                <input
                  type="text"
                  value={textInput}
                  onChange={(e) => setTextInput(e.target.value)}
                  placeholder="Digite um comando..."
                  className="flex-1 bg-black/60 border-2 border-primary/30 focus:border-primary rounded-full px-5 py-3 text-sm font-sans outline-none transition-all jarvis-border-glow placeholder:text-muted-foreground/50"
                />
                <button
                  type="submit"
                  disabled={!textInput.trim() || (fishAgent.isActive ? fishAgent.status !== "connected" : sendCommand.isPending)}
                  className="flex-shrink-0 w-12 h-12 rounded-full bg-primary/15 hover:bg-primary/30 border-2 border-primary/50 hover:border-primary text-primary disabled:opacity-30 disabled:cursor-not-allowed transition-all flex items-center justify-center jarvis-border-glow"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>

            {/* Briefing Mode */}
            <div className="w-full px-1">
              <BriefingButton
                state={briefing.state}
                script={briefing.script}
                onStart={briefing.start}
                onCancel={briefing.cancel}
              />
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
              {/* Vision snapshot quick action */}
              {vision.mode !== "off" && (
                <button
                  onClick={() => handleVisionSnapshot()}
                  disabled={vision.analyzing}
                  className="px-3 py-1.5 rounded-full border text-[11px] uppercase tracking-wider transition-all bg-green-500/10 border-green-500/40 text-green-400 hover:bg-green-500/20 disabled:opacity-40"
                >
                  <Radio className="w-3 h-3 inline mr-1" />
                  Analisar Tela
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Right column */}
        <div className="col-span-3 flex flex-col gap-3 overflow-y-auto pr-1 scrollbar-thin">
          <ThreatAnalysisPanel />
          <SecurityPanel />
          <SmartHomePanel />
          <EnergyMonitor />
          <EnvironmentPanel />
          <VisionModule
            mode={vision.mode}
            lastAnalysis={vision.lastAnalysis}
            analyzing={vision.analyzing}
            error={vision.error}
            agentOnline={hud?.agentOnline ?? false}
            onStartScreen={vision.startScreen}
            onStartCamera={vision.startCamera}
            onStop={vision.stop}
            onSnapshot={handleVisionSnapshot}
          />
          <MediaModule onAction={(intent) => handleSubmit(intent, "button")} />
          <AgendaModule />
          <BusinessMemoryModule speak={voiceEnabled ? speak : undefined} />
          <N8nModule onAction={handleN8nAction} />
          <ManusOperatorPanel />
          <AgentHistoryPanel />
          <LabModule onCommand={(text) => handleSubmit(text, "button")} />
          <CapabilitiesModule onCommand={(text) => handleSubmit(text, "button")} />
          <TacticalScanModule onReply={setLastReply} speak={voiceEnabled ? speak : undefined} />

          {/* Task Planner */}
          <AnimatePresence>
            {activePlan && (
              <TaskPlanner
                goal={activePlan.goal}
                steps={activePlan.steps}
                reply={activePlan.reply}
                onExecuteStep={executeStep}
                onClose={() => setActivePlan(null)}
              />
            )}
          </AnimatePresence>

          {/* Activity log */}
          <div className="flex-1 bg-white/[0.02] border border-white/10 rounded-lg p-4 flex flex-col min-h-[140px]">
            <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/5">
              <Activity className="w-4 h-4 text-primary" />
              <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-mono">Command Log</div>
            </div>
            <div className="flex-1 overflow-y-auto space-y-2 scrollbar-thin pr-1 font-mono text-[11px]">
              {log.length === 0 ? (
                <div className="text-muted-foreground/60 italic text-[11px]">No commands yet. System standing by.</div>
              ) : (
                log.map((entry) => (
                  <div key={entry.id} className="border-l-2 border-primary/40 pl-2 py-1">
                    <div className="flex items-center justify-between text-[9px] text-muted-foreground/60 uppercase tracking-wider">
                      <span>{entry.source}</span>
                      <span>{new Date(entry.createdAt).toLocaleTimeString()}</span>
                    </div>
                    <div className="text-foreground truncate">› {entry.command}</div>
                    {entry.reply && <div className="text-primary/80 truncate text-[10px] italic">{entry.reply}</div>}
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>
      <HudNotifications notifications={notifications} onDismiss={dismissNotif} />
      <FirstTimeTutorial />
    </div>
  );
}

function MiniAssistantWidget({
  muted,
  needsActivation,
  status,
  onToggle,
}: {
  muted: boolean;
  needsActivation: boolean;
  status: string;
  onToggle: () => void;
}) {
  return (
    <motion.button
      type="button"
      onClick={onToggle}
      aria-label={needsActivation ? "Ativar o microfone do J.A.R.V.I.S." : "Mutar o microfone do J.A.R.V.I.S."}
      aria-pressed={!muted}
      title={needsActivation ? "Toque para ativar o assistente" : "Toque para mutar a captura de voz"}
      className={cn(
        "flex items-center gap-2.5 rounded-full border px-3 py-1.5 transition-colors",
        muted
          ? "border-white/15 bg-white/[0.03] text-muted-foreground hover:border-primary/40 hover:text-primary"
          : "border-primary/40 bg-primary/[0.07] text-primary hover:bg-primary/[0.12]",
      )}
    >
      <span className="relative flex h-7 w-7 items-center justify-center rounded-full border border-current/40 bg-black/50">
        {!muted && (
          <motion.span
            className="absolute inset-0 rounded-full border border-primary/60"
            animate={{ scale: [1, 1.45], opacity: [0.6, 0] }}
            transition={{ duration: 1.4, repeat: Infinity }}
          />
        )}
        <Bot className="relative z-10 h-4 w-4" />
      </span>
      <span className="flex flex-col text-left leading-tight">
        <span className="text-[9px] font-bold tracking-[0.22em]">J.A.R.V.I.S.</span>
        <span className="text-[8px] uppercase tracking-[0.16em] opacity-70" aria-live="polite">{status}</span>
      </span>
      {muted ? <MicOff className="h-3.5 w-3.5 opacity-70" /> : <Mic className="h-3.5 w-3.5" />}
    </motion.button>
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
