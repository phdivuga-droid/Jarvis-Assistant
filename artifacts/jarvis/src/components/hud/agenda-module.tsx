import { useState, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  ChevronDown,
  ChevronUp,
  Sparkles,
  Plus,
  Trash2,
  Loader2,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

interface AgendaEvent {
  id: number;
  title: string;
  date: string;
  startTime: string;
  endTime: string;
  type: string;
  description: string;
  color: string;
  isAiSuggestion: number;
  createdAt: string;
}

function getWeekDays(anchor: Date): Date[] {
  const day = anchor.getDay();
  const monday = new Date(anchor);
  monday.setDate(anchor.getDate() - ((day + 6) % 7));
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date(monday);
    d.setDate(monday.getDate() + i);
    return d;
  });
}

function toDateStr(d: Date) {
  return d.toISOString().slice(0, 10);
}

const DAY_LABELS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sab", "Dom"];
const TYPE_LABELS: Record<string, string> = {
  focus: "Foco",
  meeting: "Reuniao",
  marketing: "Marketing",
  strategy: "Estrategia",
  review: "Revisao",
  break: "Pausa",
};

export function AgendaModule() {
  const [open, setOpen] = useState(false);
  const [weekAnchor, setWeekAnchor] = useState(new Date());
  const [events, setEvents] = useState<AgendaEvent[]>([]);
  const [loading, setLoading] = useState(false);
  const [suggesting, setSuggesting] = useState(false);
  const [status, setStatus] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    date: toDateStr(new Date()),
    startTime: "09:00",
    endTime: "10:00",
    type: "meeting",
    description: "",
  });

  const weekDays = getWeekDays(weekAnchor);
  const weekStart = toDateStr(weekDays[0]!);
  const weekEnd = toDateStr(weekDays[6]!);

  const fetchEvents = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/jarvis/agenda");
      const data = await res.json();
      setEvents(data.events ?? []);
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) fetchEvents();
  }, [open, fetchEvents]);

  const weekEvents = events.filter(
    (e) => e.date >= weekStart && e.date <= weekEnd
  );

  async function suggest() {
    setSuggesting(true);
    setStatus("");
    try {
      const res = await fetch("/api/jarvis/agenda/suggest", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ weekStart }),
      });
      const data = await res.json();
      if (data.ok) {
        setStatus(`Jarvis adicionou ${data.inserted} blocos estrategicos.`);
        await fetchEvents();
      } else {
        setStatus("Falha ao gerar sugestoes.");
      }
    } catch {
      setStatus("Erro de conexao.");
    } finally {
      setSuggesting(false);
    }
  }

  async function createEvent() {
    if (!form.title.trim()) return;
    try {
      const res = await fetch("/api/jarvis/agenda", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      if (res.ok) {
        setShowForm(false);
        setForm({ title: "", date: toDateStr(new Date()), startTime: "09:00", endTime: "10:00", type: "meeting", description: "" });
        await fetchEvents();
      }
    } catch {
      // silent
    }
  }

  async function deleteEvent(id: number) {
    try {
      await fetch(`/api/jarvis/agenda/${id}`, { method: "DELETE" });
      setEvents((prev) => prev.filter((e) => e.id !== id));
    } catch {
      // silent
    }
  }

  function shiftWeek(delta: number) {
    const d = new Date(weekAnchor);
    d.setDate(d.getDate() + delta * 7);
    setWeekAnchor(d);
  }

  return (
    <div className="bg-white/[0.02] border border-white/10 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center justify-between px-4 py-3 hover:bg-white/[0.03] transition-colors"
      >
        <div className="flex items-center gap-2">
          <CalendarDays className="w-4 h-4 text-amber-400" />
          <span className="text-[10px] uppercase tracking-[0.3em] text-amber-400 font-mono">
            Agenda Semanal
          </span>
          {weekEvents.length > 0 && (
            <span className="text-[8px] bg-amber-500/20 text-amber-300 border border-amber-500/30 rounded px-1.5 py-0.5">
              {weekEvents.length} evento{weekEvents.length !== 1 ? "s" : ""}
            </span>
          )}
        </div>
        {open ? (
          <ChevronUp className="w-3 h-3 text-muted-foreground" />
        ) : (
          <ChevronDown className="w-3 h-3 text-muted-foreground" />
        )}
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="px-4 pb-4 space-y-3">
              {/* Week nav */}
              <div className="flex items-center justify-between">
                <button
                  onClick={() => shiftWeek(-1)}
                  className="p-1 rounded hover:bg-white/5 text-muted-foreground hover:text-foreground"
                >
                  <ChevronLeft className="w-4 h-4" />
                </button>
                <span className="text-[10px] font-mono text-foreground/70">
                  {weekDays[0]!.toLocaleDateString("pt-BR", { day: "2-digit", month: "short" })}
                  {" — "}
                  {weekDays[6]!.toLocaleDateString("pt-BR", { day: "2-digit", month: "short", year: "numeric" })}
                </span>
                <button
                  onClick={() => shiftWeek(1)}
                  className="p-1 rounded hover:bg-white/5 text-muted-foreground hover:text-foreground"
                >
                  <ChevronRight className="w-4 h-4" />
                </button>
              </div>

              {/* Timeline grid */}
              {loading ? (
                <div className="flex items-center gap-2 text-[11px] text-muted-foreground font-mono py-2">
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                  Carregando...
                </div>
              ) : (
                <div className="space-y-1">
                  {weekDays.map((day, i) => {
                    const dateStr = toDateStr(day);
                    const dayEvents = weekEvents
                      .filter((e) => e.date === dateStr)
                      .sort((a, b) => a.startTime.localeCompare(b.startTime));
                    const isToday = dateStr === toDateStr(new Date());
                    return (
                      <div key={dateStr} className={`rounded border ${isToday ? "border-amber-500/30 bg-amber-500/5" : "border-white/5 bg-black/10"} p-2`}>
                        <div className="flex items-center gap-2 mb-1.5">
                          <span className={`text-[9px] font-mono uppercase tracking-wider w-8 ${isToday ? "text-amber-400" : "text-muted-foreground/60"}`}>
                            {DAY_LABELS[i]}
                          </span>
                          <span className={`text-[9px] font-mono ${isToday ? "text-amber-300" : "text-muted-foreground/40"}`}>
                            {day.getDate().toString().padStart(2, "0")}
                          </span>
                          {isToday && (
                            <span className="text-[7px] bg-amber-500/30 text-amber-300 rounded px-1">HOJE</span>
                          )}
                        </div>
                        {dayEvents.length === 0 ? (
                          <div className="text-[9px] text-muted-foreground/30 font-mono pl-10 italic">
                            Sem eventos
                          </div>
                        ) : (
                          <div className="space-y-1 pl-2">
                            {dayEvents.map((ev) => (
                              <div
                                key={ev.id}
                                className="flex items-start gap-2 group"
                              >
                                <div
                                  className="w-1.5 h-1.5 rounded-full mt-1.5 flex-shrink-0"
                                  style={{ backgroundColor: ev.color }}
                                />
                                <div className="flex-1 min-w-0">
                                  <div className="flex items-center gap-2">
                                    <span className="text-[10px] font-mono text-muted-foreground/50">
                                      {ev.startTime}–{ev.endTime}
                                    </span>
                                    <span className="text-[10px] font-mono text-foreground/80 truncate">
                                      {ev.title}
                                    </span>
                                    {ev.isAiSuggestion === 1 && (
                                      <Sparkles className="w-2.5 h-2.5 text-amber-400/60 flex-shrink-0" />
                                    )}
                                  </div>
                                  {ev.description && (
                                    <p className="text-[9px] text-muted-foreground/40 font-mono truncate pl-0">
                                      {ev.description}
                                    </p>
                                  )}
                                </div>
                                <button
                                  onClick={() => deleteEvent(ev.id)}
                                  className="opacity-0 group-hover:opacity-100 p-0.5 rounded hover:bg-red-500/20 text-red-400/60 hover:text-red-400 transition-all"
                                >
                                  <Trash2 className="w-3 h-3" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Form */}
              <AnimatePresence>
                {showForm && (
                  <motion.div
                    initial={{ opacity: 0, y: -4 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="border border-white/10 rounded p-3 space-y-2 bg-black/20"
                  >
                    <input
                      type="text"
                      value={form.title}
                      onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
                      placeholder="Titulo do evento"
                      className="w-full bg-black/30 border border-white/10 rounded text-[11px] px-2 py-1.5 font-mono focus:outline-none focus:border-amber-500/40"
                    />
                    <div className="grid grid-cols-3 gap-2">
                      <input
                        type="date"
                        value={form.date}
                        onChange={(e) => setForm((f) => ({ ...f, date: e.target.value }))}
                        className="bg-black/30 border border-white/10 rounded text-[10px] px-2 py-1.5 font-mono focus:outline-none focus:border-amber-500/40"
                      />
                      <input
                        type="time"
                        value={form.startTime}
                        onChange={(e) => setForm((f) => ({ ...f, startTime: e.target.value }))}
                        className="bg-black/30 border border-white/10 rounded text-[10px] px-2 py-1.5 font-mono focus:outline-none focus:border-amber-500/40"
                      />
                      <input
                        type="time"
                        value={form.endTime}
                        onChange={(e) => setForm((f) => ({ ...f, endTime: e.target.value }))}
                        className="bg-black/30 border border-white/10 rounded text-[10px] px-2 py-1.5 font-mono focus:outline-none focus:border-amber-500/40"
                      />
                    </div>
                    <select
                      value={form.type}
                      onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
                      className="w-full bg-black/30 border border-white/10 rounded text-[10px] px-2 py-1.5 font-mono focus:outline-none focus:border-amber-500/40"
                    >
                      {Object.entries(TYPE_LABELS).map(([k, v]) => (
                        <option key={k} value={k}>{v}</option>
                      ))}
                    </select>
                    <input
                      type="text"
                      value={form.description}
                      onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
                      placeholder="Descricao (opcional)"
                      className="w-full bg-black/30 border border-white/10 rounded text-[10px] px-2 py-1.5 font-mono focus:outline-none focus:border-amber-500/40"
                    />
                    <div className="flex gap-2">
                      <button
                        onClick={createEvent}
                        className="flex-1 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 rounded text-amber-300 text-[10px] font-mono uppercase tracking-wider transition-colors"
                      >
                        Adicionar
                      </button>
                      <button
                        onClick={() => setShowForm(false)}
                        className="px-3 py-1.5 border border-white/10 rounded text-muted-foreground text-[10px] font-mono transition-colors hover:border-white/20"
                      >
                        Cancelar
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Actions */}
              <div className="flex gap-2 flex-wrap pt-1">
                <button
                  onClick={suggest}
                  disabled={suggesting}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-amber-600/20 hover:bg-amber-600/30 border border-amber-500/40 rounded text-amber-300 text-[10px] uppercase tracking-wider font-mono transition-colors disabled:opacity-50"
                >
                  {suggesting ? (
                    <Loader2 className="w-3 h-3 animate-spin" />
                  ) : (
                    <Sparkles className="w-3 h-3" />
                  )}
                  Sugerir com IA
                </button>
                <button
                  onClick={() => setShowForm((v) => !v)}
                  className="flex items-center gap-1.5 px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/10 rounded text-muted-foreground hover:text-foreground text-[10px] uppercase tracking-wider font-mono transition-colors"
                >
                  <Plus className="w-3 h-3" />
                  Novo evento
                </button>
              </div>

              {status && (
                <p className="text-[10px] text-amber-400 font-mono">{status}</p>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
