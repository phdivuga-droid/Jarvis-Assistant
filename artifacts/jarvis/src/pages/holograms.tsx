import { AnimatePresence, motion } from "framer-motion";
import {
  AlertTriangle,
  Box,
  Circle,
  Copy,
  Cylinder,
  Download,
  Eye,
  EyeOff,
  Info,
  Maximize2,
  Minimize2,
  Plus,
  RotateCcw,
  RotateCw,
  Save,
  Tag,
  Trash2,
  Upload,
  ZoomIn,
  ZoomOut,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import {
  HOLOGRAM_STORAGE_EVENT,
} from "@/lib/hologram-actions";

type HologramType = "cube" | "sphere" | "cylinder" | "label";
type Vector3 = { x: number; y: number; z: number };
type HologramElement = {
  id: string;
  name: string;
  type: HologramType;
  position: Vector3;
  scale: Vector3;
  rotation: Vector3;
  color: string;
  visible: boolean;
};
type HologramProject = {
  version: 1;
  name: string;
  elements: HologramElement[];
};

const STORAGE_KEY = "jarvis-hologram-project";
const PROJECT_VERSION = 1 as const;
const TYPE_LABELS: Record<HologramType, string> = {
  cube: "Cubo",
  sphere: "Esfera",
  cylinder: "Cilindro",
  label: "Etiqueta",
};
const TYPE_ICONS: Record<HologramType, typeof Box> = {
  cube: Box,
  sphere: Circle,
  cylinder: Cylinder,
  label: Tag,
};
const PALETTE = ["#45e5ff", "#ffb55c", "#f477c7", "#8bffad", "#a897ff", "#f4eb87"];

function makeElement(type: HologramType, index = 0): HologramElement {
  const defaults: Record<HologramType, { position: Vector3; scale: Vector3; color: string }> = {
    cube: { position: { x: -2.4, y: 0.8, z: 0 }, scale: { x: 1, y: 1, z: 1 }, color: "#45e5ff" },
    sphere: { position: { x: 1.7, y: 1.6, z: 0.6 }, scale: { x: 1, y: 1, z: 1 }, color: "#ffb55c" },
    cylinder: { position: { x: 2.4, y: 0.6, z: -1.1 }, scale: { x: 0.8, y: 1.4, z: 0.8 }, color: "#8bffad" },
    label: { position: { x: -0.8, y: 3.1, z: 0 }, scale: { x: 1, y: 1, z: 1 }, color: "#f477c7" },
  };
  const fallback = defaults[type];
  return {
    id: `${type}-${Date.now()}-${index}`,
    name: `${TYPE_LABELS[type]} ${index + 1}`,
    type,
    position: { ...fallback.position },
    scale: { ...fallback.scale },
    rotation: { x: 0, y: 0, z: 0 },
    color: fallback.color,
    visible: true,
  };
}

function defaultProject(): HologramProject {
  return {
    version: PROJECT_VERSION,
    name: "Orbital Interface / Mk. 01",
    elements: [makeElement("cube"), makeElement("sphere", 1), makeElement("cylinder", 2)],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVector3(value: unknown): value is Vector3 {
  return (
    isRecord(value) &&
    typeof value.x === "number" &&
    Number.isFinite(value.x) &&
    typeof value.y === "number" &&
    Number.isFinite(value.y) &&
    typeof value.z === "number" &&
    Number.isFinite(value.z)
  );
}

function isHologramType(value: unknown): value is HologramType {
  return value === "cube" || value === "sphere" || value === "cylinder" || value === "label";
}

function parseProject(value: unknown): HologramProject | null {
  if (!isRecord(value) || value.version !== PROJECT_VERSION || typeof value.name !== "string" || !Array.isArray(value.elements)) {
    return null;
  }
  const elements = value.elements.map((element) => {
    if (
      !isRecord(element) ||
      typeof element.id !== "string" ||
      typeof element.name !== "string" ||
      !isHologramType(element.type) ||
      !isVector3(element.position) ||
      !isVector3(element.scale) ||
      !isVector3(element.rotation) ||
      typeof element.color !== "string" ||
      typeof element.visible !== "boolean"
    ) {
      return null;
    }
    return {
      id: element.id,
      name: element.name,
      type: element.type,
      position: { ...element.position },
      scale: { ...element.scale },
      rotation: { ...element.rotation },
      color: element.color,
      visible: element.visible,
    };
  });
  return elements.every(Boolean) ? { version: PROJECT_VERSION, name: value.name, elements: elements as HologramElement[] } : null;
}

function loadProject(): HologramProject {
  try {
    const saved = window.localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = parseProject(JSON.parse(saved));
      if (parsed) return parsed;
    }
  } catch {
    // A malformed localStorage entry should never block the studio.
  }
  return defaultProject();
}

function projectPoint(
  point: Vector3,
  zoom: number,
  orbit: { x: number; y: number },
): { x: number; y: number; depth: number } {
  const yaw = (orbit.y * Math.PI) / 180;
  const pitch = (orbit.x * Math.PI) / 180;
  const rotatedX = point.x * Math.cos(yaw) + point.z * Math.sin(yaw);
  const depth = -point.x * Math.sin(yaw) + point.z * Math.cos(yaw);
  return {
    x: rotatedX * 43 * zoom,
    y: (-point.y * Math.cos(pitch) + depth * Math.sin(pitch)) * 37 * zoom,
    depth,
  };
}

function pointsString(points: { x: number; y: number }[]): string {
  return points.map((point) => `${point.x.toFixed(1)},${point.y.toFixed(1)}`).join(" ");
}

function AxisInput({
  label,
  value,
  onChange,
  step = 0.1,
}: {
  label: string;
  value: number;
  onChange: (value: number) => void;
  step?: number;
}) {
  return (
    <label className="flex min-w-0 items-center gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
      <span className="w-3 shrink-0 font-bold text-primary">{label}</span>
      <input
        data-testid={`input-axis-${label.toLowerCase()}`}
        type="number"
        step={step}
        value={value}
        onChange={(event) => onChange(Number(event.target.value) || 0)}
        className="min-w-0 w-full rounded border border-border bg-black/30 px-2 py-1.5 font-mono text-xs text-foreground outline-none transition-colors focus:border-primary/70"
      />
    </label>
  );
}

function ProjectionScene({
  elements,
  selectedId,
  zoom,
  orbit,
  onSelect,
  onOrbitChange,
  presentation,
}: {
  elements: HologramElement[];
  selectedId: string | null;
  zoom: number;
  orbit: { x: number; y: number };
  onSelect: (id: string) => void;
  onOrbitChange: (orbit: { x: number; y: number }) => void;
  presentation: boolean;
}) {
  const dragRef = useRef<{ x: number; y: number; orbit: { x: number; y: number } } | null>(null);
  const origin = projectPoint({ x: 0, y: 0, z: 0 }, zoom, orbit);
  const gridLines = Array.from({ length: 11 }, (_, index) => index - 5);

  return (
    <div
      className="relative h-full min-h-[390px] w-full overflow-hidden rounded border border-primary/20 bg-[#050e16]/80 select-none"
      data-testid="projection-scene"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(69,229,255,0.12),transparent_53%)]" />
      <div className="pointer-events-none absolute left-4 top-4 z-10 space-y-1 font-mono text-[9px] uppercase tracking-[0.3em] text-primary/70">
        <div>Projection field // AR-SIM</div>
        <div className="text-muted-foreground/70">No physical emitter detected</div>
      </div>
      <div className="pointer-events-none absolute bottom-4 left-4 z-10 flex gap-4 font-mono text-[9px] uppercase tracking-widest text-muted-foreground">
        <span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#ff6b72]" />X axis</span>
        <span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#8bffad]" />Y axis</span>
        <span><i className="mr-1 inline-block h-1.5 w-1.5 rounded-full bg-[#45e5ff]" />Z axis</span>
      </div>
      <svg
        className="h-full w-full cursor-grab active:cursor-grabbing"
        viewBox="-330 -230 660 460"
        role="img"
        aria-label="Projeção digital tridimensional da cena"
        onPointerDown={(event) => {
          dragRef.current = { x: event.clientX, y: event.clientY, orbit };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!dragRef.current) return;
          const dx = event.clientX - dragRef.current.x;
          const dy = event.clientY - dragRef.current.y;
          onOrbitChange({
            x: Math.max(-75, Math.min(75, dragRef.current.orbit.x + dy * 0.35)),
            y: dragRef.current.orbit.y + dx * 0.35,
          });
        }}
        onPointerUp={() => {
          dragRef.current = null;
        }}
        onPointerCancel={() => {
          dragRef.current = null;
        }}
      >
        <defs>
          <filter id="holo-soft-glow">
            <feGaussianBlur stdDeviation="3" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
          <linearGradient id="floor-fade" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor="#45e5ff" stopOpacity="0.24" />
            <stop offset="1" stopColor="#45e5ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        <g opacity="0.18">
          {gridLines.map((line) => {
            const a = projectPoint({ x: line, y: 0, z: -5 }, zoom, orbit);
            const b = projectPoint({ x: line, y: 0, z: 5 }, zoom, orbit);
            const c = projectPoint({ x: -5, y: 0, z: line }, zoom, orbit);
            const d = projectPoint({ x: 5, y: 0, z: line }, zoom, orbit);
            return (
              <g key={`grid-${line}`}>
                <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke="#45e5ff" strokeWidth="0.45" />
                <line x1={c.x} y1={c.y} x2={d.x} y2={d.y} stroke="#45e5ff" strokeWidth="0.45" />
              </g>
            );
          })}
        </g>
        <ellipse cx={origin.x} cy={origin.y + 2} rx={145 * zoom} ry={27 * zoom} fill="url(#floor-fade)" opacity="0.22" />
        <g opacity="0.76" strokeDasharray="5 5" strokeWidth="0.8">
          <line x1={origin.x} y1={origin.y} x2={origin.x + 180} y2={origin.y + 18} stroke="#ff6b72" />
          <line x1={origin.x} y1={origin.y} x2={origin.x - 18} y2={origin.y - 166} stroke="#8bffad" />
          <line x1={origin.x} y1={origin.y} x2={origin.x - 132} y2={origin.y + 25} stroke="#45e5ff" />
        </g>
        <g filter="url(#holo-soft-glow)">
          {elements.filter((element) => element.visible).map((element) => {
            const center = projectPoint(element.position, zoom, orbit);
            const isSelected = element.id === selectedId;
            const color = element.color;
            const width = Math.max(12, element.scale.x * 30 * zoom);
            const height = Math.max(12, element.scale.y * 30 * zoom);
            const depth = Math.max(8, element.scale.z * 22 * zoom);
            const common = {
              fill: `${color}22`,
              stroke: color,
              strokeWidth: isSelected ? 1.8 : 1,
              opacity: 0.92,
            };
            return (
              <g
                key={element.id}
                transform={`rotate(${element.rotation.y} ${center.x} ${center.y}) skewX(${element.rotation.z * 0.12}) skewY(${element.rotation.x * 0.08})`}
                onPointerDown={(event) => {
                  event.stopPropagation();
                  onSelect(element.id);
                }}
                className="cursor-pointer"
                data-testid={`projection-element-${element.id}`}
              >
                {element.type === "cube" && (
                  <>
                    <polygon {...common} points={pointsString([
                      { x: center.x - width, y: center.y },
                      { x: center.x, y: center.y - depth * 0.55 },
                      { x: center.x + width, y: center.y },
                      { x: center.x, y: center.y + depth * 0.55 },
                    ])} />
                    <polygon {...common} opacity={0.55} points={pointsString([
                      { x: center.x - width, y: center.y },
                      { x: center.x, y: center.y + depth * 0.55 },
                      { x: center.x, y: center.y + height + depth * 0.55 },
                      { x: center.x - width, y: center.y + height },
                    ])} />
                    <polygon {...common} opacity={0.35} points={pointsString([
                      { x: center.x, y: center.y + depth * 0.55 },
                      { x: center.x + width, y: center.y },
                      { x: center.x + width, y: center.y + height },
                      { x: center.x, y: center.y + height + depth * 0.55 },
                    ])} />
                  </>
                )}
                {element.type === "sphere" && (
                  <>
                    <ellipse {...common} cx={center.x} cy={center.y + height / 2} rx={width} ry={height / 2} />
                    <ellipse fill="none" stroke={color} strokeOpacity="0.55" strokeWidth="0.8" cx={center.x} cy={center.y + height / 2} rx={width * 0.42} ry={height / 2} />
                    <path d={`M ${center.x - width} ${center.y + height / 2} Q ${center.x} ${center.y + height / 2 - height * 0.28} ${center.x + width} ${center.y + height / 2}`} fill="none" stroke={color} strokeOpacity="0.45" />
                  </>
                )}
                {element.type === "cylinder" && (
                  <>
                    <path {...common} d={`M ${center.x - width} ${center.y + 7} L ${center.x - width} ${center.y + height} Q ${center.x} ${center.y + height + 11} ${center.x + width} ${center.y + height} L ${center.x + width} ${center.y + 7} Q ${center.x} ${center.y + 18} ${center.x - width} ${center.y + 7}`} />
                    <ellipse {...common} cx={center.x} cy={center.y + 7} rx={width} ry={12} />
                    <ellipse fill="none" stroke={color} strokeOpacity="0.46" strokeWidth="0.8" cx={center.x} cy={center.y + height} rx={width} ry={10} />
                  </>
                )}
                {element.type === "label" && (
                  <>
                    <rect {...common} x={center.x - width * 1.35} y={center.y - 18} width={width * 2.7} height="36" rx="2" />
                    <text x={center.x} y={center.y + 4} fill={color} fontSize="10" textAnchor="middle" fontFamily="Space Mono, monospace" letterSpacing="1">{element.name.toUpperCase()}</text>
                  </>
                )}
                {isSelected && (
                  <circle cx={center.x} cy={center.y + (element.type === "label" ? 0 : height / 2)} r={Math.max(width, height) + 10} fill="none" stroke={color} strokeDasharray="3 5" strokeWidth="0.8" opacity="0.8" />
                )}
              </g>
            );
          })}
        </g>
      </svg>
      <div className="pointer-events-none absolute right-4 top-4 text-right font-mono text-[9px] uppercase tracking-widest text-muted-foreground/70">
        <div>ORBIT {Math.round(orbit.y).toString().padStart(3, "0")}°</div>
        <div>TILT {Math.round(orbit.x).toString().padStart(3, "0")}°</div>
        <div>ZOOM {(zoom * 100).toFixed(0)}%</div>
      </div>
      {presentation && (
        <div className="pointer-events-none absolute bottom-4 right-4 rounded border border-primary/30 bg-background/50 px-3 py-2 font-mono text-[9px] uppercase tracking-widest text-primary/80 backdrop-blur">
          Arraste para orbitar · roda do mouse indisponível
        </div>
      )}
    </div>
  );
}

export default function HologramsPage() {
  const [project, setProject] = useState<HologramProject>(loadProject);
  const [selectedId, setSelectedId] = useState<string | null>(project.elements[0]?.id ?? null);
  const [zoom, setZoom] = useState(1);
  const [orbit, setOrbit] = useState({ x: 26, y: -28 });
  const [presentation, setPresentation] = useState(false);
  const [status, setStatus] = useState("Rascunho sincronizado localmente");
  const [importError, setImportError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);

  const selected = project.elements.find((element) => element.id === selectedId) ?? null;

  useEffect(() => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
    } catch {
      setStatus("Armazenamento local indisponível");
    }
  }, [project]);

  useEffect(() => {
    if (selectedId && !project.elements.some((element) => element.id === selectedId)) {
      setSelectedId(project.elements[0]?.id ?? null);
    }
  }, [project.elements, selectedId]);

  useEffect(() => {
    const syncFromJarvis = () => {
      const next = loadProject();
      setProject(next);
      setStatus("Cena atualizada por comando do Jarvis");
    };
    window.addEventListener(HOLOGRAM_STORAGE_EVENT, syncFromJarvis);
    return () => window.removeEventListener(HOLOGRAM_STORAGE_EVENT, syncFromJarvis);
  }, []);

  const updateElement = (id: string, patch: Partial<HologramElement>) => {
    setProject((current) => ({
      ...current,
      elements: current.elements.map((element) => element.id === id ? { ...element, ...patch } : element),
    }));
  };

  const updateVector = (key: "position" | "scale" | "rotation", axis: keyof Vector3, value: number) => {
    if (!selected) return;
    updateElement(selected.id, { [key]: { ...selected[key], [axis]: value } });
  };

  const addElement = (type: HologramType) => {
    const element = makeElement(type, project.elements.length);
    setProject((current) => ({ ...current, elements: [...current.elements, element] }));
    setSelectedId(element.id);
  };

  const deleteSelected = () => {
    if (!selected) return;
    setProject((current) => ({ ...current, elements: current.elements.filter((element) => element.id !== selected.id) }));
  };

  const saveProject = () => {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(project));
      setStatus(`Salvo às ${new Date().toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" })}`);
    } catch {
      setStatus("Não foi possível salvar localmente");
    }
  };

  const duplicateProject = () => {
    const copied = {
      ...project,
      name: `${project.name} / cópia`,
      elements: project.elements.map((element, index) => ({ ...element, id: `${element.id}-copy-${Date.now()}-${index}` })),
    };
    setProject(copied);
    setSelectedId(copied.elements[0]?.id ?? null);
    setStatus("Cópia criada no estúdio");
  };

  const resetProject = () => {
    if (!window.confirm("Resetar a cena atual e voltar ao projeto inicial?")) return;
    const fresh = defaultProject();
    setProject(fresh);
    setSelectedId(fresh.elements[0]?.id ?? null);
    setStatus("Cena inicial restaurada");
  };

  const exportProject = () => {
    const blob = new Blob([JSON.stringify(project, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement("a");
    anchor.href = url;
    anchor.download = `${project.name.toLowerCase().replace(/[^a-z0-9]+/gi, "-") || "jarvis-hologram"}.json`;
    anchor.click();
    URL.revokeObjectURL(url);
    setStatus("JSON exportado");
  };

  const importProject = async (file: File) => {
    setImportError("");
    try {
      const parsed = parseProject(JSON.parse(await file.text()));
      if (!parsed) {
        setImportError("Arquivo recusado: estrutura de projeto inválida.");
        return;
      }
      setProject(parsed);
      setSelectedId(parsed.elements[0]?.id ?? null);
      setStatus("Projeto importado e validado");
    } catch {
      setImportError("Arquivo recusado: JSON ilegível ou corrompido.");
    }
  };

  const controls = (
    <div className="space-y-3">
      <div className="hud-panel border border-border/70 bg-card/70 p-3">
        <div className="hud-panel-header mb-3">Cena // elementos</div>
        <div className="mb-3 grid grid-cols-4 gap-1.5">
          {(Object.keys(TYPE_LABELS) as HologramType[]).map((type) => {
            const Icon = TYPE_ICONS[type];
            return (
              <button
                key={type}
                data-testid={`button-add-${type}`}
                onClick={() => addElement(type)}
                className="flex flex-col items-center gap-1 rounded border border-border/80 bg-background/45 py-2 text-[9px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary/60 hover:bg-primary/10 hover:text-primary"
                title={`Adicionar ${TYPE_LABELS[type].toLowerCase()}`}
              >
                <Icon className="h-4 w-4" />
                <span>{TYPE_LABELS[type]}</span>
              </button>
            );
          })}
        </div>
        <div className="max-h-[270px] space-y-1 overflow-y-auto pr-1 scrollbar-thin">
          {project.elements.length === 0 ? (
            <div className="border border-dashed border-primary/25 px-3 py-6 text-center text-xs text-muted-foreground">Cena vazia. Adicione um módulo acima.</div>
          ) : (
            project.elements.map((element) => {
              const Icon = TYPE_ICONS[element.type];
              return (
                <div
                  key={element.id}
                  data-testid={`row-element-${element.id}`}
                  className={`flex items-center gap-2 rounded border px-2 py-2 transition-colors ${selectedId === element.id ? "border-primary/60 bg-primary/10 text-primary" : "border-transparent text-muted-foreground hover:border-border hover:bg-white/[0.03]"}`}
                >
                  <button data-testid={`button-select-${element.id}`} onClick={() => setSelectedId(element.id)} className="flex min-w-0 flex-1 items-center gap-2 text-left">
                    <Icon className="h-3.5 w-3.5 shrink-0" />
                    <span className="truncate text-xs">{element.name}</span>
                    <span className="ml-auto font-mono text-[9px] uppercase opacity-60">{element.type}</span>
                  </button>
                  <button data-testid={`button-visibility-${element.id}`} onClick={() => updateElement(element.id, { visible: !element.visible })} className="shrink-0 p-1 opacity-70 hover:text-primary" title={element.visible ? "Ocultar elemento" : "Mostrar elemento"}>
                    {element.visible ? <Eye className="h-3.5 w-3.5" /> : <EyeOff className="h-3.5 w-3.5" />}
                  </button>
                </div>
              );
            })
          )}
        </div>
      </div>

      <AnimatePresence mode="wait">
        {selected ? (
          <motion.div key={selected.id} initial={{ opacity: 0, y: 5 }} animate={{ opacity: 1, y: 0 }} className="hud-panel border border-border/70 bg-card/70 p-3">
            <div className="mb-3 flex items-center justify-between">
              <div className="hud-panel-header flex-1">Inspector // {selected.type}</div>
              <button data-testid="button-delete-element" onClick={deleteSelected} className="ml-2 rounded p-1.5 text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive" title="Excluir elemento"><Trash2 className="h-3.5 w-3.5" /></button>
            </div>
            <label className="mb-3 block text-[10px] uppercase tracking-widest text-muted-foreground">
              Nome do elemento
              <input data-testid="input-element-name" value={selected.name} onChange={(event) => updateElement(selected.id, { name: event.target.value })} className="jarvis-input mt-1" />
            </label>
            <div className="mb-3 flex items-center gap-3">
              <label className="flex items-center gap-2 text-[10px] uppercase tracking-widest text-muted-foreground">
                Cor
                <input data-testid="input-element-color" type="color" value={selected.color} onChange={(event) => updateElement(selected.id, { color: event.target.value })} className="h-7 w-9 cursor-pointer rounded border border-border bg-transparent p-0.5" />
              </label>
              <span className="font-mono text-[10px] text-primary">{selected.color.toUpperCase()}</span>
              <div className="ml-auto flex gap-1">
                {PALETTE.map((color) => <button key={color} data-testid={`button-color-${color.slice(1)}`} onClick={() => updateElement(selected.id, { color })} style={{ backgroundColor: color }} className="h-3.5 w-3.5 rounded-full border border-white/20" aria-label={`Usar cor ${color}`} />)}
              </div>
            </div>
            <div className="space-y-3">
              <div><div className="mb-1.5 text-[9px] uppercase tracking-[0.25em] text-primary/80">Posição</div><div className="grid grid-cols-3 gap-1.5"><AxisInput label="X" value={selected.position.x} onChange={(value) => updateVector("position", "x", value)} /><AxisInput label="Y" value={selected.position.y} onChange={(value) => updateVector("position", "y", value)} /><AxisInput label="Z" value={selected.position.z} onChange={(value) => updateVector("position", "z", value)} /></div></div>
              <div><div className="mb-1.5 text-[9px] uppercase tracking-[0.25em] text-primary/80">Escala</div><div className="grid grid-cols-3 gap-1.5"><AxisInput label="X" value={selected.scale.x} onChange={(value) => updateVector("scale", "x", value)} /><AxisInput label="Y" value={selected.scale.y} onChange={(value) => updateVector("scale", "y", value)} /><AxisInput label="Z" value={selected.scale.z} onChange={(value) => updateVector("scale", "z", value)} /></div></div>
              <div><div className="mb-1.5 text-[9px] uppercase tracking-[0.25em] text-primary/80">Rotação</div><div className="grid grid-cols-3 gap-1.5"><AxisInput label="X" value={selected.rotation.x} onChange={(value) => updateVector("rotation", "x", value)} step={1} /><AxisInput label="Y" value={selected.rotation.y} onChange={(value) => updateVector("rotation", "y", value)} step={1} /><AxisInput label="Z" value={selected.rotation.z} onChange={(value) => updateVector("rotation", "z", value)} step={1} /></div></div>
            </div>
          </motion.div>
        ) : (
          <div className="border border-dashed border-primary/25 px-3 py-5 text-center text-xs text-muted-foreground">Selecione um elemento para editar.</div>
        )}
      </AnimatePresence>
    </div>
  );

  if (presentation) {
    return (
      <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="fixed inset-0 z-[60] flex min-h-[100dvh] flex-col bg-[#03080d] p-3 sm:p-6">
        <div className="mb-3 flex items-center justify-between">
          <div><div className="font-mono text-[10px] uppercase tracking-[0.35em] text-primary">J.A.R.V.I.S. // PROJECTION MODE</div><div className="mt-1 font-sans text-lg text-foreground">{project.name}</div></div>
          <button data-testid="button-exit-presentation" onClick={() => setPresentation(false)} className="flex items-center gap-2 rounded border border-primary/50 bg-primary/10 px-3 py-2 font-mono text-[10px] uppercase tracking-widest text-primary transition-colors hover:bg-primary/20"><Minimize2 className="h-4 w-4" /> Sair da projeção</button>
        </div>
        <div className="min-h-0 flex-1"><ProjectionScene elements={project.elements} selectedId={selectedId} zoom={zoom + 0.25} orbit={orbit} onSelect={setSelectedId} onOrbitChange={setOrbit} presentation /></div>
      </motion.div>
    );
  }

  return (
    <div className="min-h-full p-3 font-mono sm:p-5" data-testid="page-holograms">
      <div className="mx-auto max-w-[1500px]">
        <header className="mb-4 flex flex-col gap-4 border-b border-border/70 pb-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-2 flex items-center gap-2 text-[10px] uppercase tracking-[0.35em] text-primary"><span className="h-1.5 w-1.5 rounded-full bg-primary jarvis-glow" /> Holographic construction bay</div>
            <h1 className="font-sans text-2xl font-medium tracking-tight text-foreground sm:text-3xl">Estúdio de projeção <span className="text-primary">digital</span></h1>
            <p className="mt-1 max-w-2xl font-sans text-sm text-muted-foreground">Transforme uma ideia em uma cena editável. Esta é uma simulação visual AR — não um holograma físico.</p>
          </div>
          <div className="flex flex-wrap gap-2">
            <button data-testid="button-save-project" onClick={saveProject} className="flex items-center gap-2 rounded border border-primary/60 bg-primary/10 px-3 py-2 text-[10px] uppercase tracking-widest text-primary transition-colors hover:bg-primary/20"><Save className="h-3.5 w-3.5" /> Salvar</button>
            <button data-testid="button-duplicate-project" onClick={duplicateProject} className="flex items-center gap-2 rounded border border-border bg-card/60 px-3 py-2 text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-primary/50 hover:text-primary"><Copy className="h-3.5 w-3.5" /> Duplicar</button>
            <button data-testid="button-reset-project" onClick={resetProject} className="flex items-center gap-2 rounded border border-border bg-card/60 px-3 py-2 text-[10px] uppercase tracking-widest text-muted-foreground transition-colors hover:border-energy/50 hover:text-energy"><RotateCcw className="h-3.5 w-3.5" /> Resetar</button>
          </div>
        </header>

        <div className="mb-4 flex flex-col gap-3 rounded border border-border/70 bg-card/40 p-3 sm:flex-row sm:items-center">
          <label className="flex min-w-0 flex-1 items-center gap-3 text-[10px] uppercase tracking-widest text-muted-foreground">
            Projeto
            <input data-testid="input-project-name" value={project.name} onChange={(event) => setProject((current) => ({ ...current, name: event.target.value }))} className="min-w-0 flex-1 border-b border-border bg-transparent px-1 py-1 font-sans text-sm normal-case tracking-normal text-foreground outline-none transition-colors focus:border-primary" />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <input ref={fileInputRef} data-testid="input-import-json" type="file" accept="application/json,.json" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void importProject(file); event.target.value = ""; }} />
            <button data-testid="button-import-json" onClick={() => fileInputRef.current?.click()} className="flex items-center gap-2 rounded border border-border px-2.5 py-1.5 text-[10px] uppercase tracking-widest text-muted-foreground hover:border-primary/50 hover:text-primary"><Upload className="h-3.5 w-3.5" /> Importar JSON</button>
            <button data-testid="button-export-json" onClick={exportProject} className="flex items-center gap-2 rounded border border-border px-2.5 py-1.5 text-[10px] uppercase tracking-widest text-muted-foreground hover:border-primary/50 hover:text-primary"><Download className="h-3.5 w-3.5" /> Exportar JSON</button>
            <span data-testid="status-project-storage" className="text-[10px] text-primary/80">{status}</span>
          </div>
        </div>
        {importError && <div data-testid="status-import-error" className="mb-4 flex items-center gap-2 rounded border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"><AlertTriangle className="h-4 w-4 shrink-0" /> {importError}</div>}

        <div className="grid gap-4 xl:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-[10px] uppercase tracking-[0.28em] text-muted-foreground"><span className="text-primary">01</span> Campo de projeção <span className="rounded border border-primary/30 px-1.5 py-0.5 text-[8px] text-primary">SIMULADO</span></div>
              <div className="flex items-center gap-1 rounded border border-border bg-card/60 p-1">
                <button data-testid="button-zoom-out" onClick={() => setZoom((value) => Math.max(0.55, Number((value - 0.1).toFixed(2))))} className="rounded p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" title="Diminuir zoom"><ZoomOut className="h-4 w-4" /></button>
                <span data-testid="text-zoom-level" className="min-w-[45px] text-center text-[10px] text-primary">{Math.round(zoom * 100)}%</span>
                <button data-testid="button-zoom-in" onClick={() => setZoom((value) => Math.min(1.7, Number((value + 0.1).toFixed(2))))} className="rounded p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" title="Aumentar zoom"><ZoomIn className="h-4 w-4" /></button>
                <span className="mx-1 h-4 w-px bg-border" />
                <button data-testid="button-rotate-left" onClick={() => setOrbit((value) => ({ ...value, y: value.y - 12 }))} className="rounded p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" title="Rotacionar para a esquerda"><RotateCcw className="h-4 w-4" /></button>
                <button data-testid="button-rotate-right" onClick={() => setOrbit((value) => ({ ...value, y: value.y + 12 }))} className="rounded p-1.5 text-muted-foreground hover:bg-primary/10 hover:text-primary" title="Rotacionar para a direita"><RotateCw className="h-4 w-4" /></button>
              </div>
            </div>
            <div className="h-[min(62vh,650px)] min-h-[390px]">
              <ProjectionScene elements={project.elements} selectedId={selectedId} zoom={zoom} orbit={orbit} onSelect={setSelectedId} onOrbitChange={setOrbit} presentation={false} />
            </div>
            <div className="flex flex-col gap-3 border border-primary/15 bg-primary/[0.035] p-3 sm:flex-row sm:items-start">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-primary" />
              <div className="font-sans text-xs leading-relaxed text-muted-foreground"><strong className="font-medium text-foreground">Comandos do Jarvis</strong><span className="mx-2 text-primary/60">·</span>“crie um cubo azul à esquerda” <span className="mx-2 text-primary/60">·</span> “gire a esfera 30 graus”<div className="mt-1 text-[11px] text-muted-foreground/70">Comandos básicos de criação e edição atualizam a cena salva no navegador. O modo avançado continua disponível pelo inspetor.</div></div>
            </div>
          </section>

          <aside className="min-w-0">
            <div className="mb-3 flex items-center justify-between text-[10px] uppercase tracking-[0.28em] text-muted-foreground"><span><span className="mr-2 text-primary">02</span>Bancada de construção</span><span className="font-mono text-primary/70">{project.elements.length.toString().padStart(2, "0")} nós</span></div>
            {controls}
            <button data-testid="button-enter-presentation" onClick={() => setPresentation(true)} className="mt-3 flex w-full items-center justify-center gap-2 rounded border border-primary/60 bg-primary/10 px-3 py-2.5 text-[10px] uppercase tracking-[0.2em] text-primary transition-all hover:bg-primary/20 hover:jarvis-glow"><Maximize2 className="h-4 w-4" /> Modo apresentação / projeção</button>
          </aside>
        </div>
      </div>
    </div>
  );
}