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

const router: IRouter = Router();

router.use(healthRouter);
router.use(conversationsRouter);
router.use(jarvisRouter);
router.use(jarvisExtendedRouter);
router.use(businessRouter);
router.use(agendaRouter);
router.use(agentHistoryRouter);
router.use(briefingRouter);
router.use(pluginsRouter);
router.use(smartHomeRouter);

export default router;
