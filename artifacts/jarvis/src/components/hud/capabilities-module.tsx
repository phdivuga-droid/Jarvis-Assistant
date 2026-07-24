import { useState, useEffect } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Puzzle, ChevronDown, ChevronUp, Wifi, WifiOff, Settings } from "lucide-react";

interface Plugin {
  id: string;
  name: string;
  category: string;
  liveStatus: "active" | "requires_config" | "stub";
  description: string;
  examples: string[];
}

interface PluginSummary {
  total: number;
  active: number;
  requiresConfig: number;
  stubs: number;
}

const CATEGORY_LABELS: Record<string, string> = {
  communication: "Comunicação",
  web: "Web",
  productivity: "Produtividade",
  media: "Mídia",
  iot: "IoT",
  health: "Saúde",
  finance: "Finanças",
  ai: "IA",
  social: "Social",
  system: "Sistema",
};

const STATUS_COLOR: Record<string, string> = {
  active: "#00f3ff",
  requires_config: "#f59e0b",
  stub: "#6b7280",
};

const STATUS_LABEL: Record<string, string> = {
  active: "ATIVO",
  requires_config: "CONFIG",
  stub: "STUB",
};

export function CapabilitiesModule({
  onCommand,
}: {
  onCommand?: (text: string) => void;
}) {
  const [plugins, setPlugins] = useState<Plugin[]>([]);
  const [summary, setSummary] = useState<PluginSummary | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [tooltip, setTooltip] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/plugins")
      .then((r) => r.json())
      .then((d) => {
        if (d.ok) {
          setPlugins(d.plugins);
          setSummary(d.summary);
        }
      })
      .catch(() => {});
  }, []);

  const categories = ["all", ...Array.from(new Set(plugins.map((p) => p.category)))];
  const filtered =
    selectedCategory === "all" ? plugins : plugins.filter((p) => p.category === selectedCategory);

  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-lg hover:border-primary/30 transition-colors">
      {/* Header */}
      <button
        onClick={() => setExpanded((v) => !v)}
        className="w-full flex items-center justify-between p-4 pb-3"
      >
        <div className="flex items-center gap-2">
          <Puzzle className="w-4 h-4 text-primary" />
          <span className="text-[10px] uppercase tracking-[0.3em] text-primary font-mono">
            Capacidades
          </span>
        </div>
        <div className="flex items-center gap-3">
          {summary && (
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-mono" style={{ color: STATUS_COLOR.active }}>
                {summary.active} ATIVAS
              </span>
              <span className="text-[10px] font-mono text-amber-400">
                {summary.requiresConfig} CONFIG
              </span>
            </div>
          )}
          <div className="text-muted-foreground">
            {expanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </div>
        </div>
      </button>

      {/* Compact status bar (always visible) */}
      {!expanded && summary && (
        <div className="px-4 pb-3">
          <div className="flex gap-1">
            {plugins.map((p) => (
              <div
                key={p.id}
                title={p.name}
                className="h-1.5 flex-1 rounded-full"
                style={{ backgroundColor: STATUS_COLOR[p.liveStatus] + "60", }}
              />
            ))}
          </div>
          <div className="text-[9px] text-muted-foreground font-mono mt-1.5">
            {summary.total} MÓDULOS — {summary.active} OPERACIONAIS
          </div>
        </div>
      )}

      {/* Expanded view */}
      <AnimatePresence>
        {expanded && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Category filter */}
              <div className="flex flex-wrap gap-1">
                {categories.map((cat) => (
                  <button
                    key={cat}
                    onClick={() => setSelectedCategory(cat)}
                    className={`text-[9px] font-mono uppercase tracking-widest px-2 py-0.5 rounded border transition-all ${
                      selectedCategory === cat
                        ? "border-primary/60 text-primary bg-primary/10"
                        : "border-white/10 text-muted-foreground hover:border-white/20"
                    }`}
                  >
                    {cat === "all" ? "Todos" : CATEGORY_LABELS[cat] ?? cat}
                  </button>
                ))}
              </div>

              {/* Plugin grid */}
              <div className="grid grid-cols-2 gap-1.5 max-h-64 overflow-y-auto pr-1">
                {filtered.map((plugin) => (
                  <motion.div
                    key={plugin.id}
                    layout
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="relative bg-white/[0.03] border border-white/10 rounded p-2 hover:border-white/20 transition-colors cursor-pointer group"
                    onMouseEnter={() => setTooltip(plugin.id)}
                    onMouseLeave={() => setTooltip(null)}
                    onClick={() => {
                      if (plugin.liveStatus === "active" && onCommand && plugin.examples[0]) {
                        onCommand(plugin.examples[0]);
                      }
                    }}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[10px] text-foreground font-mono leading-tight">
                        {plugin.name}
                      </span>
                      <div
                        className="w-1.5 h-1.5 rounded-full flex-shrink-0 mt-0.5"
                        style={{ backgroundColor: STATUS_COLOR[plugin.liveStatus] }}
                      />
                    </div>
                    <div
                      className="text-[8px] font-mono mt-0.5"
                      style={{ color: STATUS_COLOR[plugin.liveStatus] + "80" }}
                    >
                      {STATUS_LABEL[plugin.liveStatus]}
                    </div>

                    {/* Tooltip */}
                    {tooltip === plugin.id && (
                      <div className="absolute bottom-full left-0 mb-1 z-50 bg-black/95 border border-primary/30 rounded p-2 w-48 pointer-events-none">
                        <div className="text-[9px] text-foreground font-mono mb-1">{plugin.description}</div>
                        {plugin.liveStatus === "active" && (
                          <div className="text-[8px] text-primary/70 font-mono">
                            Ex: "{plugin.examples[0]}"
                          </div>
                        )}
                        {plugin.liveStatus !== "active" && (
                          <div className="flex items-center gap-1 text-amber-400/80">
                            <Settings className="w-2.5 h-2.5" />
                            <span className="text-[8px] font-mono">Requer configuração</span>
                          </div>
                        )}
                      </div>
                    )}
                  </motion.div>
                ))}
              </div>

              {/* Legend */}
              <div className="flex items-center gap-4 pt-2 border-t border-white/5">
                {(["active", "requires_config", "stub"] as const).map((s) => (
                  <div key={s} className="flex items-center gap-1.5">
                    <div
                      className="w-1.5 h-1.5 rounded-full"
                      style={{ backgroundColor: STATUS_COLOR[s] }}
                    />
                    <span className="text-[9px] font-mono text-muted-foreground">
                      {STATUS_LABEL[s]}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
