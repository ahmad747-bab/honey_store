import { Router, type IRouter, type Response } from "express";
import {
  ListRecentSearchesResponse,
  RemoveRecentSearchParams,
  SaveRecentSearchBody,
  SaveRecentSearchResponse,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { validatedBody, validateBody } from "../middlewares/validate-body";
import {
  clearUserRecentSearches,
  listUserRecentSearches,
  removeUserRecentSearch,
  saveUserRecentSearch,
  SearchHistoryError,
} from "../services/search-history-service";

const router: IRouter = Router();

function authUserId(res: { locals: Record<string, unknown> }): string {
  return (res.locals.auth as AuthContext).userId;
}

function sendSearchHistoryError(res: Response, error: unknown) {
  if (!(error instanceof SearchHistoryError)) throw error;
  res.status(error.status).json({
    code: error.code,
    message: error.message,
    field: "query",
  });
}

router.get("/search/recent", authenticate, async (_req, res) => {
  const result = await listUserRecentSearches(authUserId(res));
  res.json(ListRecentSearchesResponse.parse(result));
});

router.post(
  "/search/recent",
  authenticate,
  validateBody(SaveRecentSearchBody),
  async (_req, res) => {
    try {
      const { query } = validatedBody<{ query: string }>(res);
      const result = await saveUserRecentSearch(authUserId(res), query);
      res.json(SaveRecentSearchResponse.parse(result));
    } catch (error) {
      sendSearchHistoryError(res, error);
    }
  },
);

router.delete("/search/recent", authenticate, async (_req, res) => {
  await clearUserRecentSearches(authUserId(res));
  res.status(204).end();
});

router.delete("/search/recent/:id", authenticate, async (req, res) => {
  const parsed = RemoveRecentSearchParams.safeParse(req.params);
  if (!parsed.success) {
    res.status(400).json({
      code: "VALIDATION_ERROR",
      message: parsed.error.issues[0]?.message ?? "Invalid recent search ID.",
      field: parsed.error.issues[0]?.path.map(String).join(".") || null,
    });
    return;
  }
  await removeUserRecentSearch(authUserId(res), parsed.data.id);
  res.status(204).end();
});

export default router;
