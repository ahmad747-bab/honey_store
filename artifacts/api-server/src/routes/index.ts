import { Router, type IRouter } from "express";
import authRouter from "./auth";
import catalogRouter from "./catalog";
import checkoutRouter from "./checkout";
import commerceRouter from "./commerce";
import healthRouter from "./health";
import searchRouter from "./search";
import accountRouter from "./account";
import pharmacistLicenseRouter from "./pharmacist-license";
import trackingRouter from "./tracking";
import quotationsRouter from "./quotations";
import supportRouter from "./support";
import productFamiliesRouter from "./product-families";

const router: IRouter = Router();

router.use(healthRouter);
router.use(catalogRouter);
router.use(searchRouter);
router.use(commerceRouter);
router.use(checkoutRouter);
router.use(authRouter);
router.use(accountRouter);
router.use(pharmacistLicenseRouter);
router.use(trackingRouter);
router.use(quotationsRouter);
router.use(supportRouter);
router.use(productFamiliesRouter);

export default router;
