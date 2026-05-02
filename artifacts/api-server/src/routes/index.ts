import { Router, type IRouter } from "express";
import healthRouter from "./health";
import conversationsRouter from "./conversations";
import jarvisRouter from "./jarvis";
import jarvisExtendedRouter from "./jarvis-extended";

const router: IRouter = Router();

router.use(healthRouter);
router.use(conversationsRouter);
router.use(jarvisRouter);
router.use(jarvisExtendedRouter);

export default router;
