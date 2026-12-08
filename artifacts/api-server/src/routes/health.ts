import { Router, type IRouter } from "express";
import { HealthCheckResponse } from "@workspace/api-zod";
import { pool } from "@workspace/db";

const router: IRouter = Router();

// O Render exige resposta em até 5 s. O probe do banco fica bem abaixo disso.
const DB_TIMEOUT_MS = Number(process.env.HEALTH_DB_TIMEOUT_MS ?? 1500);
const CACHE_MS = Number(process.env.HEALTH_CACHE_MS ?? 2000);

type DbProbe = { up: boolean; latencyMs: number | null; error?: string };

let cache: { at: number; probe: DbProbe } | null = null;
let inFlight: Promise<DbProbe> | null = null;

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(fallback), ms);
    timer.unref?.();
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      () => {
        clearTimeout(timer);
        resolve(fallback);
      },
    );
  });
}

async function probeDatabase(): Promise<DbProbe> {
  const startedAt = Date.now();
  try {
    // O withTimeout cobre tanto a espera por um cliente livre no pool quanto a
    // consulta em si, que de outro modo ficaria sem limite.
    await pool.query("SELECT 1");
    return { up: true, latencyMs: Date.now() - startedAt };
  } catch (error) {
    return {
      up: false,
      latencyMs: null,
      error: error instanceof Error ? error.message : String(error),
    };
  }
}

async function getProbe(): Promise<DbProbe> {
  const now = Date.now();
  if (cache && now - cache.at < CACHE_MS) return cache.probe;

  if (!inFlight) {
    inFlight = withTimeout(probeDatabase(), DB_TIMEOUT_MS + 500, {
      up: false,
      latencyMs: null,
      error: "timeout",
    })
      .then((probe) => {
        cache = { at: Date.now(), probe };
        return probe;
      })
      .finally(() => {
        inFlight = null;
      });
  }

  return inFlight;
}

router.get("/healthz", async (req, res) => {
  const probe = await getProbe();

  res.set("Cache-Control", "no-store");

  if (!probe.up) {
    // A mensagem do driver pode citar usuário ou host do banco; ela fica no log.
    req.log.error({ err: probe.error }, "Health check: PostgreSQL indisponível");
    res.status(503).json({
      ...HealthCheckResponse.parse({ status: "error" }),
      status: "error",
      database: "down",
    });
    return;
  }

  res.status(200).json({
    ...HealthCheckResponse.parse({ status: "ok" }),
    status: "ok",
    database: "up",
    databaseLatencyMs: probe.latencyMs,
    uptimeSeconds: Math.round(process.uptime()),
  });
});

export default router;
