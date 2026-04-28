import { motion } from "framer-motion";
import { Cpu, Eye, HardDrive, Music, Network, Thermometer } from "lucide-react";

interface MetricBarProps {
  label: string;
  value: number;
  max?: number;
  unit?: string;
  color?: string;
}

export function MetricBar({
  label,
  value,
  max = 100,
  unit = "%",
  color = "hsl(190 90% 50%)",
}: MetricBarProps) {
  const pct = Math.min(100, (value / max) * 100);
  return (
    <div>
      <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-widest mb-1">
        <span className="text-muted-foreground">{label}</span>
        <span style={{ color }}>{Math.round(value)}{unit}</span>
      </div>
      <div className="h-1.5 bg-white/5 rounded-full overflow-hidden border border-white/5">
        <motion.div
          className="h-full rounded-full"
          style={{ background: `linear-gradient(90deg, ${color}80, ${color})` }}
          animate={{ width: `${pct}%` }}
          transition={{ duration: 0.6, ease: "easeOut" }}
        />
      </div>
    </div>
  );
}

interface SystemMetrics {
  cpuLoad: number;
  memoryLoad: number;
  networkLoad: number;
  coreTemp: number;
}

export function SystemModule({ metrics }: { metrics: SystemMetrics }) {
  return (
    <ModuleCard icon={<Cpu className="w-4 h-4" />} title="System">
      <div className="space-y-3">
        <MetricBar label="CPU" value={metrics.cpuLoad} />
        <MetricBar label="Memory" value={metrics.memoryLoad} />
        <MetricBar label="Network" value={metrics.networkLoad} />
        <div className="flex items-center justify-between pt-2 border-t border-white/5">
          <div className="flex items-center gap-1.5 text-[10px] uppercase tracking-widest text-muted-foreground">
            <Thermometer className="w-3 h-3" />
            Core Temp
          </div>
          <div className="text-xs text-primary font-mono">{Math.round(metrics.coreTemp)}°C</div>
        </div>
      </div>
    </ModuleCard>
  );
}

export function VisionModule({ active }: { active: boolean }) {
  return (
    <ModuleCard icon={<Eye className="w-4 h-4" />} title="Vision">
      <div className="space-y-2 font-mono text-[11px] text-muted-foreground">
        <div className="flex items-center justify-between">
          <span>Camera Feed</span>
          <span className={active ? "text-primary" : "text-muted-foreground/60"}>
            {active ? "ARMED" : "STANDBY"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Faces Detected</span>
          <span className="text-foreground">{active ? "1" : "0"}</span>
        </div>
        <div className="flex items-center justify-between">
          <span>Active Window</span>
          <span className="text-foreground truncate max-w-[140px]">
            {active ? "Chrome" : "—"}
          </span>
        </div>
        <div className="flex items-center justify-between">
          <span>Motion</span>
          <span className="text-foreground">{active ? "Detected" : "Quiet"}</span>
        </div>
        <div className="text-[10px] text-muted-foreground/60 italic pt-1 border-t border-white/5 mt-2">
          OpenCV module ready. Awaiting agent feed.
        </div>
      </div>
    </ModuleCard>
  );
}

export function MediaModule({
  onAction,
}: {
  onAction: (intent: string, label: string) => void;
}) {
  return (
    <ModuleCard icon={<Music className="w-4 h-4" />} title="Media">
      <div className="space-y-3">
        <div className="text-[11px] font-mono text-muted-foreground">
          Channel: <span className="text-foreground">Spotify</span>
        </div>
        <div className="grid grid-cols-3 gap-2">
          <MediaButton onClick={() => onAction("media_play_pause", "Play / Pause")}>
            ⏯
          </MediaButton>
          <MediaButton onClick={() => onAction("media_next", "Next")}>
            ⏭
          </MediaButton>
          <MediaButton onClick={() => onAction("media_play_pause", "Stop")}>
            ⏸
          </MediaButton>
        </div>
        <div className="text-[10px] text-muted-foreground/60 italic pt-1 border-t border-white/5">
          Routes through local agent media keys.
        </div>
      </div>
    </ModuleCard>
  );
}

export function NetworkModule({ networkLoad }: { networkLoad: number }) {
  return (
    <ModuleCard icon={<Network className="w-4 h-4" />} title="Channel">
      <div className="space-y-2">
        <MetricBar label="Throughput" value={networkLoad} unit="%" />
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-muted-foreground">Encryption</span>
          <span className="text-primary">AES-256</span>
        </div>
        <div className="flex items-center justify-between text-[11px] font-mono">
          <span className="text-muted-foreground">Latency</span>
          <span className="text-foreground">{Math.round(20 + networkLoad / 4)}ms</span>
        </div>
      </div>
    </ModuleCard>
  );
}

export function MemoryModule({
  factCount,
  uptimeSeconds,
}: {
  factCount: number;
  uptimeSeconds: number;
}) {
  const h = Math.floor(uptimeSeconds / 3600);
  const m = Math.floor((uptimeSeconds % 3600) / 60);
  const s = uptimeSeconds % 60;
  return (
    <ModuleCard icon={<HardDrive className="w-4 h-4" />} title="Memory">
      <div className="space-y-2 font-mono text-[11px]">
        <div className="flex justify-between">
          <span className="text-muted-foreground">Stored Facts</span>
          <span className="text-primary">{factCount}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Uptime</span>
          <span className="text-foreground">
            {String(h).padStart(2, "0")}:{String(m).padStart(2, "0")}:{String(s).padStart(2, "0")}
          </span>
        </div>
        <div className="flex justify-between">
          <span className="text-muted-foreground">Storage</span>
          <span className="text-foreground">PostgreSQL</span>
        </div>
      </div>
    </ModuleCard>
  );
}

function MediaButton({
  onClick,
  children,
}: {
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      onClick={onClick}
      className="bg-white/5 hover:bg-primary/15 border border-white/10 hover:border-primary/40 rounded text-base text-foreground hover:text-primary transition-all py-2 jarvis-border-glow-hover"
    >
      {children}
    </button>
  );
}

function ModuleCard({
  icon,
  title,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-lg p-4 hover:border-primary/30 transition-colors">
      <div className="flex items-center gap-2 mb-3 pb-2 border-b border-white/5">
        <div className="text-primary">{icon}</div>
        <div className="text-[10px] uppercase tracking-[0.3em] text-primary font-mono">
          {title}
        </div>
      </div>
      {children}
    </div>
  );
}
