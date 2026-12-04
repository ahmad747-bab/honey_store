import { Router, type IRouter, type Response } from "express";
import {
  AddCartItemBody,
  AddCartItemResponse,
  AddWishlistItemBody,
  AddWishlistItemResponse,
  GetCartResponse,
  GetWishlistResponse,
  MergeGuestCartBody,
  MergeGuestCartResponse,
  PreviewGuestCartBody,
  PreviewGuestCartResponse,
  RemoveCartItemQueryParams,
  RemoveWishlistItemQueryParams,
  UpdateCartItemBody,
  UpdateCartItemResponse,
} from "@workspace/api-zod";
import type { GuestCartLineRequest } from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validatedBody, validateBody } from "../middlewares/validate-body";
import { getCurrentUser } from "../services/auth-service";
import {
  addUserCartItem,
  addUserWishlistItem,
  CommerceActionError,
  getUserCart,
  getUserWishlist,
  mergeGuestCart,
  previewGuestCart,
  removeUserCartItem,
  removeUserWishlistItem,
  updateUserCartItem,
} from "../services/commerce-service";

const router: IRouter = Router();

function sendCommerceError(
  res: Response,
  error: unknown,
) {
  if (!(error instanceof CommerceActionError)) throw error;
  res.status(error.status).json({
    code: error.code,
    message: error.message,
    field: null,
  });
}

function authUserId(res: { locals: Record<string, unknown> }): string {
  return (res.locals.auth as AuthContext).userId;
}

router.get("/cart", authenticate, async (_req, res) => {
  const { user } = await getCurrentUser(authUserId(res));
  const result = await getUserCart(user.id, user.professionalAccess);
  res.json(GetCartResponse.parse(result));
});

router.post(
  "/cart/preview",
  validateBody(PreviewGuestCartBody),
  async (_req, res) => {
    try {
      const body = validatedBody<{ items: GuestCartLineRequest[] }>(res);
      const result = await previewGuestCart(body.items);
      res.json(PreviewGuestCartResponse.parse(result));
    } catch (error) {
      sendCommerceError(res, error);
    }
  },
);

router.post(
  "/cart/items",
  authenticate,
  validateBody(AddCartItemBody),
  async (_req, res) => {
    const userId = authUserId(res);
    const { user } = await getCurrentUser(userId);
    try {
      const body =
        validatedBody<{ productId: string; quantity: number }>(res);
      const result = await addUserCartItem(
        userId,
        body.productId,
        body.quantity,
        user.professionalAccess,
      );
      res.json(AddCartItemResponse.parse(result));
    } catch (error) {
      sendCommerceError(res, error);
    }
  },
);

router.patch(
  "/cart/items",
  authenticate,
  validateBody(UpdateCartItemBody),
  async (_req, res) => {
    const userId = authUserId(res);
    const { user } = await getCurrentUser(userId);
    try {
      const body = validatedBody<{
        productId: string;
        quantity: number;
        acceptPriceChange: boolean;
      }>(res);
      const result = await updateUserCartItem(
        userId,
        body.productId,
        body.quantity,
        user.professionalAccess,
        body.acceptPriceChange,
      );
      res.json(UpdateCartItemResponse.parse(result));
    } catch (error) {
      sendCommerceError(res, error);
    }
  },
);

router.post(
  "/cart/merge",
  authenticate,
  validateBody(MergeGuestCartBody),
  async (_req, res) => {
    const userId = authUserId(res);
    const { user } = await getCurrentUser(userId);
    try {
      const body = validatedBody<{
        items: GuestCartLineRequest[];
        mergeId: string;
      }>(res);
      const result = await mergeGuestCart(
        userId,
        body.mergeId,
        body.items,
        user.professionalAccess,
      );
      res.json(MergeGuestCartResponse.parse(result));
    } catch (error) {
      sendCommerceError(res, error);
    }
  },
);

router.delete("/cart/items", authenticate, async (req, res) => {
  const parsed = RemoveCartItemQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid product ID.",
      field: parsed.error.issues[0]?.path.map(String).join(".") || null,
    });
    return;
  }
  await removeUserCartItem(authUserId(res), parsed.data.productId);
  res.status(204).end();
});

router.get("/wishlist", authenticate, async (_req, res) => {
  const result = await getUserWishlist(authUserId(res));
  res.json(GetWishlistResponse.parse(result));
});

router.post(
  "/wishlist/items",
  authenticate,
  validateBody(AddWishlistItemBody),
  async (_req, res) => {
    const userId = authUserId(res);
    const { productId } = validatedBody<{ productId: string }>(res);
    try {
      const result = await addUserWishlistItem(userId, productId);
      res.json(AddWishlistItemResponse.parse(result));
    } catch (error) {
      sendCommerceError(res, error);
    }
  },
);

router.delete("/wishlist/items", authenticate, async (req, res) => {
  const parsed = RemoveWishlistItemQueryParams.safeParse(req.query);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid product ID.",
      field: parsed.error.issues[0]?.path.map(String).join(".") || null,
    });
    return;
  }
  await removeUserWishlistItem(authUserId(res), parsed.data.productId);
  res.status(204).end();
});

export default router;
