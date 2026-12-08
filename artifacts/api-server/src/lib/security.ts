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

/**
 * Em produção o frontend é servido pelo próprio Express. Nesse caso a origem
 * do POST é o host da requisição, que pode variar (domínio da Railway/Render
 * ou domínio personalizado). Comparar com o host evita exigir APP_ORIGIN fixo.
 */
export function isSameHostOrigin(req: Request): boolean {
  const origin = req.get("origin");
  const host = req.get("host");
  if (!origin || !host) return false;
  try {
    return new URL(origin).host === host;
  } catch {
    return false;
  }
}

export function csrfProtection(req: Request, res: ExpressResponse, next: NextFunction): void {
  if (["GET", "HEAD", "OPTIONS"].includes(req.method)) {
    next();
    return;
  }

  const origin = req.get("origin");
  if (!isAllowedOrigin(origin) && !isSameHostOrigin(req)) {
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


const OWNER_AUTH_COOKIE = "jarvis.auth";
const OWNER_AUTH_TTL_MS = 12 * 60 * 60 * 1000;
const OWNER_PASSWORD_MIN_CHARS = 16;
const AGENT_TOKEN_MIN_CHARS = 32;

function readCookie(req: Request, name: string): string | undefined {
  const header = req.headers.cookie;
  if (!header) return undefined;
  for (const part of header.split(";")) {
    const separator = part.indexOf("=");
    if (separator < 0 || part.slice(0, separator).trim() !== name) continue;
    try {
      return decodeURIComponent(part.slice(separator + 1).trim());
    } catch {
      return undefined;
    }
  }
  return undefined;
}

function constantTimeSecretEqual(actual: string, expected: string): boolean {
  const actualDigest = createHmac("sha256", sessionSecret).update(actual).digest();
  const expectedDigest = createHmac("sha256", sessionSecret).update(expected).digest();
  return timingSafeEqual(actualDigest, expectedDigest);
}

function ownerAuthSignature(sessionId: string, issuedAt: string): string {
  const password = process.env.JARVIS_OWNER_PASSWORD ?? "";
  return createHmac("sha256", sessionSecret)
    .update(`owner:${password}:${sessionId}:${issuedAt}`)
    .digest("base64url");
}

export function ownerPasswordConfigured(): boolean {
  return Array.from(process.env.JARVIS_OWNER_PASSWORD ?? "").length >= OWNER_PASSWORD_MIN_CHARS;
}

export function verifyOwnerPassword(candidate: string): boolean {
  const expected = process.env.JARVIS_OWNER_PASSWORD;
  return Boolean(
    expected &&
      ownerPasswordConfigured() &&
      constantTimeSecretEqual(candidate, expected),
  );
}

export function issueOwnerAuthCookie(req: Request, res: ExpressResponse): void {
  const sessionId = req.jarvisSessionId;
  if (!sessionId) throw new Error("Sessão indisponível");
  const issuedAt = String(Date.now());
  const value = `${issuedAt}.${ownerAuthSignature(sessionId, issuedAt)}`;
  res.cookie(OWNER_AUTH_COOKIE, value, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api",
    maxAge: OWNER_AUTH_TTL_MS,
  });
}

export function clearOwnerAuthCookie(res: ExpressResponse): void {
  res.clearCookie(OWNER_AUTH_COOKIE, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/api",
  });
}

export function isOwnerAuthenticated(req: Request): boolean {
  const sessionId = req.jarvisSessionId;
  const cookie = readCookie(req, OWNER_AUTH_COOKIE);
  if (!sessionId || !cookie || !ownerPasswordConfigured()) return false;
  const separator = cookie.indexOf(".");
  if (separator < 1) return false;
  const issuedAt = cookie.slice(0, separator);
  const timestamp = Number(issuedAt);
  if (!Number.isFinite(timestamp) || timestamp > Date.now() + 30_000) return false;
  if (Date.now() - timestamp > OWNER_AUTH_TTL_MS) return false;
  const provided = cookie.slice(separator + 1);
  const expected = ownerAuthSignature(sessionId, issuedAt);
  return constantTimeSecretEqual(provided, expected);
}

export function agentTokenConfigured(): boolean {
  return Array.from(process.env.JARVIS_AGENT_TOKEN ?? "").length >= AGENT_TOKEN_MIN_CHARS;
}

export function isAgentAuthenticated(req: Request): boolean {
  const expected = process.env.JARVIS_AGENT_TOKEN;
  const authorization = req.get("authorization") ?? "";
  const match = /^Bearer\s+(.+)$/i.exec(authorization);
  return Boolean(
    expected &&
      agentTokenConfigured() &&
      match &&
      constantTimeSecretEqual(match[1]!.trim(), expected),
  );
}

export function requireApiAuthentication(
  req: Request,
  res: ExpressResponse,
  next: NextFunction,
): void {
  res.setHeader("Cache-Control", "no-store");
  if (req.path === "/command" || req.path === "/agent/heartbeat") {
    if (!agentTokenConfigured()) {
      res.status(503).json({
        code: "agent_auth_not_configured",
        error: "Configure JARVIS_AGENT_TOKEN para habilitar o agente local.",
      });
      return;
    }
    if (!isAgentAuthenticated(req)) {
      res.status(401).json({ code: "agent_unauthorized", error: "Agente não autenticado." });
      return;
    }
    next();
    return;
  }

  if (!ownerPasswordConfigured()) {
    res.status(503).json({
      code: "auth_not_configured",
      error: "Autenticação do proprietário ainda não foi configurada.",
    });
    return;
  }
  if (!isOwnerAuthenticated(req)) {
    res.status(401).json({ code: "auth_required", error: "Autenticação necessária." });
    return;
  }
  next();
}


export async function readResponseTextLimited(
  response: globalThis.Response,
  maxBytes: number,
): Promise<string> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error("Limite de resposta inválido");
  }
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new Error("Resposta externa excede o limite permitido");
  }
  if (!response.body) return "";

  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let totalBytes = 0;
  let text = "";
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error("Resposta externa excede o limite permitido");
      }
      text += decoder.decode(value, { stream: true });
    }
    return text + decoder.decode();
  } finally {
    reader.releaseLock();
  }
}

export async function readResponseBytesLimited(
  response: globalThis.Response,
  maxBytes: number,
): Promise<Buffer> {
  if (!Number.isSafeInteger(maxBytes) || maxBytes < 1) {
    throw new Error("Limite de resposta inválido");
  }
  const declaredLength = Number(response.headers.get("content-length"));
  if (Number.isFinite(declaredLength) && declaredLength > maxBytes) {
    throw new Error("Resposta externa excede o limite permitido");
  }
  if (!response.body) return Buffer.alloc(0);

  const reader = response.body.getReader();
  const chunks: Buffer[] = [];
  let totalBytes = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > maxBytes) {
        await reader.cancel().catch(() => undefined);
        throw new Error("Resposta externa excede o limite permitido");
      }
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks, totalBytes);
  } finally {
    reader.releaseLock();
  }
}
