import express, { type Express } from "express";
import cors from "cors";
import pinoHttp from "pino-http";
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

app.use((err: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  req.log.error({ err }, "Unhandled request error");
  if (res.headersSent) return;
  res.status(500).json({ error: "Falha interna do sistema." });
});

export default app;
