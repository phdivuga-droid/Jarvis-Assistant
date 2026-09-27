import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { isIP } from "node:net";
import { lookup } from "node:dns/promises";
import type {
  NextFunction,
  Request,
  RequestHandler,
  Response as ExpressResponse,
} from "express";

const SESSION_COOKIE = "jarvis.sid";
const SESSION_TTL_MS = 1000 * 60 * 60 * 24 * 30;
const MAX_REDIRECTS = 3;

const privateIpv4Ranges = [
  ["10.0.0.0", "10.255.255.255"],
  ["100.64.0.0", "100.127.255.255"],
  ["127.0.0.0", "127.255.255.255"],
  ["169.254.0.0", "169.254.255.255"],
  ["172.16.0.0", "172.31.255.255"],
  ["192.0.0.0", "192.0.0.255"],
  ["192.168.0.0", "192.168.255.255"],
  ["198.18.0.0", "198.19.255.255"],
  ["224.0.0.0", "255.255.255.255"],
] as const;

declare global {
  namespace Express {
    interface Request {
      jarvisSessionId?: string;
    }
  }
}

function getSessionSecret(): string {
  const secret = process.env.SESSION_SECRET?.trim();
  if (secret) return secret;

  if (process.env.NODE_ENV === "production") {
    throw new Error("SESSION_SECRET must be configured in production");
  }

  // Development remains usable, but sessions are invalidated on restart.
  return randomBytes(32).toString("hex");
}

const sessionSecret = getSessionSecret();

function sign(value: string): string {
  return createHmac("sha256", sessionSecret).update(value).digest("base64url");
}

function encodeSession(id: string, issuedAt: number): string {
  const value = `${id}.${issuedAt}`;
  return `${value}.${sign(value)}`;
}

function decodeSession(value: string | undefined): string | null {
  if (!value) return null;
  const parts = value.split(".");
  if (parts.length !== 3) return null;
  const [id, issuedAtText, signature] = parts;
  const issuedAt = Number(issuedAtText);
  if (!id || !Number.isFinite(issuedAt) || Date.now() - issuedAt > SESSION_TTL_MS) {
    return null;
  }

  const expected = sign(`${id}.${issuedAtText}`);
  const providedBuffer = Buffer.from(signature);
  const expectedBuffer = Buffer.from(expected);
  if (
    providedBuffer.length !== expectedBuffer.length ||
    !timingSafeEqual(providedBuffer, expectedBuffer)
  ) {
    return null;
  }
  return id;
}

function newSession(): { id: string; value: string } {
  const id = randomBytes(24).toString("base64url");
  const issuedAt = Date.now();
  return { id, value: encodeSession(id, issuedAt) };
}

export function sessionMiddleware(req: Request, res: ExpressResponse, next: NextFunction): void {
  const cookies = req.headers.cookie
    ?.split(";")
    .map((part) => part.trim().split("="))
    .reduce<Record<string, string>>((all, [key, ...value]) => {
      if (key) all[key] = decodeURIComponent(value.join("="));
      return all;
    }, {});

  const existing = decodeSession(cookies?.[SESSION_COOKIE]);
  const session = existing ? { id: existing, value: undefined } : newSession();
  req.jarvisSessionId = session.id;

  if (session.value) {
    res.cookie(SESSION_COOKIE, session.value, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_TTL_MS,
    });
  }

  next();
}

function allowedOrigins(): Set<string> {
  const values = [
    process.env.APP_ORIGIN,
    process.env.REPLIT_DEV_DOMAIN && `https://${process.env.REPLIT_DEV_DOMAIN}`,
    process.env.REPLIT_DOMAINS?.split(",")[0] &&
      `https://${process.env.REPLIT_DOMAINS.split(",")[0]}`,
  ].filter((value): value is string => Boolean(value));

  if (process.env.NODE_ENV !== "production") {
    values.push("http://localhost:5173", "http://127.0.0.1:5173");
  }
  return new Set(values.map((value) => value.replace(/\/$/, "")));
}

export function isAllowedOrigin(origin: string | undefined): boolean {
  if (!origin) return true;
  return allowedOrigins().has(origin.replace(/\/$/, ""));
}

export function csrfProtection(req: Request, res: ExpressResponse, next: NextFunction): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  const origin = req.get("origin");
  if (!isAllowedOrigin(origin)) {
    res.status(403).json({ error: "Origem não autorizada." });
    return;
  }
  next();
}

type Bucket = { startedAt: number; count: number };
const buckets = new Map<string, Bucket>();

export function rateLimit(options: {
  windowMs: number;
  max: number;
  keyPrefix: string;
}): RequestHandler {
  return (req, res, next) => {
    const now = Date.now();
    const key = `${options.keyPrefix}:${req.jarvisSessionId ?? req.ip}`;
    const current = buckets.get(key);
    const bucket =
      !current || now - current.startedAt >= options.windowMs
        ? { startedAt: now, count: 0 }
        : current;

    bucket.count += 1;
    buckets.set(key, bucket);
    if (buckets.size > 10_000) {
      for (const [entryKey, entry] of buckets) {
        if (now - entry.startedAt >= options.windowMs) buckets.delete(entryKey);
      }
    }

    res.setHeader("X-RateLimit-Limit", options.max);
    res.setHeader("X-RateLimit-Remaining", Math.max(0, options.max - bucket.count));
    if (bucket.count > options.max) {
      res.setHeader("Retry-After", Math.ceil((options.windowMs - (now - bucket.startedAt)) / 1000));
      res.status(429).json({ error: "Muitas solicitações. Aguarde alguns segundos." });
      return;
    }
    next();
  };
}

export function applySecurityHeaders(
  _req: Request,
  res: ExpressResponse,
  next: NextFunction,
): void {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("X-Frame-Options", "DENY");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("Permissions-Policy", "camera=(self), microphone=(self), geolocation=()");
  res.setHeader("Cross-Origin-Opener-Policy", "same-origin");
  res.setHeader("Cross-Origin-Resource-Policy", "same-origin");
  if (process.env.NODE_ENV === "production") {
    res.setHeader("Strict-Transport-Security", "max-age=31536000; includeSubDomains");
  }
  next();
}

function ipv4ToNumber(ip: string): number {
  return ip.split(".").reduce((value, part) => (value << 8) + Number(part), 0) >>> 0;
}

function ipv4InRange(ip: string, start: string, end: string): boolean {
  const value = ipv4ToNumber(ip);
  return value >= ipv4ToNumber(start) && value <= ipv4ToNumber(end);
}

function isBlockedIp(ip: string): boolean {
  if (isIP(ip) === 4) {
    return privateIpv4Ranges.some(([start, end]) => ipv4InRange(ip, start, end));
  }
  const normalized = ip.toLowerCase();
  return (
    normalized === "::1" ||
    normalized.startsWith("fc") ||
    normalized.startsWith("fd") ||
    normalized.startsWith("fe8") ||
    normalized.startsWith("fe9") ||
    normalized.startsWith("fea") ||
    normalized.startsWith("feb") ||
    normalized.startsWith("::ffff:127.") ||
    normalized.startsWith("::ffff:10.") ||
    normalized.startsWith("::ffff:192.168.")
  );
}

function isBlockedHostname(hostname: string): boolean {
  const host = hostname.toLowerCase().replace(/\.$/, "");
  return (
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host === "metadata.google.internal" ||
    host === "metadata.google.com" ||
    host === "instance-data.ec2.internal" ||
    host.endsWith(".internal") ||
    host.endsWith(".local")
  );
}

export async function assertSafeExternalUrl(input: string): Promise<URL> {
  let url: URL;
  try {
    url = new URL(input);
  } catch {
    throw new Error("URL inválida");
  }
  if (!["http:", "https:"].includes(url.protocol)) {
    throw new Error("Apenas URLs http/https são suportadas");
  }
  if (url.username || url.password || isBlockedHostname(url.hostname)) {
    throw new Error("Destino externo não permitido");
  }

  const addresses = isIP(url.hostname)
    ? [url.hostname]
    : (await lookup(url.hostname, { all: true, verbatim: true })).map((entry) => entry.address);
  if (!addresses.length || addresses.some(isBlockedIp)) {
    throw new Error("Destino externo não permitido");
  }
  return url;
}

export async function safeExternalFetch(
  input: string,
  init: RequestInit & { maxRedirects?: number } = {},
): Promise<globalThis.Response> {
  let url = await assertSafeExternalUrl(input);
  const maxRedirects = Math.min(init.maxRedirects ?? MAX_REDIRECTS, MAX_REDIRECTS);
  const { maxRedirects: _ignored, ...requestInit } = init;

  for (let redirects = 0; redirects <= maxRedirects; redirects += 1) {
    const response = await fetch(url, { ...requestInit, redirect: "manual" });
    if (![301, 302, 303, 307, 308].includes(response.status)) return response;
    const location = response.headers.get("location");
    if (!location || redirects === maxRedirects) throw new Error("Redirecionamento externo não permitido");
    url = await assertSafeExternalUrl(new URL(location, url).toString());
  }
  throw new Error("Redirecionamento externo não permitido");
}