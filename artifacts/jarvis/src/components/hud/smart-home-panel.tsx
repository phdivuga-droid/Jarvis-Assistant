import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Home, Zap, Power, Thermometer, Lock, Unlock, Camera, Wind } from "lucide-react";

interface Device {
  id: string;
  name: string;
  room: string;
  type: string;
  state: boolean | number;
  target?: number;
  unit?: string;
  powerW: number;
  icon: string;
  readonly?: boolean;
}

interface RoomStatus {
  id: string;
  label: string;
  emoji: string;
}

const ROOMS: RoomStatus[] = [
  { id: "sala",       label: "SALA",     emoji: "🛋️" },
  { id: "escritorio", label: "LAB",      emoji: "🔬" },
  { id: "quarto",     label: "QUARTO",   emoji: "🛏️" },
  { id: "cozinha",    label: "COZINHA",  emoji: "🍳" },
  { id: "garagem",    label: "GARAGEM",  emoji: "🚗" },
  { id: "seguranca",  label: "SEGURANÇA", emoji: "🔐" },
];

const BASE = "/api";

export function SmartHomePanel() {
  const [activeRoom, setActiveRoom] = useState("escritorio");
  const [devices, setDevices] = useState<Device[]>([]);
  const [totalW, setTotalW] = useState(0);
  const [loading, setLoading] = useState(false);

  const fetchDevices = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/home/devices/${activeRoom}`);
      const d = await r.json() as { devices: Device[] };
      setDevices(d.devices ?? []);
    } catch { /* ignore */ }
  }, [activeRoom]);

  const fetchEnergy = useCallback(async () => {
    try {
      const r = await fetch(`${BASE}/home/energy`);
      const d = await r.json() as { totalW: number };
      setTotalW(d.totalW ?? 0);
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { fetchDevices(); }, [fetchDevices]);
  useEffect(() => { fetchEnergy(); const id = setInterval(fetchEnergy, 8000); return () => clearInterval(id); }, [fetchEnergy]);

  const toggleDevice = async (device: Device) => {
    if (device.readonly) return;
    setLoading(true);
    try {
      await fetch(`${BASE}/home/devices/${device.id}/toggle`, { method: "POST" });
      await fetchDevices();
    } finally { setLoading(false); }
  };

  const roomAll = async (on: boolean) => {
    setLoading(true);
    try {
      await fetch(`${BASE}/home/rooms/${activeRoom}/toggle`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ on }),
      });
      await fetchDevices();
    } finally { setLoading(false); }
  };

  const isActive = (d: Device) => d.state === true || (typeof d.state === "number" && d.state > 0);

  const roomPower = devices.filter(isActive).reduce((s, d) => s + d.powerW, 0);

  return (
    <div className="hud-panel rounded border border-primary/25 bg-black/70 backdrop-blur p-3 text-[11px] font-mono">
      {/* Header */}
      <div className="hud-panel-header flex items-center justify-between mb-3 rounded-sm">
        <div className="flex items-center gap-2">
          <Home className="w-3 h-3 text-primary" />
          <span className="tracking-[0.3em] font-bold text-[9px]">STARK HABITAT</span>
        </div>
        <div className="flex items-center gap-1">
          <Zap className="w-2.5 h-2.5 text-amber-400" />
          <span className="text-amber-400 text-[8px] font-bold">{totalW.toLocaleString()}W</span>
        </div>
      </div>

      {/* Room tabs */}
      <div className="flex gap-1 mb-3 flex-wrap">
        {ROOMS.map((room) => (
          <button
            key={room.id}
            onClick={() => setActiveRoom(room.id)}
            className={`px-2 py-1 rounded text-[7px] tracking-widest border transition-all ${
              activeRoom === room.id
                ? "bg-primary/20 border-primary/60 text-primary"
                : "bg-primary/5 border-primary/15 text-muted-foreground hover:border-primary/30"
            }`}
          >
            {room.emoji} {room.label}
          </button>
        ))}
      </div>

      {/* Device grid */}
      <AnimatePresence mode="wait">
        <motion.div
          key={activeRoom}
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          className="grid grid-cols-2 gap-1.5 mb-3"
        >
          {devices.map((d) => {
            const active = isActive(d);
            return (
              <button
                key={d.id}
                onClick={() => toggleDevice(d)}
                disabled={!!d.readonly}
                className={`text-left p-2 rounded border transition-all ${
                  active
                    ? "bg-primary/12 border-primary/40 text-primary"
                    : "bg-white/3 border-white/8 text-muted-foreground hover:border-primary/20"
                } ${d.readonly ? "cursor-default" : "cursor-pointer"}`}
              >
                <div className="flex items-center justify-between mb-0.5">
                  <span className="text-base leading-none">{d.icon}</span>
                  {!d.readonly && (
                    <div className={`w-1.5 h-1.5 rounded-full ${active ? "status-dot-online" : "status-dot-offline"}`} />
                  )}
                  {d.readonly && <Camera className="w-2 h-2 text-primary" />}
                </div>
                <div className="text-[7px] truncate leading-tight">{d.name}</div>
                <div className={`text-[7px] font-bold ${active ? "" : "text-zinc-600"}`}>
                  {d.type === "thermostat" && active ? `${d.target ?? "--"}${d.unit}` : active ? "ON" : "OFF"}
                </div>
                {active && d.powerW > 0 && (
                  <div className="text-[6px] text-amber-400/70 mt-0.5">{d.powerW}W</div>
                )}
              </button>
            );
          })}
          {devices.length === 0 && (
            <div className="col-span-2 text-muted-foreground text-[9px] text-center py-4">Carregando dispositivos…</div>
          )}
        </motion.div>
      </AnimatePresence>

      {/* Room controls */}
      <div className="flex gap-1.5 mb-2">
        <button
          onClick={() => roomAll(true)}
          disabled={loading}
          className="flex-1 py-1.5 rounded border border-primary/30 bg-primary/10 hover:bg-primary/20 text-primary text-[8px] tracking-widest transition-all disabled:opacity-40"
        >
          TUDO ON
        </button>
        <button
          onClick={() => roomAll(false)}
          disabled={loading}
          className="flex-1 py-1.5 rounded border border-zinc-600/30 bg-zinc-600/10 hover:bg-zinc-600/20 text-zinc-400 text-[8px] tracking-widest transition-all disabled:opacity-40"
        >
          TUDO OFF
        </button>
      </div>

      {/* Room power summary */}
      <div className="flex items-center justify-between pt-2 border-t border-primary/15">
        <span className="text-muted-foreground text-[8px] tracking-widest">CONSUMO DO CÔMODO</span>
        <span className="text-amber-400 text-[8px] font-bold">{roomPower}W</span>
      </div>
    </div>
  );
}
