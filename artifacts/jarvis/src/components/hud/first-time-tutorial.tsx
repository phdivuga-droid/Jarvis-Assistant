import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ChevronRight,
  ChevronLeft,
  Zap,
  Brain,
  Mic,
  Globe,
  CheckCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "jarvis_onboarding_v1";

interface Step {
  id: string;
  icon: React.ReactNode;
  title: string;
  subtitle: string;
  body: string;
  tip: string;
  color: string;
  borderColor: string;
}

const STEPS: Step[] = [
  {
    id: "welcome",
    icon: <Zap className="w-8 h-8" />,
    title: "J.A.R.V.I.S. Operacional",
    subtitle: "Bem-vindo ao sistema",
    body: "Seu assistente de IA pessoal estilo Tony Stark está ativo. Voz, agenda, automações e inteligência autônoma — tudo em um único HUD tático.",
    tip: "Diga 'Jarvis' + seu comando, ou clique no microfone para começar.",
    color: "text-cyan-400",
    borderColor: "border-cyan-500/40",
  },
  {
    id: "voice",
    icon: <Mic className="w-8 h-8" />,
    title: "Controle por Voz",
    subtitle: "Comandos naturais em PT-BR",
    body: "Fale qualquer coisa. O Jarvis entende comandos de PC, abre sites, pesquisa no Google e conversa com inteligência.",
    tip: '"Abra o YouTube" · "Pesquise notícias de IA" · "Abra a calculadora" · "Bloquear PC"',
    color: "text-green-400",
    borderColor: "border-green-500/40",
  },
  {
    id: "browser",
    icon: <Globe className="w-8 h-8" />,
    title: "Abrir Sites e Pesquisar",
    subtitle: "Navegação por voz ou texto",
    body: 'Diga "abra o [site]" para abrir qualquer site no navegador. Diga "pesquise [assunto]" para buscar direto no Google.',
    tip: '"Abra o GitHub" · "Abra o Netflix" · "Pesquise como usar N8N" · "Abrir o Notion"',
    color: "text-violet-400",
    borderColor: "border-violet-500/40",
  },
  {
    id: "memory",
    icon: <Brain className="w-8 h-8" />,
    title: "Memória de Negócio",
    subtitle: "Treinar o Jarvis para sua realidade",
    body: "Configure o contexto do seu negócio para que o Jarvis dê respostas personalizadas. Acesse o módulo no painel direito do HUD.",
    tip: "HUD → módulo \"Memoria de Negocio\" → aba Memoria → preencha e clique em Salvar.",
    color: "text-amber-400",
    borderColor: "border-amber-500/40",
  },
];

function ProgressDots({ total, current }: { total: number; current: number }) {
  return (
    <div className="flex gap-1.5">
      {Array.from({ length: total }).map((_, i) => (
        <motion.div
          key={i}
          animate={{
            width: i === current ? 20 : 6,
            backgroundColor: i === current ? "#00f3ff" : i < current ? "#22c55e" : "rgba(255,255,255,0.2)",
          }}
          transition={{ duration: 0.25 }}
          className="h-1.5 rounded-full"
        />
      ))}
    </div>
  );
}

export function FirstTimeTutorial() {
  const [visible, setVisible] = useState(false);
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(false);

  useEffect(() => {
    const seen = localStorage.getItem(STORAGE_KEY);
    if (!seen) {
      const t = setTimeout(() => setVisible(true), 1200);
      return () => clearTimeout(t);
    }
    return undefined;
  }, []);

  const dismiss = () => {
    localStorage.setItem(STORAGE_KEY, "1");
    setVisible(false);
  };

  const complete = () => {
    setDone(true);
    localStorage.setItem(STORAGE_KEY, "1");
    setTimeout(() => setVisible(false), 1800);
  };

  const current = STEPS[step]!;
  const isLast = step === STEPS.length - 1;

  if (!visible) return null;

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center pointer-events-none">
      {/* Backdrop */}
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm pointer-events-auto"
        onClick={dismiss}
      />

      {/* Panel */}
      <motion.div
        key={done ? "done" : "tutorial"}
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        exit={{ opacity: 0, scale: 0.9, y: 20 }}
        transition={{ type: "spring", stiffness: 300, damping: 28 }}
        className="relative z-10 pointer-events-auto w-[440px] rounded-2xl border border-primary/30 bg-black/90 shadow-2xl shadow-primary/10 overflow-hidden font-mono"
      >
        {/* Top scanner bar */}
        <motion.div
          className="h-0.5 bg-gradient-to-r from-transparent via-primary to-transparent"
          animate={{ opacity: [0.4, 1, 0.4] }}
          transition={{ duration: 2, repeat: Infinity }}
        />

        {done ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="flex flex-col items-center gap-4 p-10 text-center"
          >
            <motion.div
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 300, delay: 0.1 }}
              className="text-green-400"
            >
              <CheckCircle className="w-14 h-14" />
            </motion.div>
            <div className="text-lg font-bold text-foreground">Sistema Configurado</div>
            <div className="text-[12px] text-muted-foreground">
              J.A.R.V.I.S. pronto para operar, senhor.
            </div>
          </motion.div>
        ) : (
          <>
            {/* Header */}
            <div className="flex items-center justify-between px-6 pt-5 pb-0">
              <div className="text-[9px] uppercase tracking-[0.3em] text-muted-foreground/60">
                Configuração inicial — {step + 1}/{STEPS.length}
              </div>
              <button
                onClick={dismiss}
                className="p-1 rounded hover:bg-white/10 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
                title="Pular tutorial"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>

            {/* Step content */}
            <AnimatePresence mode="wait">
              <motion.div
                key={step}
                initial={{ opacity: 0, x: 24 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -24 }}
                transition={{ duration: 0.22 }}
                className="px-6 pt-5 pb-4"
              >
                {/* Icon */}
                <div className={cn("mb-4", current.color)}>
                  <motion.div
                    animate={{ rotate: [0, 5, -5, 0] }}
                    transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                    className="inline-block"
                  >
                    {current.icon}
                  </motion.div>
                </div>

                {/* Text */}
                <div className="text-[10px] uppercase tracking-[0.25em] text-muted-foreground mb-1">
                  {current.subtitle}
                </div>
                <div className="text-xl font-bold text-foreground mb-3">
                  {current.title}
                </div>
                <p className="text-[13px] text-muted-foreground/80 leading-relaxed mb-4">
                  {current.body}
                </p>

                {/* Tip box */}
                <div className={cn("rounded-lg border p-3", current.borderColor, "bg-white/[0.02]")}>
                  <div className={cn("text-[9px] uppercase tracking-[0.2em] mb-1.5", current.color)}>
                    Exemplo
                  </div>
                  <p className={cn("text-[11px] leading-relaxed", current.color, "opacity-80")}>
                    {current.tip}
                  </p>
                </div>
              </motion.div>
            </AnimatePresence>

            {/* Footer */}
            <div className="flex items-center justify-between px-6 pb-5">
              <ProgressDots total={STEPS.length} current={step} />

              <div className="flex items-center gap-2">
                {step > 0 && (
                  <button
                    onClick={() => setStep((s) => s - 1)}
                    className="flex items-center gap-1 px-3 py-1.5 rounded-full border border-white/10 text-[10px] text-muted-foreground hover:border-white/30 hover:text-foreground transition-all"
                  >
                    <ChevronLeft className="w-3 h-3" />
                    Voltar
                  </button>
                )}
                <motion.button
                  whileTap={{ scale: 0.96 }}
                  onClick={isLast ? complete : () => setStep((s) => s + 1)}
                  className={cn(
                    "flex items-center gap-1.5 px-4 py-2 rounded-full text-[11px] font-semibold transition-all",
                    isLast
                      ? "bg-green-500/20 border border-green-500/50 text-green-300 hover:bg-green-500/30"
                      : "bg-primary/15 border border-primary/40 text-primary hover:bg-primary/25",
                  )}
                >
                  {isLast ? "Concluir" : "Próximo"}
                  <ChevronRight className="w-3.5 h-3.5" />
                </motion.button>
              </div>
            </div>
          </>
        )}
      </motion.div>
    </div>
  );
}
