import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  CheckCircle,
  XCircle,
  AlertCircle,
  X,
} from "lucide-react";
import { useLocalConfig } from "@/hooks/use-local-config";

interface ServerCheck {
  id: string;
  label: string;
  ok: boolean;
  detail: string;
}

interface ClientCheck {
  id: string;
  label: string;
  ok: boolean | null;
  detail: string;
  fix: string;
}

const FIXES: Record<string, string> = {
  openai:
    'Se estiver no Replit, use a integracao OpenAI em Tools > Integrations. Fora do Replit, adicione OPENAI_API_KEY nos Secrets (cadeado no menu lateral).',
  db:
    'O banco PostgreSQL deve ser provisionado automaticamente. Reinicie o servidor no workflow "API Server".',
  memory:
    'No HUD, abra o modulo "Memoria de Negocio", aba Memoria. Preencha os dados do seu negocio e clique em Salvar.',
  autonomy:
    'No modulo "Memoria de Negocio", aba Autonomia: configure o webhook e ative o loop para relatorios automaticos.',
  n8n_base:
    'No modulo de Agentes (N8N) no HUD, clique no icone de engrenagem e cole a URL base do seu webhook N8N.',
  elevenLabs:
    'No HUD, clique no botao EL (ElevenLabs) e configure o Agent ID. O Jarvis funciona perfeitamente sem ele usando a voz do navegador.',
  microphone:
    'Clique no icone de camera/microfone na barra de endereco do navegador e selecione "Sempre permitir".',
  camera:
    'Clique no icone de camera na barra de endereco e selecione "Sempre permitir". Necessario para o modulo de Visao.',
};

function statusIcon(ok: boolean | null) {
  if (ok === null)
    return <AlertCircle className="w-3.5 h-3.5 text-yellow-500 flex-shrink-0" />;
  return ok ? (
    <CheckCircle className="w-3.5 h-3.5 text-green-500 flex-shrink-0" />
  ) : (
    <XCircle className="w-3.5 h-3.5 text-red-400 flex-shrink-0" />
  );
}

export function SystemHealthPanel() {
  const { config } = useLocalConfig();
  const [open, setOpen] = useState(false);
  const [dismissed, setDismissed] = useState(false);
  const [serverChecks, setServerChecks] = useState<ServerCheck[]>([]);
  const [clientChecks, setClientChecks] = useState<ClientCheck[]>([]);
  const [loading, setLoading] = useState(false);
  const [lastChecked, setLastChecked] = useState<Date | null>(null);

  const runClientChecks = useCallback(async () => {
    const checks: ClientCheck[] = [];

    // N8N base URL (optional — warn only, app falls back to native AI)
    const hasN8n = !!(
      config.n8nWebhookBase &&
      !config.n8nWebhookBase.includes("example.com")
    );
    checks.push({
      id: "n8n_base",
      label: "N8N Webhooks",
      ok: hasN8n ? true : null,
      detail: hasN8n
        ? "URLs de webhook configuradas."
        : "Opcional: cole sua URL do N8N para acoes avancadas. O Jarvis usa IA nativa enquanto isso.",
      fix: FIXES["n8n_base"]!,
    });

    // ElevenLabs (optional — warn only, browser TTS works fine)
    const hasEl = !!config.elevenLabsAgentId?.trim();
    checks.push({
      id: "elevenLabs",
      label: "ElevenLabs TTS",
      ok: hasEl ? true : null,
      detail: hasEl
        ? "Agent ID configurado. Voz premium ativa."
        : "Opcional: voz nativa do navegador ativa e funcional. Configure o ElevenLabs para voz premium.",
      fix: FIXES["elevenLabs"]!,
    });

    // Microphone permission
    // "prompt" = not yet requested = warning (null), not an error
    // "denied" = explicitly blocked = error (false)
    try {
      const result = await navigator.permissions.query({
        name: "microphone" as PermissionName,
      });
      checks.push({
        id: "microphone",
        label: "Permissao de Microfone",
        ok: result.state === "granted" ? true : result.state === "denied" ? false : null,
        detail:
          result.state === "granted"
            ? "Permissao concedida. Reconhecimento de voz operacional."
            : result.state === "prompt"
            ? "Clique no botao de microfone no HUD para ativar e conceder permissao."
            : "Permissao bloqueada pelo navegador. Clique no cadeado na barra de endereco para liberar.",
        fix: FIXES["microphone"]!,
      });
    } catch {
      checks.push({
        id: "microphone",
        label: "Permissao de Microfone",
        ok: null,
        detail: "Nao foi possivel verificar permissao. Clique no microfone para testar.",
        fix: FIXES["microphone"]!,
      });
    }

    // Camera permission
    // "prompt" = not yet requested = warning, not an error (camera is optional)
    try {
      const result = await navigator.permissions.query({
        name: "camera" as PermissionName,
      });
      checks.push({
        id: "camera",
        label: "Permissao de Camera",
        ok: result.state === "granted" ? true : result.state === "denied" ? false : null,
        detail:
          result.state === "granted"
            ? "Permissao concedida. Modulo de Visao operacional."
            : result.state === "prompt"
            ? "Opcional: clique em CAM no modulo de Visao para ativar e conceder permissao."
            : "Permissao bloqueada. Acesse o cadeado na barra de endereco para liberar.",
        fix: FIXES["camera"]!,
      });
    } catch {
      checks.push({
        id: "camera",
        label: "Permissao de Camera",
        ok: null,
        detail: "Opcional: clique em CAM no modulo de Visao para usar.",
        fix: FIXES["camera"]!,
      });
    }

    setClientChecks(checks);
  }, [config]);

  const runServerChecks = useCallback(async () => {
    try {
      const res = await fetch("/api/jarvis/system-health");
      if (!res.ok) return;
      const data = await res.json();
      setServerChecks(
        (data.checks as ServerCheck[]).map((c) => ({
          ...c,
          fix: FIXES[c.id] ?? "Consulte os logs do servidor para mais detalhes.",
        }))
      );
    } catch {
      // server unavailable
    }
  }, []);

  const runAll = useCallback(async () => {
    setLoading(true);
    await Promise.all([runServerChecks(), runClientChecks()]);
    setLastChecked(new Date());
    setLoading(false);
  }, [runServerChecks, runClientChecks]);

  useEffect(() => {
    runAll();
  }, [runAll]);

  const allChecks = [
    ...serverChecks.map((c) => ({
      ...c,
      fix: FIXES[c.id] ?? "",
    })),
    ...clientChecks,
  ];

  const failingChecks = allChecks.filter((c) => c.ok === false);
  const warningChecks = allChecks.filter((c) => c.ok === null);
  const allOk = failingChecks.length === 0;

  if (dismissed) return null;

  const summaryColor = allOk && warningChecks.length === 0
    ? "border-green-500/30 bg-green-500/5"
    : failingChecks.length > 0
    ? "border-red-500/20 bg-red-500/5"
    : "border-yellow-500/20 bg-yellow-500/5";

  const summaryTextColor = allOk && warningChecks.length === 0
    ? "text-green-400"
    : failingChecks.length > 0
    ? "text-red-400"
    : "text-yellow-400";

  const summaryLabel = failingChecks.length > 0
    ? `${failingChecks.length} problema${failingChecks.length !== 1 ? "s" : ""} critico${failingChecks.length !== 1 ? "s" : ""}${warningChecks.length > 0 ? ` · ${warningChecks.length} opcional${warningChecks.length !== 1 ? "is" : ""} nao configurado${warningChecks.length !== 1 ? "s" : ""}` : ""}`
    : warningChecks.length > 0
    ? `${warningChecks.length} item${warningChecks.length !== 1 ? "s" : ""} opcional${warningChecks.length !== 1 ? "is" : ""} nao configurado${warningChecks.length !== 1 ? "s" : ""}`
    : "Todos os sistemas operacionais";

  return (
    <div className={`flex-shrink-0 border-b ${summaryColor} font-mono`}>
      {/* Summary bar */}
      <div className="flex items-center justify-between px-6 py-2">
        <button
          onClick={() => setOpen((o) => !o)}
          className="flex items-center gap-3 flex-1 min-w-0"
        >
          {allOk ? (
            <ShieldCheck className="w-4 h-4 text-green-400 flex-shrink-0" />
          ) : (
            <ShieldAlert className={`w-4 h-4 flex-shrink-0 ${summaryTextColor}`} />
          )}
          <span className={`text-[10px] uppercase tracking-[0.25em] ${summaryTextColor}`}>
            {summaryLabel}
          </span>
          {!allOk && (
            <span className="text-[9px] text-muted-foreground ml-1">
              — clique para ver como resolver
            </span>
          )}
          {open ? (
            <ChevronUp className="w-3 h-3 text-muted-foreground ml-auto" />
          ) : (
            <ChevronDown className="w-3 h-3 text-muted-foreground ml-auto" />
          )}
        </button>

        <div className="flex items-center gap-2 ml-4">
          {lastChecked && (
            <span className="text-[9px] text-muted-foreground/50">
              {lastChecked.toLocaleTimeString("pt-BR")}
            </span>
          )}
          <button
            onClick={(e) => { e.stopPropagation(); runAll(); }}
            disabled={loading}
            className="p-1 rounded hover:bg-white/5 text-muted-foreground hover:text-foreground transition-colors"
            title="Verificar novamente"
          >
            <RefreshCw className={`w-3 h-3 ${loading ? "animate-spin" : ""}`} />
          </button>
          {allOk && (
            <button
              onClick={() => setDismissed(true)}
              className="p-1 rounded hover:bg-white/5 text-muted-foreground/40 hover:text-muted-foreground transition-colors"
              title="Fechar painel"
            >
              <X className="w-3 h-3" />
            </button>
          )}
        </div>
      </div>

      {/* Expanded details */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-6 pb-4 grid grid-cols-2 gap-2">
              {allChecks.map((check) => (
                <div
                  key={check.id}
                  className={`rounded border p-3 space-y-1.5 ${
                    check.ok === false
                      ? "border-red-500/20 bg-red-500/5"
                      : check.ok === null
                      ? "border-yellow-500/20 bg-yellow-500/5"
                      : "border-green-500/20 bg-green-500/5"
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {statusIcon(check.ok)}
                    <span className="text-[10px] uppercase tracking-wider font-mono text-foreground/90">
                      {check.label}
                    </span>
                  </div>
                  <p className="text-[10px] text-muted-foreground leading-relaxed pl-5">
                    {check.detail}
                  </p>
                  {check.ok !== true && check.fix && (
                    <div className="pl-5 pt-1">
                      <p className="text-[9px] text-yellow-400/80 leading-relaxed border-l border-yellow-500/30 pl-2">
                        Como resolver: {check.fix}
                      </p>
                    </div>
                  )}
                </div>
              ))}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
