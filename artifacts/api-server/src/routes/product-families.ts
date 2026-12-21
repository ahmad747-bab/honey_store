import { Router, type IRouter } from "express";
import {
  CreateAdminProductFamilyBody,
  CreateAdminProductFamilyResponse,
  GetAdminProductFamiliesResponse,
  SetAdminProductFamilyBody,
  SetAdminProductFamilyParams,
  SetAdminProductFamilyResponse,
  UpdateAdminProductFamilyBody,
  UpdateAdminProductFamilyParams,
  UpdateAdminProductFamilyResponse,
  type AdminProductFamilyAssignmentRequest,
  type AdminProductFamilyCreateRequest,
  type AdminProductFamilyUpdateRequest,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validatedBody, validateBody } from "../middlewares/validate-body";
import { AuthError } from "../lib/auth/errors";
import {
  createAdminProductFamily,
  getAdminProductFamilies,
  setAdminProductFamily,
  updateAdminProductFamily,
} from "../services/product-family-service";

const router: IRouter = Router();

function adminUserId(res: { locals: Record<string, unknown> }): string {
  return (res.locals.auth as AuthContext).userId;
}

router.get("/admin/product-families", authenticate, async (_req, res) => {
  const result = await getAdminProductFamilies(adminUserId(res));
  res.json(GetAdminProductFamiliesResponse.parse(result));
});

router.post(
  "/admin/product-families",
  authenticate,
  validateBody(CreateAdminProductFamilyBody.strict()),
  async (_req, res) => {
    const family = await createAdminProductFamily(
      adminUserId(res),
      validatedBody<AdminProductFamilyCreateRequest>(res),
    );
    res
      .status(201)
      .json(CreateAdminProductFamilyResponse.parse({ family }));
  },
);

router.patch(
  "/admin/product-families/:familyId",
  authenticate,
  validateBody(UpdateAdminProductFamilyBody.strict()),
  async (req, res) => {
    const params = UpdateAdminProductFamilyParams.safeParse(req.params);
    if (!params.success) {
      throw new AuthError(400, "INVALID_PRODUCT_FAMILY_ID", "Invalid product family ID.", "familyId");
    }
    const family = await updateAdminProductFamily(
      adminUserId(res),
      params.data.familyId,
      validatedBody<AdminProductFamilyUpdateRequest>(res),
    );
    res.json(UpdateAdminProductFamilyResponse.parse({ family }));
  },
);

router.put(
  "/admin/products/:productId/family",
  authenticate,
  validateBody(SetAdminProductFamilyBody.strict()),
  async (req, res) => {
    const params = SetAdminProductFamilyParams.safeParse(req.params);
    if (!params.success) {
      throw new AuthError(400, "INVALID_PRODUCT_ID", "Invalid product ID.", "productId");
    }
    const product = await setAdminProductFamily(
      adminUserId(res),
      params.data.productId,
      validatedBody<AdminProductFamilyAssignmentRequest>(res),
    );
    res.json(SetAdminProductFamilyResponse.parse({ product }));
  },
);

export default router;
