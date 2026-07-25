import { useState, useEffect } from "react";
import { motion } from "framer-motion";
import { Thermometer, Droplets, Wind, Sun } from "lucide-react";

interface EnvReading {
  room: string;
  roomName: string;
  tempC: number;
  humidity: number;
  co2?: number;
  luxLevel?: number;
}

interface EnvData {
  readings: EnvReading[];
  average: { tempC: number | null; humidity: number | null };
  timestamp: string;
}

const CO2_STATUS = (ppm: number): { label: string; color: string } => {
  if (ppm < 450)  return { label: "EXCELENTE", color: "text-green-400" };
  if (ppm < 700)  return { label: "BOM",       color: "text-primary" };
  if (ppm < 1000) return { label: "MODERADO",  color: "text-amber-400" };
  if (ppm < 1500) return { label: "ALTO",      color: "text-orange-500" };
  return                 { label: "CRÍTICO",   color: "text-red-400" };
};

const TEMP_COLOR = (t: number) => {
  if (t < 18) return "text-blue-400";
  if (t < 25) return "text-green-400";
  if (t < 28) return "text-amber-400";
  return "text-red-400";
};

const BASE = "/api";

export function EnvironmentPanel() {
  const [data, setData] = useState<EnvData | null>(null);
  const [expanded, setExpanded] = useState(false);

  useEffect(() => {
    const fetch_ = async () => {
      try {
        const r = await fetch(`${BASE}/home/environment`);
        const d = await r.json() as EnvData;
        setData(d);
      } catch { /* ignore */ }
    };
    fetch_();
    const id = setInterval(fetch_, 12000);
    return () => clearInterval(id);
  }, []);

  if (!data) return null;

  const worstCo2 = Math.max(...data.readings.filter((r) => r.co2 !== undefined).map((r) => r.co2 as number));
  const co2Status = CO2_STATUS(worstCo2);
  const avgTemp = data.average.tempC ?? 0;

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <button
        className="hud-panel-header flex items-center justify-between w-full mb-3 rounded-sm"
        onClick={() => setExpanded((e) => !e)}
      >
        <div className="flex items-center gap-2">
          <Thermometer className="w-3 h-3 text-primary" />
          <span className="tracking-[0.3em] font-bold text-[9px]">SENSORES AMBIENTAIS</span>
        </div>
        <span className="text-muted-foreground text-[8px]">{expanded ? "▲" : "▼"}</span>
      </button>

      {/* Summary row */}
      <div className="grid grid-cols-3 gap-2 mb-3">
        <div className="text-center p-1.5 rounded bg-primary/5 border border-primary/15">
          <Thermometer className="w-2.5 h-2.5 text-primary mx-auto mb-0.5" />
          <div className={`text-sm font-bold leading-none ${TEMP_COLOR(avgTemp)}`}>{avgTemp}°</div>
          <div className="text-[6px] text-muted-foreground tracking-widest mt-0.5">TEMP MÉDIA</div>
        </div>
        <div className="text-center p-1.5 rounded bg-primary/5 border border-primary/15">
          <Droplets className="w-2.5 h-2.5 text-cyan-400 mx-auto mb-0.5" />
          <div className="text-sm font-bold leading-none text-cyan-400">{data.average.humidity}%</div>
          <div className="text-[6px] text-muted-foreground tracking-widest mt-0.5">UMIDADE</div>
        </div>
        <div className="text-center p-1.5 rounded bg-primary/5 border border-primary/15">
          <Wind className={`w-2.5 h-2.5 mx-auto mb-0.5 ${co2Status.color}`} />
          <div className={`text-[9px] font-bold leading-none ${co2Status.color}`}>{co2Status.label}</div>
          <div className="text-[6px] text-muted-foreground tracking-widest mt-0.5">QUALIDADE AR</div>
        </div>
      </div>

      {/* Per-room breakdown (expandable) */}
      {expanded && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: "auto" }}
          exit={{ opacity: 0, height: 0 }}
          className="space-y-1.5"
        >
          {data.readings.map((r) => (
            <div key={r.room} className="flex items-center justify-between py-1 border-t border-primary/10">
              <span className="text-muted-foreground text-[8px] tracking-widest truncate max-w-[80px]">{r.roomName.toUpperCase()}</span>
              <div className="flex items-center gap-3">
                <span className={`text-[8px] font-bold ${TEMP_COLOR(r.tempC)}`}>{r.tempC}°C</span>
                <span className="text-cyan-400 text-[8px]">{r.humidity}%</span>
                {r.co2 !== undefined && (
                  <span className={`text-[8px] ${CO2_STATUS(r.co2).color}`}>{r.co2}ppm</span>
                )}
              </div>
            </div>
          ))}

          {/* CO2 detail bar */}
          {worstCo2 > 0 && (
            <div className="mt-2 pt-2 border-t border-primary/10">
              <div className="flex justify-between mb-1">
                <span className="text-muted-foreground text-[7px] tracking-widest">CO₂ MÁXIMO DETECTADO</span>
                <span className={`text-[7px] font-bold ${co2Status.color}`}>{worstCo2} ppm</span>
              </div>
              <div className="energy-bar-track">
                <motion.div
                  className={`h-full rounded-full ${
                    worstCo2 < 700 ? "energy-bar-fill green" : worstCo2 < 1200 ? "energy-bar-fill gold" : "energy-bar-fill threat"
                  }`}
                  animate={{ width: `${Math.min(100, (worstCo2 / 2000) * 100)}%` }}
                  transition={{ duration: 1 }}
                />
              </div>
              <div className="flex justify-between text-[6px] text-muted-foreground mt-0.5">
                <span>350 ppm</span><span>700</span><span>1200</span><span>2000 ppm</span>
              </div>
            </div>
          )}
        </motion.div>
      )}
    </div>
  );
}
