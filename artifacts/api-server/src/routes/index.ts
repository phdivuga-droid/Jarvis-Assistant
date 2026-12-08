import { Router, type IRouter } from "express";
import healthRouter from "./health";
import conversationsRouter from "./conversations";
import jarvisRouter from "./jarvis";
import jarvisExtendedRouter from "./jarvis-extended";
import businessRouter from "./business";
import agendaRouter from "./agenda";
import agentHistoryRouter from "./agent-history";
import briefingRouter from "./briefing";
import pluginsRouter from "./plugins";
import smartHomeRouter from "./smart-home";
import manusRouter from "./manus";
import authRouter from "./auth";
import fishAgentRouter from "./fish-agent";
import { requireApiAuthentication } from "../lib/security";

const router: IRouter = Router();

router.use(healthRouter);
router.use("/auth", authRouter);
router.use(requireApiAuthentication);
router.use(conversationsRouter);
router.use(jarvisRouter);
router.use(jarvisExtendedRouter);
router.use(fishAgentRouter);
router.use(businessRouter);
router.use(agendaRouter);
router.use(agentHistoryRouter);
router.use(briefingRouter);
router.use(pluginsRouter);
router.use(smartHomeRouter);
router.use(manusRouter);

export default router;
