import { useEffect, useState } from "react";
import { ExternalLink, Globe2, Loader2, Send, ShieldCheck } from "lucide-react";

type ManusStatus = {
  configured: boolean;
  browserOperator: boolean;
  authorization: string;
};

export function ManusOperatorPanel() {
  const [status, setStatus] = useState<ManusStatus | null>(null);
  const [prompt, setPrompt] = useState("");
  const [sending, setSending] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const [taskUrl, setTaskUrl] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch("/api/jarvis/manus/status")
      .then((response) => response.json() as Promise<ManusStatus>)
      .then((data) => {
        if (active) setStatus(data);
      })
      .catch(() => {
        if (active) setFeedback("Status da Manus indisponível.");
      });
    return () => {
      active = false;
    };
  }, []);

  const submit = async () => {
    const trimmed = prompt.trim();
    if (!trimmed || sending) return;
    if (!window.confirm("Enviar esta tarefa para a Manus e permitir que ela solicite controle do Browser Operator?")) {
      return;
    }

    setSending(true);
    setFeedback(null);
    setTaskUrl(null);
    try {
      const response = await fetch("/api/jarvis/manus/task", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ prompt: trimmed, useBrowserOperator: true }),
      });
      const data = (await response.json()) as {
        message?: string;
        error?: string;
        taskUrl?: string | null;
      };
      if (!response.ok) throw new Error(data.error || "Falha ao enviar tarefa.");
      setFeedback(data.message || "Tarefa enviada à Manus.");
      setTaskUrl(data.taskUrl || null);
      setPrompt("");
    } catch (error) {
      setFeedback(error instanceof Error ? error.message : "Falha ao enviar tarefa.");
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="rounded-lg border border-violet-400/25 bg-violet-500/[0.04] p-4 space-y-3">
      <div className="flex items-center justify-between border-b border-violet-300/10 pb-2">
        <div className="flex items-center gap-2">
          <Globe2 className="h-4 w-4 text-violet-300" />
          <div>
            <div className="text-[10px] uppercase tracking-[0.25em] text-violet-300">Manus Operator</div>
            <div className="text-[10px] text-muted-foreground">Delegação de tarefas no navegador</div>
          </div>
        </div>
        <span className={status?.configured ? "text-[10px] text-emerald-300" : "text-[10px] text-amber-300"}>
          {status?.configured ? "API ONLINE" : "NÃO CONFIGURADO"}
        </span>
      </div>

      <div className="flex items-start gap-2 text-[10px] leading-relaxed text-muted-foreground">
        <ShieldCheck className="mt-0.5 h-3.5 w-3.5 flex-shrink-0 text-violet-300" />
        <span>{status?.authorization || "A autorização permanece sob controle da Manus."}</span>
      </div>

      <textarea
        value={prompt}
        onChange={(event) => setPrompt(event.target.value)}
        placeholder="Ex.: pesquise três fornecedores e organize os resultados em uma tabela"
        rows={3}
        maxLength={20_000}
        className="w-full resize-y rounded border border-violet-300/20 bg-black/30 px-3 py-2 text-xs text-foreground outline-none focus:border-violet-300/60"
      />

      <button
        type="button"
        onClick={submit}
        disabled={!prompt.trim() || sending || !status?.configured}
        className="flex w-full items-center justify-center gap-2 rounded border border-violet-300/40 bg-violet-400/10 px-3 py-2 text-[10px] uppercase tracking-wider text-violet-200 transition hover:bg-violet-400/20 disabled:cursor-not-allowed disabled:opacity-40"
      >
        {sending ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Send className="h-3.5 w-3.5" />}
        {sending ? "Enviando..." : "Enviar para Manus"}
      </button>

      {feedback && <div className="text-[10px] leading-relaxed text-violet-200">{feedback}</div>}
      {taskUrl && (
        <a
          href={taskUrl}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1 text-[10px] text-violet-300 hover:text-violet-100"
        >
          Abrir tarefa na Manus <ExternalLink className="h-3 w-3" />
        </a>
      )}
    </section>
  );
}