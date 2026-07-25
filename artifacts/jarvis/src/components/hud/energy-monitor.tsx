import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Zap, TrendingUp, DollarSign } from "lucide-react";

interface EnergyData {
  totalW: number;
  todayKwh: number;
  monthlyKwh: number;
  estimatedCostBRL: number;
  byRoom: Record<string, number>;
  timestamp: string;
}

const ROOM_LABELS: Record<string, string> = {
  sala:       "Sala",
  escritorio: "Lab",
  quarto:     "Quarto",
  cozinha:    "Cozinha",
  garagem:    "Garagem",
  seguranca:  "Seg.",
};

const BASE = "/api";

export function EnergyMonitor() {
  const [data, setData] = useState<EnergyData | null>(null);
  const [history, setHistory] = useState<number[]>([]);

  useEffect(() => {
    const fetch_ = async () => {
      try {
        const r = await fetch(`${BASE}/home/energy`);
        const d = await r.json() as EnergyData;
        setData(d);
        setHistory((prev) => [...prev.slice(-29), d.totalW]);
      } catch { /* ignore */ }
    };
    fetch_();
    const id = setInterval(fetch_, 6000);
    return () => clearInterval(id);
  }, []);

  if (!data) {
    return (
      <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
        <div className="text-muted-foreground text-[9px] text-center py-4">Coletando dados de energia…</div>
      </div>
    );
  }

  const maxW = Math.max(...Object.values(data.byRoom), 1);
  const maxHistory = Math.max(...history, 1);

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <div className="hud-panel-header flex items-center justify-between mb-3 rounded-sm">
        <div className="flex items-center gap-2">
          <Zap className="w-3 h-3 text-amber-400" />
          <span className="tracking-[0.3em] font-bold text-[9px]">MONITORAMENTO DE ENERGIA</span>
        </div>
        <motion.div
          className="text-[7px] text-amber-400 font-bold"
          animate={{ opacity: [0.6, 1, 0.6] }}
          transition={{ duration: 2, repeat: Infinity }}
        >
          AO VIVO
        </motion.div>
      </div>

      {/* Total power + sparkline */}
      <div className="mb-3 p-2 rounded bg-amber-400/8 border border-amber-400/20">
        <div className="flex items-end justify-between mb-1.5">
          <div>
            <div className="text-muted-foreground text-[7px] tracking-widest">CONSUMO ATUAL</div>
            <div className="text-amber-400 text-xl font-bold leading-none">
              {data.totalW.toLocaleString()}
              <span className="text-[9px] ml-1 text-amber-400/70">W</span>
            </div>
            <div className="text-muted-foreground text-[7px] mt-0.5">
              {(data.totalW / 1000).toFixed(2)} kW — {data.todayKwh} kWh hoje
            </div>
          </div>
          {/* Sparkline */}
          <svg width={60} height={28} className="opacity-70">
            {history.length > 1 && history.map((v, i) => {
              if (i === 0) return null;
              const x1 = ((i - 1) / (history.length - 1)) * 58;
              const x2 = (i / (history.length - 1)) * 58;
              const y1 = 26 - (history[i - 1] / maxHistory) * 24;
              const y2 = 26 - (v / maxHistory) * 24;
              return <line key={i} x1={x1} y1={y1} x2={x2} y2={y2} stroke="hsl(38 92% 54%)" strokeWidth={1.5} strokeLinecap="round" />;
            })}
          </svg>
        </div>
      </div>

      {/* Per-room bars */}
      <div className="space-y-1.5 mb-3">
        {Object.entries(data.byRoom)
          .sort(([, a], [, b]) => b - a)
          .map(([room, w]) => (
            <div key={room}>
              <div className="flex justify-between mb-0.5">
                <span className="text-muted-foreground text-[8px] tracking-widest">{ROOM_LABELS[room] ?? room.toUpperCase()}</span>
                <span className="text-amber-400 text-[8px] font-bold">{w}W</span>
              </div>
              <div className="energy-bar-track">
                <motion.div
                  className="energy-bar-fill gold"
                  animate={{ width: `${(w / maxW) * 100}%` }}
                  transition={{ duration: 1, ease: "easeOut" }}
                />
              </div>
            </div>
          ))}
        {Object.keys(data.byRoom).length === 0 && (
          <div className="text-muted-foreground text-[8px] text-center py-2">Nenhum dispositivo ativo</div>
        )}
      </div>

      {/* Cost estimate */}
      <div className="grid grid-cols-2 gap-2 pt-2 border-t border-primary/15">
        <div>
          <div className="text-muted-foreground text-[7px] tracking-widest">MENSAL EST.</div>
          <div className="text-primary text-[9px] font-bold">{data.monthlyKwh} kWh</div>
        </div>
        <div>
          <div className="text-muted-foreground text-[7px] tracking-widest">CUSTO EST.</div>
          <div className="text-green-400 text-[9px] font-bold">R$ {data.estimatedCostBRL}</div>
        </div>
      </div>
    </div>
  );
}
