import { Router, type IRouter, type NextFunction, type Request, type Response } from "express";
import {
  clearOwnerAuthCookie,
  isOwnerAuthenticated,
  issueOwnerAuthCookie,
  ownerPasswordConfigured,
  verifyOwnerPassword,
} from "../lib/security";

const router: IRouter = Router();
const LOGIN_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_MAX_ATTEMPTS = 5;
type AttemptBucket = { count: number; resetAt: number };
const failedAttempts = new Map<string, AttemptBucket>();

function attemptKey(req: Request): string {
  return req.ip || "unknown";
}

function loginAttemptLimit(req: Request, res: Response, next: NextFunction): void {
  const key = attemptKey(req);
  const bucket = failedAttempts.get(key);
  const now = Date.now();
  if (bucket && bucket.resetAt > now && bucket.count >= LOGIN_MAX_ATTEMPTS) {
    res.setHeader("Retry-After", Math.ceil((bucket.resetAt - now) / 1000));
    res.status(429).json({ error: "Muitas tentativas. Aguarde antes de tentar novamente." });
    return;
  }
  if (bucket && bucket.resetAt <= now) failedAttempts.delete(key);
  next();
}

function recordFailedAttempt(req: Request): void {
  const key = attemptKey(req);
  const now = Date.now();
  const previous = failedAttempts.get(key);
  const bucket = !previous || previous.resetAt <= now
    ? { count: 0, resetAt: now + LOGIN_WINDOW_MS }
    : previous;
  bucket.count += 1;
  failedAttempts.set(key, bucket);
  if (failedAttempts.size > 5_000) {
    for (const [entryKey, entry] of failedAttempts) {
      if (entry.resetAt <= now) failedAttempts.delete(entryKey);
    }
  }
}

router.get("/session", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  res.json({
    configured: ownerPasswordConfigured(),
    authenticated: isOwnerAuthenticated(req),
  });
});

router.post("/login", loginAttemptLimit, (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  if (!ownerPasswordConfigured()) {
    res.status(503).json({
      code: "auth_not_configured",
      error: "Configure JARVIS_OWNER_PASSWORD nos Secrets do servidor.",
    });
    return;
  }

  const password = req.body?.password;
  if (typeof password !== "string" || password.length === 0 || password.length > 256) {
    res.status(400).json({ error: "Informe a senha de acesso." });
    return;
  }
  if (!verifyOwnerPassword(password)) {
    recordFailedAttempt(req);
    res.status(401).json({ error: "Credencial inválida." });
    return;
  }

  failedAttempts.delete(attemptKey(req));
  issueOwnerAuthCookie(req, res);
  res.json({ ok: true });
});

router.post("/logout", (req, res) => {
  res.setHeader("Cache-Control", "no-store");
  clearOwnerAuthCookie(res);
  res.json({ ok: true });
});

export default router;
