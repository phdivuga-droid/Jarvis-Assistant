/**
 * J.A.R.V.I.S. Device Registry — Stark Home Automation
 *
 * In-memory device state with:
 * - Real-time simulated sensor drift
 * - Optional MQTT bridge (set MQTT_BROKER_URL secret)
 * - Optional N8N webhook relay (set IOT_WEBHOOK_URL secret)
 *
 * MQTT topic convention:
 *   Command:  jarvis/home/{room}/{deviceId}/cmd   payload: "ON"|"OFF"|"<value>"
 *   State:    jarvis/home/{room}/{deviceId}/state  payload: "ON"|"OFF"|"<value>"
 */

export type RoomId = "sala" | "escritorio" | "quarto" | "cozinha" | "garagem" | "seguranca";
export type DeviceType = "light" | "lock" | "thermostat" | "outlet" | "sensor" | "camera" | "curtain" | "charger";
export type DeviceState = boolean | number;

export interface Device {
  id: string;
  name: string;
  room: RoomId;
  type: DeviceType;
  state: DeviceState;
  /** Target value for thermostat/dimmer */
  target?: number;
  unit?: string;
  /** Watt draw when active */
  powerW: number;
  icon: string;
  /** If set, MQTT publishes to this topic */
  mqttTopic?: string;
  lastUpdate: Date;
  /** Read-only sensors cannot be toggled */
  readonly?: boolean;
}

export interface EnvReading {
  room: RoomId;
  roomName: string;
  tempC: number;
  humidity: number;
  co2?: number;
  luxLevel?: number;
}

export interface AccessEvent {
  id: string;
  timestamp: Date;
  user: string;
  method: "voice" | "face" | "pin" | "app" | "manual";
  point: string;
  granted: boolean;
}

interface OptionalMqttClient {
  on(event: string, handler: (...args: unknown[]) => void): void;
  subscribe(topic: string): void;
  publish(topic: string, payload: string): void;
}

// ─── Initial Device Registry ─────────────────────────────────────────────────

const DEVICES: Device[] = [
  // ── Sala de Estar ─────────────────────────────────────────────────────────
  { id: "sala-luz-main",    name: "Iluminação Principal", room: "sala",      type: "light",      state: false, powerW: 60,  icon: "💡", lastUpdate: new Date() },
  { id: "sala-luz-accent",  name: "Luz de Ambientação",   room: "sala",      type: "light",      state: false, powerW: 30,  icon: "🌟", lastUpdate: new Date() },
  { id: "sala-tv",          name: "TV 85\" OLED",          room: "sala",      type: "outlet",     state: false, powerW: 220, icon: "📺", lastUpdate: new Date() },
  { id: "sala-ac",          name: "Ar-Condicionado",       room: "sala",      type: "thermostat", state: false, powerW: 1200, target: 22, unit: "°C", icon: "❄️", lastUpdate: new Date() },
  { id: "sala-cortinas",    name: "Cortinas Smart",        room: "sala",      type: "curtain",    state: false, powerW: 15,  icon: "🪟", lastUpdate: new Date() },
  { id: "sala-speaker",     name: "Caixas de Som",         room: "sala",      type: "outlet",     state: false, powerW: 80,  icon: "🔊", lastUpdate: new Date() },

  // ── Escritório / Laboratório ───────────────────────────────────────────────
  { id: "lab-luz-main",     name: "Iluminação Lab",        room: "escritorio", type: "light",     state: true,  powerW: 80,  icon: "💡", lastUpdate: new Date() },
  { id: "lab-luz-desk",     name: "Luz da Mesa",           room: "escritorio", type: "light",     state: true,  powerW: 25,  icon: "🔬", lastUpdate: new Date() },
  { id: "lab-pc",           name: "Estação de Trabalho",   room: "escritorio", type: "outlet",    state: true,  powerW: 450, icon: "🖥️", lastUpdate: new Date() },
  { id: "lab-monitors",     name: "Monitores Triplos",     room: "escritorio", type: "outlet",    state: true,  powerW: 180, icon: "📊", lastUpdate: new Date() },
  { id: "lab-ac",           name: "Ar-Condicionado",       room: "escritorio", type: "thermostat", state: true, powerW: 1000, target: 21, unit: "°C", icon: "❄️", lastUpdate: new Date() },
  { id: "lab-impressora3d", name: "Impressora 3D",         room: "escritorio", type: "outlet",    state: false, powerW: 400, icon: "⚙️", lastUpdate: new Date() },
  { id: "lab-servidor",     name: "Servidor Local",        room: "escritorio", type: "outlet",    state: true,  powerW: 220, icon: "🗄️", lastUpdate: new Date() },

  // ── Quarto ─────────────────────────────────────────────────────────────────
  { id: "quarto-luz-main",  name: "Iluminação Principal",  room: "quarto",    type: "light",     state: false, powerW: 45,  icon: "💡", lastUpdate: new Date() },
  { id: "quarto-luz-leitura", name: "Luz de Leitura",     room: "quarto",    type: "light",     state: false, powerW: 20,  icon: "📖", lastUpdate: new Date() },
  { id: "quarto-ac",        name: "Ar-Condicionado",       room: "quarto",    type: "thermostat", state: false, powerW: 900, target: 20, unit: "°C", icon: "❄️", lastUpdate: new Date() },
  { id: "quarto-cortinas",  name: "Persianas Smart",       room: "quarto",    type: "curtain",   state: true,  powerW: 15,  icon: "🪟", lastUpdate: new Date() },
  { id: "quarto-lock",      name: "Fechadura Smart",       room: "quarto",    type: "lock",      state: true,  powerW: 5,   icon: "🔒", lastUpdate: new Date() },

  // ── Cozinha ────────────────────────────────────────────────────────────────
  { id: "cozinha-luz",      name: "Iluminação",            room: "cozinha",   type: "light",     state: false, powerW: 60,  icon: "💡", lastUpdate: new Date() },
  { id: "cozinha-cafe",     name: "Cafeteira Smart",       room: "cozinha",   type: "outlet",    state: false, powerW: 1200, icon: "☕", lastUpdate: new Date() },
  { id: "cozinha-exaustor", name: "Exaustor",              room: "cozinha",   type: "outlet",    state: false, powerW: 150, icon: "💨", lastUpdate: new Date() },
  { id: "cozinha-geladeira", name: "Geladeira (monitor)", room: "cozinha",   type: "sensor",    state: true,  powerW: 140, icon: "🧊", readonly: true, lastUpdate: new Date() },

  // ── Garagem ────────────────────────────────────────────────────────────────
  { id: "garagem-luz",      name: "Iluminação",            room: "garagem",   type: "light",     state: false, powerW: 100, icon: "💡", lastUpdate: new Date() },
  { id: "garagem-portao",   name: "Portão Elétrico",       room: "garagem",   type: "lock",      state: true,  powerW: 400, icon: "🚗", lastUpdate: new Date() },
  { id: "garagem-ev",       name: "Carregador EV",         room: "garagem",   type: "charger",   state: false, powerW: 7200, icon: "⚡", lastUpdate: new Date() },

  // ── Segurança ──────────────────────────────────────────────────────────────
  { id: "seg-cam-01",       name: "Câmera Entrada",        room: "seguranca", type: "camera",    state: true,  powerW: 15,  icon: "📷", readonly: true, lastUpdate: new Date() },
  { id: "seg-cam-02",       name: "Câmera Sala",           room: "seguranca", type: "camera",    state: true,  powerW: 15,  icon: "📷", readonly: true, lastUpdate: new Date() },
  { id: "seg-cam-03",       name: "Câmera Garagem",        room: "seguranca", type: "camera",    state: true,  powerW: 15,  icon: "📷", readonly: true, lastUpdate: new Date() },
  { id: "seg-cam-04",       name: "Câmera Perímetro",      room: "seguranca", type: "camera",    state: true,  powerW: 15,  icon: "📷", readonly: true, lastUpdate: new Date() },
  { id: "seg-lock-main",    name: "Fechadura Principal",   room: "seguranca", type: "lock",      state: true,  powerW: 10,  icon: "🔐", lastUpdate: new Date() },
  { id: "seg-alarme",       name: "Sistema de Alarme",     room: "seguranca", type: "sensor",    state: false, powerW: 50,  icon: "🚨", lastUpdate: new Date() },
];

// ─── Environmental Sensor State ──────────────────────────────────────────────
const ENV_READINGS: EnvReading[] = [
  { room: "sala",       roomName: "Sala de Estar",  tempC: 22.1, humidity: 62, co2: 412,  luxLevel: 320 },
  { room: "escritorio", roomName: "Escritório",     tempC: 23.4, humidity: 68, co2: 654,  luxLevel: 480 },
  { room: "quarto",     roomName: "Quarto",         tempC: 20.8, humidity: 58, co2: 380,  luxLevel: 0   },
  { room: "cozinha",    roomName: "Cozinha",        tempC: 24.2, humidity: 72, co2: undefined, luxLevel: 210 },
  { room: "garagem",    roomName: "Garagem",        tempC: 28.5, humidity: 55, co2: undefined, luxLevel: 0   },
];

// ─── Access Events ───────────────────────────────────────────────────────────
const ACCESS_LOG: AccessEvent[] = [
  { id: "acc-001", timestamp: new Date(Date.now() - 3600000), user: "Senhor",   method: "voice",  point: "Entrada Principal", granted: true  },
  { id: "acc-002", timestamp: new Date(Date.now() - 7200000), user: "Senhor",   method: "face",   point: "Escritório",        granted: true  },
  { id: "acc-003", timestamp: new Date(Date.now() - 14400000), user: "Desconhecido", method: "pin", point: "Garagem",       granted: false },
  { id: "acc-004", timestamp: new Date(Date.now() - 18000000), user: "Senhor",   method: "app",    point: "Portão",            granted: true  },
];

// ─── Singleton State Store ────────────────────────────────────────────────────
class DeviceRegistrySingleton {
  private devices: Map<string, Device> = new Map(DEVICES.map((d) => [d.id, { ...d }]));
  private envReadings: EnvReading[] = ENV_READINGS.map((r) => ({ ...r }));
  private accessLog: AccessEvent[] = [...ACCESS_LOG];
  private mqttClient: unknown = null;

  constructor() {
    this.startSensorSimulation();
    this.connectMqtt();
  }

  // ── MQTT ─────────────────────────────────────────────────────────────────
  private async connectMqtt() {
    const brokerUrl = process.env.MQTT_BROKER_URL;
    if (!brokerUrl) return;
    try {
      // Keep MQTT optional. Dynamic import avoids making the core server depend
      // on a broker client when no broker is configured.
      const loadOptionalModule = new Function(
        "specifier",
        "return import(specifier)",
      ) as (specifier: string) => Promise<{ connect?: (url: string, options?: Record<string, string>) => OptionalMqttClient }>;
      const mqtt = await loadOptionalModule("mqtt").catch(() => null);
      if (!mqtt?.connect) return;
      this.mqttClient = mqtt.connect(brokerUrl, { clientId: `jarvis-${Date.now()}` });
      (this.mqttClient as OptionalMqttClient).on("connect", () => {
        console.log("[JARVIS IoT] MQTT connected:", brokerUrl);
        (this.mqttClient as OptionalMqttClient).subscribe("jarvis/home/+/+/state");
      });
      (this.mqttClient as OptionalMqttClient).on("message", (...args: unknown[]) => {
        // e.g. jarvis/home/sala/sala-luz-main/state
        const topic = String(args[0] ?? "");
        const payload = args[1] instanceof Uint8Array
          ? Buffer.from(args[1]).toString()
          : String(args[1] ?? "");
        const parts = topic.split("/");
        const deviceId = parts[4];
        if (deviceId) {
          const val = payload;
          this.applyState(deviceId, val === "ON" ? true : val === "OFF" ? false : parseFloat(val));
        }
      });
    } catch { /* MQTT optional — silently skip */ }
  }

  private publishMqtt(device: Device, value: DeviceState) {
    if (!this.mqttClient) return;
    const topic = device.mqttTopic ?? `jarvis/home/${device.room}/${device.id}/cmd`;
    const payload = typeof value === "boolean" ? (value ? "ON" : "OFF") : String(value);
    try {
      (this.mqttClient as { publish: (t: string, p: string) => void }).publish(topic, payload);
    } catch { /* ignore */ }
  }

  // ── Sensor simulation (drift over time) ──────────────────────────────────
  private startSensorSimulation() {
    setInterval(() => {
      for (const r of this.envReadings) {
        r.tempC    = +(r.tempC    + (Math.random() - 0.5) * 0.2).toFixed(1);
        r.humidity = Math.max(30, Math.min(90, +(r.humidity + (Math.random() - 0.5) * 0.5).toFixed(1)));
        if (r.co2 !== undefined) {
          // CO2 rises when PC/people active in room
          r.co2 = Math.max(350, Math.min(2000, Math.round(r.co2 + (Math.random() - 0.48) * 8)));
        }
      }
    }, 10_000); // every 10s
  }

  // ── Public API ────────────────────────────────────────────────────────────
  getAll(): Device[] {
    return Array.from(this.devices.values());
  }

  getByRoom(room: RoomId): Device[] {
    return this.getAll().filter((d) => d.room === room);
  }

  getById(id: string): Device | undefined {
    return this.devices.get(id);
  }

  private applyState(id: string, value: DeviceState) {
    const d = this.devices.get(id);
    if (!d) return null;
    d.state = value;
    d.lastUpdate = new Date();
    return d;
  }

  toggle(id: string): Device | null {
    const d = this.devices.get(id);
    if (!d || d.readonly) return null;
    const newState = typeof d.state === "boolean" ? !d.state : d.state > 0 ? 0 : 1;
    d.state = newState;
    d.lastUpdate = new Date();
    this.publishMqtt(d, newState);
    return d;
  }

  setState(id: string, value: DeviceState): Device | null {
    const d = this.devices.get(id);
    if (!d || d.readonly) return null;
    d.state = value;
    d.lastUpdate = new Date();
    this.publishMqtt(d, value);
    return d;
  }

  setThermostat(id: string, target: number): Device | null {
    const d = this.devices.get(id);
    if (!d || d.type !== "thermostat") return null;
    d.target = target;
    d.state = true;
    d.lastUpdate = new Date();
    this.publishMqtt(d, target);
    return d;
  }

  toggleRoom(room: RoomId, on: boolean): Device[] {
    const affected: Device[] = [];
    for (const d of this.devices.values()) {
      if (d.room === room && !d.readonly && d.type !== "lock" && d.type !== "camera") {
        d.state = on;
        d.lastUpdate = new Date();
        this.publishMqtt(d, on);
        affected.push(d);
      }
    }
    return affected;
  }

  /** Total current draw in watts */
  getTotalPowerW(): number {
    return Array.from(this.devices.values())
      .filter((d) => d.state === true || (typeof d.state === "number" && d.state > 0))
      .reduce((sum, d) => sum + d.powerW, 0);
  }

  getPowerByRoom(): Record<string, number> {
    const result: Record<string, number> = {};
    for (const d of this.devices.values()) {
      const active = d.state === true || (typeof d.state === "number" && d.state > 0);
      if (active) {
        result[d.room] = (result[d.room] ?? 0) + d.powerW;
      }
    }
    return result;
  }

  getEnvReadings(): EnvReading[] { return this.envReadings; }

  getEnvByRoom(room: RoomId): EnvReading | undefined {
    return this.envReadings.find((r) => r.room === room);
  }

  getAccessLog(limit = 20): AccessEvent[] {
    return this.accessLog.slice(0, limit);
  }

  addAccessEvent(event: Omit<AccessEvent, "id">): AccessEvent {
    const e: AccessEvent = { ...event, id: `acc-${Date.now()}` };
    this.accessLog.unshift(e);
    if (this.accessLog.length > 100) this.accessLog.pop();
    return e;
  }
}

export const deviceRegistry = new DeviceRegistrySingleton();
