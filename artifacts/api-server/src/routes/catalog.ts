import { Router, type IRouter, type Request, type Response } from "express";
import type { RequestHandler } from "express";
import {
  GetProductFamilyBySlugParams,
  GetProductFamilyBySlugResponse,
  GetProductBySlugParams,
  GetProductBySlugResponse,
  GetProductFilterOptionsQueryParams,
  GetProductFilterOptionsResponse,
  ListProductCategoriesResponse,
  ListProductsQueryParams,
  ListProductsResponse,
} from "@workspace/api-zod";
import { authenticate, type AuthContext } from "../middlewares/authenticate";
import { getCurrentUser } from "../services/auth-service";
import type { CatalogFilters } from "../services/catalog-service";
import {
  decodeCatalogCursor,
  getCatalogFilterOptions,
  getCatalogProduct,
  getCatalogProductFamily,
  listCatalogCategories,
  listCatalogProducts,
} from "../services/catalog-service";

const router: IRouter = Router();

const optionalAuthenticate: RequestHandler = (req, res, next) => {
  if (!req.get("authorization")) {
    next();
    return;
  }
  return authenticate(req, res, next);
};

async function hasApprovedProfessionalAccess(
  response: Response,
): Promise<boolean> {
  const auth = response.locals.auth as AuthContext | undefined;
  if (!auth) return false;
  const { user } = await getCurrentUser(auth.userId);
  return user.professionalAccess;
}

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

router.get("/filter-options", optionalAuthenticate, async (req, res) => {
  const rawSearch = req.query.q;
  const normalizedSearch =
    typeof rawSearch === "string"
      ? rawSearch
          .normalize("NFKC")
          .replace(/[\u0000-\u001f\u007f]/g, "")
          .replace(/\s+/gu, " ")
          .trim()
      : rawSearch;
  const parsed = GetProductFilterOptionsQueryParams.safeParse({
    ...req.query,
    ...(rawSearch === undefined
      ? {}
      : {
          q:
            typeof normalizedSearch === "string" && normalizedSearch.length === 0
              ? undefined
              : normalizedSearch,
        }),
  });
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]);
    return;
  }

  const includeProfessionalPrice = await hasApprovedProfessionalAccess(res);
  const result = await getCatalogFilterOptions(
    parsed.data,
    includeProfessionalPrice,
  );
  res.json(GetProductFilterOptionsResponse.parse(result));
});

router.get("/products", optionalAuthenticate, async (req: Request, res) => {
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
  const rawSearch = req.query.q;
  const normalizedSearch =
    typeof rawSearch === "string"
      ? rawSearch
          .normalize("NFKC")
          .replace(/[\u0000-\u001f\u007f]/g, "")
          .replace(/\s+/gu, " ")
          .trim()
      : rawSearch;
  const parsed = ListProductsQueryParams.safeParse({
    ...req.query,
    ...(rawSearch === undefined
      ? {}
      : {
          q:
            typeof normalizedSearch === "string" && normalizedSearch.length === 0
              ? undefined
              : normalizedSearch,
        }),
    ...(rawFeaturedOnly === undefined
      ? {}
      : { featuredOnly: rawFeaturedOnly === "true" }),
  });
  if (!parsed.success) {
    sendValidationError(res, parsed.error.issues[0]);
    return;
  }
  if (
    (parsed.data.weight === undefined) !==
    (parsed.data.weightUnit === undefined)
  ) {
    sendValidationError(res, {
      path: [parsed.data.weight === undefined ? "weight" : "weightUnit"],
      message: "weight and weightUnit must be provided together.",
    });
    return;
  }
  if (
    parsed.data.minPrice !== undefined &&
    parsed.data.maxPrice !== undefined &&
    parsed.data.minPrice > parsed.data.maxPrice
  ) {
    sendValidationError(res, {
      path: ["maxPrice"],
      message: "maxPrice must be greater than or equal to minPrice.",
    });
    return;
  }
  if (parsed.data.sortBy === "relevance" && !parsed.data.q) {
    sendValidationError(res, {
      path: ["sortBy"],
      message: "Relevance sorting requires a search query.",
    });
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
  if (cursor && cursor.sortBy !== parsed.data.sortBy) {
    sendValidationError(res, {
      path: ["cursor"],
      message: "The pagination cursor does not match the selected sort order.",
    });
    return;
  }

  const filters: CatalogFilters = {
    q: parsed.data.q,
    category: parsed.data.category,
    minPrice: parsed.data.minPrice,
    maxPrice: parsed.data.maxPrice,
    weight: parsed.data.weight,
    weightUnit: parsed.data.weightUnit,
    availability: parsed.data.availability,
    featuredOnly: parsed.data.featuredOnly,
    sortBy: parsed.data.sortBy,
    locale: parsed.data.locale,
    limit: parsed.data.limit,
    cursor: cursor ?? undefined,
  };
  const includeProfessionalPrice = await hasApprovedProfessionalAccess(res);
  const result = await listCatalogProducts(
    filters,
    includeProfessionalPrice,
  );
  res.json(ListProductsResponse.parse(result));
});

router.get("/products/:slug", optionalAuthenticate, async (req, res) => {
  const params = GetProductBySlugParams.safeParse(req.params);
  if (!params.success) {
    sendValidationError(res, params.error.issues[0]);
    return;
  }

  const includeProfessionalPrice = await hasApprovedProfessionalAccess(res);
  const product = await getCatalogProduct(
    params.data.slug,
    includeProfessionalPrice,
  );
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

router.get(
  "/product-families/:slug",
  optionalAuthenticate,
  async (req, res) => {
    const params = GetProductFamilyBySlugParams.safeParse(req.params);
    if (!params.success) {
      sendValidationError(res, params.error.issues[0]);
      return;
    }
    const includeProfessionalPrice = await hasApprovedProfessionalAccess(res);
    const result = await getCatalogProductFamily(
      params.data.slug,
      includeProfessionalPrice,
    );
    if (!result) {
      res.status(404).json({
        code: "PRODUCT_FAMILY_NOT_FOUND",
        message: "Product family was not found.",
        field: null,
      });
      return;
    }
    res.json(GetProductFamilyBySlugResponse.parse(result));
  },
);

export default router;
