import { Router, type IRouter } from "express";
import authRouter from "./auth";
import catalogRouter from "./catalog";
import healthRouter from "./health";

const router: IRouter = Router();

router.use(healthRouter);
router.use(catalogRouter);
router.use(authRouter);

export default router;
