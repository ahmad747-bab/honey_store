import { Router, type IRouter, type Request, type Response } from "express";
import {
  GetProductBySlugParams,
  GetProductBySlugResponse,
  ListProductCategoriesResponse,
  ListProductsQueryParams,
  ListProductsResponse,
} from "@workspace/api-zod";
import type { CatalogFilters } from "../services/catalog-service";
import {
  decodeCatalogCursor,
  getCatalogProduct,
  listCatalogCategories,
  listCatalogProducts,
} from "../services/catalog-service";

const router: IRouter = Router();

function sendValidationError(
  res: Response,
  issue: { message?: string; path?: PropertyKey[] } | undefined,
) {
  res.status(400).json({
    code: "VALIDATION_ERROR",
    message: issue?.message ?? "Request validation failed.",
    field: issue?.path?.map(String).join(".") || null,
  });
}

router.get("/categories", async (_req, res) => {
  const result = await listCatalogCategories();
  res.json(ListProductCategoriesResponse.parse(result));
});

router.get("/products", async (req: Request, res) => {
  const rawFeaturedOnly = req.query.featuredOnly;
  if (
    rawFeaturedOnly !== undefined &&
    rawFeaturedOnly !== "true" &&
    rawFeaturedOnly !== "false"
  ) {
    sendValidationError(res, {
      path: ["featuredOnly"],
      message: "featuredOnly must be true or false.",
    });
    return;
  }

  // Feed a boolean into the generated schema so the query's "false" string
  // isn't interpreted as truthy by JavaScript's Boolean coercion.
  const parsed = ListProductsQueryParams.safeParse({
    ...req.query,
    ...(rawFeaturedOnly === undefined
      ? {}
      : { featuredOnly: rawFeaturedOnly === "true" }),
  });
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]);
    return;
  }

  const cursor =
    parsed.data.cursor === undefined
      ? undefined
      : decodeCatalogCursor(parsed.data.cursor);
  if (parsed.data.cursor !== undefined && !cursor) {
    sendValidationError(res, {
      path: ["cursor"],
      message: "Invalid pagination cursor.",
    });
    return;
  }

  const filters: CatalogFilters = {
    q: parsed.data.q,
    category: parsed.data.category,
    availability: parsed.data.availability,
    featuredOnly: parsed.data.featuredOnly,
    limit: parsed.data.limit,
    cursor: cursor ?? undefined,
  };
  const result = await listCatalogProducts(filters);
  res.json(ListProductsResponse.parse(result));
});

router.get("/products/:slug", async (req, res) => {
  const params = GetProductBySlugParams.safeParse(req.params);
  if (!params.success) {
    sendValidationError(res, params.error.issues[0]);
    return;
  }

  const product = await getCatalogProduct(params.data.slug);
  if (!product) {
    res.status(404).json({
      code: "PRODUCT_NOT_FOUND",
      message: "Product was not found.",
      field: null,
    });
    return;
  }
  res.json(GetProductBySlugResponse.parse({ product }));
});

export default router;
