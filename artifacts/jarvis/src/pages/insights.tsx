import { useGetStats } from "@workspace/api-client-react";
import { format } from "date-fns";
import { Activity, MessageSquare, Database, Clock, Users, Cpu, ShieldAlert } from "lucide-react";
import { cn } from "@/lib/utils";

export default function InsightsPage() {
  const { data: stats, isLoading, isError } = useGetStats();

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-4 text-primary">
          <div className="w-12 h-12 border-2 border-t-primary border-primary/20 rounded-full animate-spin"></div>
          <div className="uppercase tracking-widest text-xs animate-pulse">Running Diagnostics...</div>
        </div>
      </div>
    );
  }

  if (isError || !stats) {
    return (
      <div className="flex items-center justify-center h-full">
        <div className="flex flex-col items-center gap-4 text-destructive p-8 border border-destructive/30 bg-destructive/5 rounded-lg max-w-md text-center">
          <ShieldAlert className="w-12 h-12" />
          <h2 className="uppercase tracking-widest font-bold">Telemetry Failure</h2>
          <p className="text-sm opacity-80">Unable to establish connection with telemetry database. Core systems remain functional.</p>
        </div>
      </div>
    );
  }

  const statCards = [
    {
      title: "Active Protocols",
      value: stats.conversationCount,
      icon: Database,
      color: "text-blue-400",
      bg: "bg-blue-400/10",
      border: "border-blue-400/30"
    },
    {
      title: "Total Exchanges",
      value: stats.messageCount,
      icon: MessageSquare,
      color: "text-primary",
      bg: "bg-primary/10",
      border: "border-primary/30"
    },
    {
      title: "User Inputs",
      value: stats.userMessageCount,
      icon: Users,
      color: "text-emerald-400",
      bg: "bg-emerald-400/10",
      border: "border-emerald-400/30"
    },
    {
      title: "System Responses",
      value: stats.assistantMessageCount,
      icon: Cpu,
      color: "text-purple-400",
      bg: "bg-purple-400/10",
      border: "border-purple-400/30"
    }
  ];

  return (
    <div className="p-8 max-w-5xl mx-auto h-full flex flex-col">
      <div className="flex items-center justify-between border-b border-primary/20 pb-6 mb-8">
        <div>
          <h1 className="text-2xl font-light tracking-widest text-primary uppercase flex items-center gap-3">
            <Activity className="w-6 h-6" />
            System Telemetry
          </h1>
          <p className="text-xs text-muted-foreground uppercase tracking-widest mt-1">Aggregated Usage Statistics</p>
        </div>
        <div className="text-right text-xs text-primary/70 uppercase tracking-widest">
          <div className="flex items-center gap-2 justify-end mb-1">
            <div className="w-2 h-2 rounded-full bg-primary jarvis-glow animate-pulse"></div>
            Live Monitoring
          </div>
          {format(new Date(), "yyyy.MM.dd HH:mm:ss")}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-12">
        {statCards.map((card, i) => (
          <div 
            key={i} 
            className={cn(
              "p-6 rounded-lg border backdrop-blur-sm relative overflow-hidden group transition-all hover:-translate-y-1",
              card.border,
              card.bg
            )}
            style={{ animationDelay: `${i * 100}ms` }}
          >
            <div className="absolute -right-4 -top-4 opacity-5 group-hover:scale-150 transition-transform duration-700">
              <card.icon className="w-32 h-32" />
            </div>
            
            <div className="flex items-center gap-3 mb-4">
              <div className={cn("p-2 rounded bg-background/50", card.color)}>
                <card.icon className="w-4 h-4" />
              </div>
              <span className="text-xs uppercase tracking-wider text-muted-foreground">{card.title}</span>
            </div>
            
            <div className={cn("text-4xl font-light tracking-wider", card.color)}>
              {card.value.toLocaleString()}
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 flex-1 min-h-[300px]">
        {/* Timeline Info */}
        <div className="border border-primary/20 rounded-lg p-6 bg-background/50 relative overflow-hidden flex flex-col">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent"></div>
          
          <h3 className="text-sm uppercase tracking-widest text-primary mb-6 flex items-center gap-2">
            <Clock className="w-4 h-4" />
            Chronological Data
          </h3>
          
          <div className="space-y-6 flex-1 flex flex-col justify-center">
            <div className="flex items-center justify-between p-4 border border-white/5 rounded bg-black/20">
              <div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">System Initialization</div>
                <div className="text-sm font-sans text-foreground/90">
                  {stats.firstConversationAt 
                    ? format(new Date(stats.firstConversationAt), "MMMM do, yyyy 'at' HH:mm") 
                    : "No data available"}
                </div>
              </div>
            </div>
            
            <div className="flex items-center justify-between p-4 border border-white/5 rounded bg-black/20 relative">
              <div className="absolute left-0 top-0 bottom-0 w-1 bg-primary rounded-l jarvis-glow"></div>
              <div>
                <div className="text-[10px] text-muted-foreground uppercase tracking-widest mb-1">Last Interaction</div>
                <div className="text-sm font-sans text-primary">
                  {stats.lastMessageAt 
                    ? format(new Date(stats.lastMessageAt), "MMMM do, yyyy 'at' HH:mm") 
                    : "No data available"}
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Ratio Visualization */}
        <div className="border border-primary/20 rounded-lg p-6 bg-background/50 relative overflow-hidden flex flex-col">
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-primary/50 to-transparent"></div>
          
          <h3 className="text-sm uppercase tracking-widest text-primary mb-6 flex items-center gap-2">
            <Activity className="w-4 h-4" />
            Interaction Ratio
          </h3>
          
          <div className="flex-1 flex flex-col items-center justify-center">
            {stats.messageCount > 0 ? (
              <div className="w-full max-w-xs space-y-6">
                <div>
                  <div className="flex justify-between text-xs mb-2 uppercase tracking-wider">
                    <span className="text-emerald-400">User ({Math.round((stats.userMessageCount / stats.messageCount) * 100)}%)</span>
                    <span className="text-purple-400">J.A.R.V.I.S ({Math.round((stats.assistantMessageCount / stats.messageCount) * 100)}%)</span>
                  </div>
                  <div className="h-4 w-full flex rounded overflow-hidden opacity-80 hover:opacity-100 transition-opacity">
                    <div 
                      className="bg-emerald-500 transition-all duration-1000" 
                      style={{ width: `${(stats.userMessageCount / stats.messageCount) * 100}%` }}
                    ></div>
                    <div 
                      className="bg-purple-500 transition-all duration-1000" 
                      style={{ width: `${(stats.assistantMessageCount / stats.messageCount) * 100}%` }}
                    ></div>
                  </div>
                </div>
                
                <div className="text-center text-[10px] text-muted-foreground uppercase tracking-widest mt-8 px-8">
                  Data reflects total communication volume distributed between operator and system logic.
                </div>
              </div>
            ) : (
              <div className="text-sm text-muted-foreground uppercase tracking-widest italic">
                Insufficient data for ratio analysis.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
