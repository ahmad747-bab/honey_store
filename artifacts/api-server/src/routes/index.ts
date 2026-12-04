import { Router, type IRouter } from "express";
import authRouter from "./auth";
import catalogRouter from "./catalog";
import commerceRouter from "./commerce";
import healthRouter from "./health";

const router: IRouter = Router();

router.use(healthRouter);
router.use(catalogRouter);
router.use(commerceRouter);
router.use(authRouter);

export default router;
