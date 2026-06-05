import { Router, type IRouter } from "express";
import healthRouter from "./health";
import conversationsRouter from "./conversations";
import jarvisRouter from "./jarvis";
import jarvisExtendedRouter from "./jarvis-extended";
import businessRouter from "./business";

const router: IRouter = Router();

router.use(healthRouter);
router.use(conversationsRouter);
router.use(jarvisRouter);
router.use(jarvisExtendedRouter);
router.use(businessRouter);

export default router;
