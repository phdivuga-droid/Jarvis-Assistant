import { Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import { Layout } from "@/components/layout";
import ChatPage from "@/pages/chat";
import InsightsPage from "@/pages/insights";
import TrainingPage from "@/pages/training";
import HudPage from "@/pages/hud";
import HologramsPage from "@/pages/holograms";
import { useCallback, useEffect, useState, type FormEvent } from "react";

const queryClient = new QueryClient();
type AuthState = "checking" | "unavailable" | "unconfigured" | "unauthenticated" | "authenticated";

function Router() {
  return (
    <Switch>
      <Route path="/" component={HudPage} />
      <Route path="/chat" component={ChatPage} />
      <Route path="/insights" component={InsightsPage} />
      <Route path="/training" component={TrainingPage} />
      <Route path="/holograms" component={HologramsPage} />
      <Route component={NotFound} />
    </Switch>
  );
}

function AccessPanel({
  state,
  onRetry,
  onLogin,
}: {
  state: AuthState;
  onRetry: () => void;
  onLogin: (event: FormEvent<HTMLFormElement>) => Promise<void>;
}) {
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await onLogin(event);
      setPassword("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Não foi possível autenticar.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen flex items-center justify-center bg-background text-foreground p-6">
      <section className="w-full max-w-md border border-primary/30 bg-card/90 p-7 shadow-[0_0_40px_rgba(0,243,255,0.08)]">
        <p className="text-xs uppercase tracking-[0.3em] text-primary">Canal seguro</p>
        <h1 className="mt-3 text-2xl font-semibold tracking-widest">J.A.R.V.I.S.</h1>
        <p className="mt-2 text-sm text-muted-foreground">Acesso pessoal protegido. A cortesia não substitui autenticação.</p>

        {state === "checking" && <p className="mt-6 text-sm">Verificando sessão…</p>}
        {state === "unavailable" && (
          <div className="mt-6 space-y-3">
            <p className="text-sm text-destructive">Não foi possível verificar a sessão com a API.</p>
            <button className="rounded border border-primary/40 px-4 py-2 text-sm hover:bg-primary/10" onClick={onRetry}>Tentar novamente</button>
          </div>
        )}
        {state === "unconfigured" && (
          <div className="mt-6 space-y-3 text-sm">
            <p className="text-destructive">A autenticação obrigatória ainda não foi configurada no servidor.</p>
            <p>Adicione <code>JARVIS_OWNER_PASSWORD</code> aos Secrets do servidor, com pelo menos 16 caracteres. Para o agente Desktop, configure também <code>JARVIS_AGENT_TOKEN</code> no servidor e no computador autorizado.</p>
            <p className="text-muted-foreground">Não envie esses valores por chat. A API privada permanecerá bloqueada até a configuração.</p>
          </div>
        )}
        {state === "unauthenticated" && (
          <form className="mt-6 space-y-4" onSubmit={submit}>
            <label className="block space-y-2 text-sm" htmlFor="jarvis-owner-password">
              <span>Senha do proprietário</span>
              <input
                id="jarvis-owner-password"
                name="password"
                className="w-full rounded border border-border bg-background px-3 py-2 outline-none focus:border-primary"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                required
                maxLength={256}
              />
            </label>
            {error && <p className="text-sm text-destructive" role="alert">{error}</p>}
            <button className="w-full rounded border border-primary/50 bg-primary/10 px-4 py-2 text-sm text-primary hover:bg-primary/20 disabled:opacity-50" type="submit" disabled={busy}>
              {busy ? "Autenticando…" : "Entrar"}
            </button>
          </form>
        )}
      </section>
    </main>
  );
}

function App() {
  const [authState, setAuthState] = useState<AuthState>("checking");

  const checkSession = useCallback(async () => {
    setAuthState("checking");
    try {
      const response = await fetch("/api/auth/session", { credentials: "same-origin", cache: "no-store" });
      if (!response.ok) throw new Error("API de autenticação indisponível.");
      const session = await response.json() as { configured?: boolean; authenticated?: boolean };
      setAuthState(!session.configured ? "unconfigured" : session.authenticated ? "authenticated" : "unauthenticated");
    } catch {
      setAuthState("unavailable");
    }
  }, []);

  useEffect(() => {
    document.documentElement.classList.add("dark");
    void checkSession();
  }, [checkSession]);

  const login = async (event: FormEvent<HTMLFormElement>) => {
    const formData = new FormData(event.currentTarget);
    const password = String(formData.get("password") ?? "");
    const response = await fetch("/api/auth/login", {
      method: "POST",
      credentials: "same-origin",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password }),
    });
    const result = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) throw new Error(result.error || "Credencial inválida.");
    queryClient.clear();
    setAuthState("authenticated");
  };

  const logout = async () => {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" }).catch(() => undefined);
    queryClient.clear();
    setAuthState("unauthenticated");
  };

  if (authState !== "authenticated") {
    return <AccessPanel state={authState} onRetry={() => void checkSession()} onLogin={login} />;
  }

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Layout onLogout={logout}>
            <Router />
          </Layout>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;