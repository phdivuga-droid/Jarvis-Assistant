import { Router } from "express";
import { deviceRegistry, type RoomId } from "../lib/device-registry.js";

const router = Router();

// ─── List all devices ─────────────────────────────────────────────────────────
router.get("/home/devices", (_req, res) => {
  res.json({ devices: deviceRegistry.getAll(), total: deviceRegistry.getAll().length });
});

// ─── List devices by room ─────────────────────────────────────────────────────
router.get("/home/devices/:room", (req, res) => {
  const room = req.params.room as RoomId;
  res.json({ devices: deviceRegistry.getByRoom(room) });
});

// ─── Toggle a device ─────────────────────────────────────────────────────────
router.post("/home/devices/:id/toggle", (req, res) => {
  const device = deviceRegistry.toggle(req.params.id);
  if (!device) { res.status(404).json({ error: "Device not found or read-only" }); return; }
  res.json({ ok: true, device });
});

// ─── Set device state ────────────────────────────────────────────────────────
router.post("/home/devices/:id/state", (req, res) => {
  const { value } = req.body ?? {};
  if (value === undefined) { res.status(400).json({ error: "value required" }); return; }
  const device = deviceRegistry.setState(req.params.id, value);
  if (!device) { res.status(404).json({ error: "Device not found or read-only" }); return; }
  res.json({ ok: true, device });
});

// ─── Set thermostat target ───────────────────────────────────────────────────
router.post("/home/devices/:id/thermostat", (req, res) => {
  const { target } = req.body ?? {};
  if (target === undefined) { res.status(400).json({ error: "target temperature required" }); return; }
  const device = deviceRegistry.setThermostat(req.params.id, Number(target));
  if (!device) { res.status(404).json({ error: "Not a thermostat" }); return; }
  res.json({ ok: true, device });
});

// ─── Room-wide control ───────────────────────────────────────────────────────
router.post("/home/rooms/:room/toggle", (req, res) => {
  const { on } = req.body ?? {};
  const affected = deviceRegistry.toggleRoom(req.params.room as RoomId, Boolean(on));
  res.json({ ok: true, affected: affected.length, devices: affected });
});

// ─── Whole-home scene control ────────────────────────────────────────────────
router.post("/home/all/toggle", (req, res) => {
  const { on } = req.body ?? {};
  const rooms: RoomId[] = ["sala", "escritorio", "quarto", "cozinha", "garagem"];
  const devices = rooms.flatMap((room) =>
    deviceRegistry.toggleRoom(room, Boolean(on)),
  );
  res.json({ ok: true, on: Boolean(on), affected: devices.length, devices });
});

// ─── Energy monitoring ───────────────────────────────────────────────────────
router.get("/home/energy", (req, res) => {
  const totalW  = deviceRegistry.getTotalPowerW();
  const byRoom  = deviceRegistry.getPowerByRoom();
  const today   = +(totalW * 12 / 1000).toFixed(2);   // rough 12h estimate kWh
  const monthly = +(today * 30).toFixed(1);
  const costBRL = +(monthly * 0.95).toFixed(2);        // ~R$ 0.95/kWh tariff

  res.json({
    totalW,
    todayKwh: today,
    monthlyKwh: monthly,
    estimatedCostBRL: costBRL,
    byRoom,
    timestamp: new Date().toISOString(),
  });
});

// ─── Environmental sensors ───────────────────────────────────────────────────
router.get("/home/environment", (_req, res) => {
  const readings = deviceRegistry.getEnvReadings();
  const avg = (key: keyof typeof readings[0]) => {
    const nums = readings.map((r) => r[key] as number).filter((v) => typeof v === "number");
    return nums.length ? +(nums.reduce((a, b) => a + b, 0) / nums.length).toFixed(1) : null;
  };
  res.json({
    readings,
    average: { tempC: avg("tempC"), humidity: avg("humidity") },
    timestamp: new Date().toISOString(),
  });
});

// ─── Security / Access log ────────────────────────────────────────────────────
router.get("/home/security/log", (_req, res) => {
  res.json({ events: deviceRegistry.getAccessLog(20) });
});

router.post("/home/security/access", (req, res) => {
  const { user = "Senhor", method = "voice", point = "Entrada Principal", granted = true } = req.body ?? {};
  const event = deviceRegistry.addAccessEvent({
    timestamp: new Date(),
    user: String(user),
    method,
    point: String(point),
    granted: Boolean(granted),
  });
  res.json({ ok: true, event });
});

// ─── Home status summary (polled by HUD every ~5s) ──────────────────────────
router.get("/home/status", (_req, res) => {
  const all     = deviceRegistry.getAll();
  const active  = all.filter((d) => d.state === true || (typeof d.state === "number" && d.state > 0));
  const totalW  = deviceRegistry.getTotalPowerW();
  const env     = deviceRegistry.getEnvReadings();
  const avgTemp = +(env.reduce((a, b) => a + b.tempC, 0) / env.length).toFixed(1);
  const maxCo2  = Math.max(...env.filter((r) => r.co2 !== undefined).map((r) => r.co2 as number));
  const securityOk = !deviceRegistry.getAccessLog(5).some((e) => !e.granted);

  res.json({
    totalDevices: all.length,
    activeDevices: active.length,
    totalW,
    avgTempC: avgTemp,
    maxCo2,
    securityOk,
    alarmeAtivo: all.find((d) => d.id === "seg-alarme")?.state ?? false,
    portaoFechado: all.find((d) => d.id === "garagem-portao")?.state ?? true,
    timestamp: new Date().toISOString(),
  });
});

export default router;
