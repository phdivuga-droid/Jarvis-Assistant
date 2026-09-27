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
import { useEffect } from "react";

const queryClient = new QueryClient();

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

function App() {
  useEffect(() => {
    // Force dark mode for JARVIS aesthetic
    document.documentElement.classList.add("dark");
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <WouterRouter base={import.meta.env.BASE_URL.replace(/\/$/, "")}>
          <Layout>
            <Router />
          </Layout>
        </WouterRouter>
        <Toaster />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
