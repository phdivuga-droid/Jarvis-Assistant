import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
import path from "node:path";
import { existsSync } from "node:fs";
import router from "./routes";
import { logger } from "./lib/logger";
import {
  applySecurityHeaders,
  csrfProtection,
  isAllowedOrigin,
  rateLimit,
  sessionMiddleware,
} from "./lib/security";

const app: Express = express();

// Railway, Render e outros proxies enviam o protocolo real em
// X-Forwarded-Proto. Sem isso, cookies "secure" e a origem do CSRF ficam
// incorretos atrás do proxy HTTPS.
app.set("trust proxy", 1);

app.use(
  pinoHttp({
    logger,
    serializers: {
      req(req) {
        return {
          id: req.id,
          method: req.method,
          url: req.url?.split("?")[0],
        };
      },
      res(res) {
        return {
          statusCode: res.statusCode,
        };
      },
    },
  }),
);
app.use(applySecurityHeaders);
app.use(
  cors({
    credentials: true,
    origin(origin, callback) {
      callback(null, !origin || isAllowedOrigin(origin));
    },
  }),
);
app.use(sessionMiddleware);
app.use(csrfProtection);
app.use(rateLimit({ windowMs: 60_000, max: 120, keyPrefix: "api" }));
app.use(express.json({ limit: "1mb" }));
app.use(express.urlencoded({ extended: true, limit: "32kb" }));

app.use("/api", router);

// Respostas desconhecidas da API nunca devem cair no index.html do SPA.
app.use("/api", (_req, res) => {
  res.status(404).json({ error: "Rota da API não encontrada." });
});

// Em produção o mesmo processo Express serve o painel compilado pelo Vite.
// Isso mantém frontend e API na mesma origem, condição necessária para os
// cookies de sessão e para o CSRF baseado em Origin.
const frontendDist = path.resolve(
  process.env.FRONTEND_DIST?.trim() ||
    path.join(process.cwd(), "artifacts/jarvis/dist/public"),
);
const frontendIndex = path.join(frontendDist, "index.html");
const serveFrontend =
  process.env.SERVE_FRONTEND !== "false" && existsSync(frontendIndex);

if (serveFrontend) {
  app.use(express.static(frontendDist, { index: false, maxAge: "1h" }));
  app.use((req, res, next) => {
    if (req.method !== "GET" && req.method !== "HEAD") return next();
    if (!req.accepts("html")) return next();
    res.sendFile(frontendIndex, (err) => {
      if (err) next(err);
    });
  });
}

app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  req.log.error({ err }, "Unhandled request error");
  if (res.headersSent) return;
  res.status(500).json({ error: "Falha interna do sistema." });
});

export default app;
