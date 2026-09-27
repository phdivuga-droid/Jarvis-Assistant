export type HologramObjectType = "cube" | "sphere" | "cylinder" | "label";
export type HologramAxis = "x" | "y" | "z";

export type HologramAction =
  | {
      kind: "add";
      objectType: HologramObjectType;
      color?: string;
      position?: { x: number; y: number; z: number };
    }
  | {
      kind: "rotate";
      targetType: HologramObjectType;
      axis: HologramAxis;
      degrees: number;
    }
  | {
      kind: "move";
      targetType: HologramObjectType;
      delta: { x: number; y: number; z: number };
    }
  | {
      kind: "scale";
      targetType: HologramObjectType;
      factor: number;
    }
  | {
      kind: "remove";
      targetType: HologramObjectType;
    };

type StoredElement = {
  id: string;
  name: string;
  type: HologramObjectType;
  position: { x: number; y: number; z: number };
  scale: { x: number; y: number; z: number };
  rotation: { x: number; y: number; z: number };
  color: string;
  visible: boolean;
};

type StoredProject = {
  version: 1;
  name: string;
  elements: StoredElement[];
};

export const HOLOGRAM_STORAGE_KEY = "jarvis-hologram-project";
export const HOLOGRAM_STORAGE_EVENT = "jarvis-hologram-storage";

const DEFAULT_COLORS: Record<HologramObjectType, string> = {
  cube: "#45e5ff",
  sphere: "#ffb55c",
  cylinder: "#8bffad",
  label: "#f477c7",
};

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function isVector(value: unknown): value is { x: number; y: number; z: number } {
  return (
    isObject(value) &&
    typeof value.x === "number" &&
    Number.isFinite(value.x) &&
    typeof value.y === "number" &&
    Number.isFinite(value.y) &&
    typeof value.z === "number" &&
    Number.isFinite(value.z)
  );
}

function isStoredProject(value: unknown): value is StoredProject {
  return (
    isObject(value) &&
    value.version === 1 &&
    typeof value.name === "string" &&
    Array.isArray(value.elements) &&
    value.elements.every((element) => {
      return (
        isObject(element) &&
        typeof element.id === "string" &&
        typeof element.name === "string" &&
        ["cube", "sphere", "cylinder", "label"].includes(String(element.type)) &&
        isVector(element.position) &&
        isVector(element.scale) &&
        isVector(element.rotation) &&
        typeof element.color === "string" &&
        typeof element.visible === "boolean"
      );
    })
  );
}

function createDefaultProject(): StoredProject {
  return {
    version: 1,
    name: "Orbital Interface / Mk. 01",
    elements: [
      createElement("cube", 0),
      createElement("sphere", 1),
      createElement("cylinder", 2),
    ],
  };
}

function createElement(
  type: HologramObjectType,
  index: number,
  action?: Extract<HologramAction, { kind: "add" }>,
): StoredElement {
  const positions: Record<HologramObjectType, { x: number; y: number; z: number }> = {
    cube: { x: -2.4, y: 0.8, z: 0 },
    sphere: { x: 1.7, y: 1.6, z: 0.6 },
    cylinder: { x: 2.4, y: 0.6, z: -1.1 },
    label: { x: -0.8, y: 3.1, z: 0 },
  };
  const position = action?.position ?? positions[type];
  return {
    id: `${type}-${Date.now()}-${index}`,
    name: `${type === "cube" ? "Cubo" : type === "sphere" ? "Esfera" : type === "cylinder" ? "Cilindro" : "Etiqueta"} ${index + 1}`,
    type,
    position: { ...position },
    scale: { x: 1, y: 1, z: 1 },
    rotation: { x: 0, y: 0, z: 0 },
    color: action?.color ?? DEFAULT_COLORS[type],
    visible: true,
  };
}

function readProject(): StoredProject {
  try {
    const raw = window.localStorage.getItem(HOLOGRAM_STORAGE_KEY);
    const parsed: unknown = raw ? JSON.parse(raw) : null;
    if (isStoredProject(parsed)) return parsed;
  } catch {
    // A malformed local project is replaced by a usable starter scene.
  }
  return createDefaultProject();
}

function targetElement(project: StoredProject, type: HologramObjectType): StoredElement | undefined {
  return project.elements.find((element) => element.type === type);
}

export function applyHologramAction(action: HologramAction): boolean {
  if (typeof window === "undefined") return false;

  const project = readProject();
  switch (action.kind) {
    case "add":
      project.elements.push(createElement(action.objectType, project.elements.length, action));
      break;
    case "rotate": {
      const element = targetElement(project, action.targetType);
      if (!element) return false;
      element.rotation[action.axis] += action.degrees;
      break;
    }
    case "move": {
      const element = targetElement(project, action.targetType);
      if (!element) return false;
      element.position.x += action.delta.x;
      element.position.y += action.delta.y;
      element.position.z += action.delta.z;
      break;
    }
    case "scale": {
      const element = targetElement(project, action.targetType);
      if (!element || !Number.isFinite(action.factor) || action.factor <= 0) return false;
      element.scale.x = Math.max(0.1, element.scale.x * action.factor);
      element.scale.y = Math.max(0.1, element.scale.y * action.factor);
      element.scale.z = Math.max(0.1, element.scale.z * action.factor);
      break;
    }
    case "remove": {
      const index = project.elements.findIndex((element) => element.type === action.targetType);
      if (index < 0) return false;
      project.elements.splice(index, 1);
      break;
    }
  }

  try {
    window.localStorage.setItem(HOLOGRAM_STORAGE_KEY, JSON.stringify(project));
    window.dispatchEvent(new CustomEvent(HOLOGRAM_STORAGE_EVENT));
    return true;
  } catch {
    return false;
  }
}