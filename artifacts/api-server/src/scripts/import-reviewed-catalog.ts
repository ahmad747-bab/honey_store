import { readFile } from "node:fs/promises";
import { resolve } from "node:path";
import { and, eq, inArray } from "drizzle-orm";
import {
  db,
  pool,
  productCategories,
  productFamilies,
  productImages,
  products,
} from "@workspace/db";

type SourceCategory = {
  slug: string;
  name_ar: string;
  name_en: string;
  icon_key: string | null;
  sort_order: number;
};

type SourceImage = {
  file: string;
  is_primary: boolean;
  sort_order: number;
};

type SourceProduct = {
  slug: string;
  category_slug: string;
  family_slug: string;
  source_sku: string | null;
  size_label_ar: string | null;
  size_label_en: string | null;
  name_ar: string;
  name_en: string;
  weight: number | null;
  weight_unit: "g" | "kg" | "ml";
  retail_price: number | null;
  professional_price: number | null;
  price_currency: "SYP" | null;
  availability: "available" | "unavailable";
  stock_quantity: number | null;
  is_sample: boolean;
  featured: boolean;
  popular: boolean;
  sort_order: number;
  images: SourceImage[];
};

type ProposedProduct = {
  slug: string;
  family_slug: string;
  size_label_ar: string | null;
  size_label_en: string | null;
  name_ar: string;
  name_en: string;
  description_ar: string | null;
  description_en: string | null;
  status: "draft";
  benefits_ar: unknown[];
  benefits_en: unknown[];
  specs_ar: unknown[];
  specs_en: unknown[];
};

type ReviewDocument = {
  review_summary: { categories: number; products: number };
  source_catalog: {
    categories: SourceCategory[];
    products: SourceProduct[];
  };
  proposed_catalog: {
    categories: Array<{ slug: string }>;
    products: ProposedProduct[];
  };
};

type PreparedProduct = {
  source: SourceProduct;
  proposed: ProposedProduct;
  familyNameAr: string;
  familyNameEn: string;
};

const imageFilesNeedingOwnerConfirmation = new Set([
  "bee_products_01_royal_jelly_chinese.jpg",
  "bee_products_06_bee_bread.jpg",
  "bee_products_12_honeycomb.jpg",
  "bee_products_13_honey_with_nuts.jpg",
]);

function argValue(name: string): string | undefined {
  const prefix = `${name}=`;
  const value = process.argv.find((entry) => entry.startsWith(prefix));
  return value?.slice(prefix.length);
}

function stripExactSize(name: string, sizeLabel: string | null): string | null {
  const trimmedName = name.trim();
  const trimmedSize = sizeLabel?.trim();
  if (!trimmedSize) return trimmedName;
  if (!trimmedName.endsWith(trimmedSize)) return null;
  return trimmedName
    .slice(0, -trimmedSize.length)
    .trim()
    .replace(/[\s—–-]+$/u, "")
    .trim();
}

function validateAndPrepare(document: ReviewDocument): {
  categories: SourceCategory[];
  products: PreparedProduct[];
} {
  const { source_catalog: source, proposed_catalog: proposed } = document;
  if (
    !source ||
    !proposed ||
    !Array.isArray(source.categories) ||
    !Array.isArray(source.products) ||
    !Array.isArray(proposed.products) ||
    source.categories.length !== document.review_summary.categories ||
    source.products.length !== document.review_summary.products ||
    proposed.products.length !== source.products.length
  ) {
    throw new Error("The review packet is incomplete or has inconsistent counts.");
  }

  const categorySlugs = new Set(source.categories.map((row) => row.slug));
  if (categorySlugs.size !== source.categories.length) {
    throw new Error("The source contains duplicate category slugs.");
  }
  const sourceBySlug = new Map(source.products.map((row) => [row.slug, row]));
  const proposedBySlug = new Map(proposed.products.map((row) => [row.slug, row]));
  if (
    sourceBySlug.size !== source.products.length ||
    proposedBySlug.size !== proposed.products.length
  ) {
    throw new Error("The source or proposal contains duplicate product slugs.");
  }

  const sourceSkus = source.products
    .map((row) => row.source_sku)
    .filter((value): value is string => Boolean(value));
  if (new Set(sourceSkus).size !== sourceSkus.length) {
    throw new Error("The source contains duplicate source SKUs.");
  }

  const grouped = new Map<string, SourceProduct[]>();
  for (const product of source.products) {
    if (!categorySlugs.has(product.category_slug)) {
      throw new Error(`A product refers to an unknown category: ${product.slug}`);
    }
    if (!product.family_slug || !product.slug || !product.source_sku) {
      throw new Error(`A product is missing an import identity: ${product.slug}`);
    }
    const members = grouped.get(product.family_slug) ?? [];
    members.push(product);
    grouped.set(product.family_slug, members);
  }

  const familyNames = new Map<string, { ar: string; en: string; category: string }>();
  for (const [familySlug, members] of grouped) {
    const first = members[0];
    const ar = stripExactSize(first.name_ar, first.size_label_ar);
    const en = stripExactSize(first.name_en, first.size_label_en);
    const familyNameAr = ar ?? (members.length === 1 ? first.name_ar.trim() : null);
    const familyNameEn = en ?? (members.length === 1 ? first.name_en.trim() : null);
    if (!familyNameAr || !familyNameEn) {
      throw new Error(`A family name cannot be derived from reviewed labels: ${familySlug}`);
    }
    for (const member of members) {
      if (member.category_slug !== first.category_slug) {
        throw new Error(`A family spans multiple categories: ${familySlug}`);
      }
      const proposedMember = proposedBySlug.get(member.slug);
      if (
        !proposedMember ||
        proposedMember.family_slug !== member.family_slug ||
        proposedMember.status !== "draft"
      ) {
        throw new Error(`A product has no safe draft proposal: ${member.slug}`);
      }
      const memberAr =
        stripExactSize(proposedMember.name_ar, proposedMember.size_label_ar) ??
        (members.length === 1 ? proposedMember.name_ar.trim() : null);
      const memberEn =
        stripExactSize(proposedMember.name_en, proposedMember.size_label_en) ??
        (members.length === 1 ? proposedMember.name_en.trim() : null);
      if (memberAr !== familyNameAr || memberEn !== familyNameEn) {
        throw new Error(`Family labels disagree across sizes: ${familySlug}`);
      }
      if (
        proposedMember.benefits_ar.length ||
        proposedMember.benefits_en.length ||
        proposedMember.specs_ar.length ||
        proposedMember.specs_en.length
      ) {
        throw new Error(`Unreviewed benefit/specification content is present: ${member.slug}`);
      }
    }
    familyNames.set(familySlug, {
      ar: familyNameAr,
      en: familyNameEn,
      category: first.category_slug,
    });
  }

  const prepared = source.products.map((product): PreparedProduct => {
    const proposedProduct = proposedBySlug.get(product.slug);
    const family = familyNames.get(product.family_slug);
    if (!proposedProduct || !family) {
      throw new Error(`Missing safe proposal or family metadata: ${product.slug}`);
    }
    return {
      source: product,
      proposed: proposedProduct,
      familyNameAr: family.ar,
      familyNameEn: family.en,
    };
  });

  return { categories: source.categories, products: prepared };
}

async function readImageManifest(path: string | undefined): Promise<Map<string, string>> {
  if (!path) return new Map();
  const manifest = JSON.parse(await readFile(resolve(path), "utf8")) as unknown;
  if (
    !manifest ||
    typeof manifest !== "object" ||
    Array.isArray(manifest)
  ) {
    throw new Error("The image manifest must be a JSON object of filenames to HTTPS URLs.");
  }
  const entries = Object.entries(manifest);
  const refs = new Map<string, string>();
  for (const [file, value] of entries) {
    if (
      !file ||
      file !== file.split(/[\\/]/u).at(-1) ||
      typeof value !== "string"
    ) {
      throw new Error("The image manifest contains an invalid filename or URL.");
    }
    if (imageFilesNeedingOwnerConfirmation.has(file)) {
      throw new Error(`An image still awaiting owner confirmation cannot be imported: ${file}`);
    }
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password) {
      throw new Error(`Image references must be public HTTPS URLs without credentials: ${file}`);
    }
    refs.set(file, url.toString());
  }
  return refs;
}

async function main() {
  const apply = process.argv.includes("--apply");
  const target = argValue("--target");
  const inputPath = argValue("--input");
  const imageManifest = await readImageManifest(argValue("--images"));

  if (!inputPath) throw new Error("Pass --input=<review-packet.json>.");
  if (apply) {
    if (process.env.NODE_ENV === "production") {
      throw new Error("Catalog import is disabled in production.");
    }
    if (
      target !== "development" &&
      target !== "isolated-test"
    ) {
      throw new Error("Apply requires --target=development or --target=isolated-test.");
    }
    if (
      target === "development" &&
      (process.env.NODE_ENV !== "development" ||
        !process.argv.includes("--confirm-development-write"))
    ) {
      throw new Error("Development writes require NODE_ENV=development and explicit confirmation.");
    }
    if (target === "isolated-test") {
      const host = new URL(process.env.DATABASE_URL ?? "").hostname;
      if (
        process.env.NODE_ENV !== "test" ||
        !["127.0.0.1", "::1", "localhost"].includes(host)
      ) {
        throw new Error("Isolated imports require NODE_ENV=test and a loopback database.");
      }
    }
  }

  const document = JSON.parse(
    await readFile(resolve(inputPath), "utf8"),
  ) as ReviewDocument;
  const { categories, products: preparedProducts } = validateAndPrepare(document);
  const slugs = {
    categories: categories.map((row) => row.slug),
    families: [...new Set(preparedProducts.map((row) => row.source.family_slug))],
    products: preparedProducts.map((row) => row.source.slug),
  };

  const result = await db.transaction(async (tx) => {
    const existingCategories = await tx
      .select({
        id: productCategories.id,
        slug: productCategories.slug,
        nameAr: productCategories.nameAr,
        nameEn: productCategories.nameEn,
      })
      .from(productCategories)
      .where(inArray(productCategories.slug, slugs.categories));
    const existingCategoryBySlug = new Map(
      existingCategories.map((row) => [row.slug, row]),
    );

    for (const category of categories) {
      const existing = existingCategoryBySlug.get(category.slug);
      if (
        existing &&
        (existing.nameAr !== category.name_ar || existing.nameEn !== category.name_en)
      ) {
        throw new Error(`Existing category differs from source; refusing to update: ${category.slug}`);
      }
    }

    const categoryIds = new Map(existingCategories.map((row) => [row.slug, row.id]));
    if (apply) {
      for (const category of categories) {
        if (categoryIds.has(category.slug)) continue;
        const [inserted] = await tx
          .insert(productCategories)
          .values({
            slug: category.slug,
            nameAr: category.name_ar,
            nameEn: category.name_en,
            descriptionAr: null,
            descriptionEn: null,
            iconKey: category.icon_key,
            imageRef: null,
            isActive: true,
            sortOrder: category.sort_order,
          })
          .onConflictDoNothing({ target: productCategories.slug })
          .returning({ id: productCategories.id, slug: productCategories.slug });
        if (inserted) categoryIds.set(inserted.slug, inserted.id);
      }
    }

    const allCategoryRows = apply
      ? await tx
          .select({ id: productCategories.id, slug: productCategories.slug })
          .from(productCategories)
          .where(inArray(productCategories.slug, slugs.categories))
      : existingCategories;
    const allCategoryIds = new Map(allCategoryRows.map((row) => [row.slug, row.id]));

    const existingFamilies = await tx
      .select({
        id: productFamilies.id,
        slug: productFamilies.slug,
        categoryId: productFamilies.categoryId,
        nameAr: productFamilies.nameAr,
        nameEn: productFamilies.nameEn,
      })
      .from(productFamilies)
      .where(inArray(productFamilies.slug, slugs.families));
    const familyBySlug = new Map(existingFamilies.map((row) => [row.slug, row]));

    for (const [familySlug, firstProduct] of new Map(
      preparedProducts.map((row) => [row.source.family_slug, row]),
    )) {
      const existing = familyBySlug.get(familySlug);
      const expectedCategoryId = allCategoryIds.get(firstProduct.source.category_slug);
      if (
        existing &&
        (!expectedCategoryId ||
          existing.categoryId !== expectedCategoryId ||
          existing.nameAr !== firstProduct.familyNameAr ||
          existing.nameEn !== firstProduct.familyNameEn)
      ) {
        throw new Error(`Existing family differs from source; refusing to update: ${familySlug}`);
      }
    }

    const familyIds = new Map(existingFamilies.map((row) => [row.slug, row.id]));
    if (apply) {
      for (const [familySlug, firstProduct] of new Map(
        preparedProducts.map((row) => [row.source.family_slug, row]),
      )) {
        if (familyIds.has(familySlug)) continue;
        const categoryId = allCategoryIds.get(firstProduct.source.category_slug);
        if (!categoryId) throw new Error(`Import category missing: ${firstProduct.source.category_slug}`);
        const [inserted] = await tx
          .insert(productFamilies)
          .values({
            slug: familySlug,
            categoryId,
            nameAr: firstProduct.familyNameAr,
            nameEn: firstProduct.familyNameEn,
          })
          .onConflictDoNothing({ target: productFamilies.slug })
          .returning({ id: productFamilies.id, slug: productFamilies.slug });
        if (inserted) familyIds.set(inserted.slug, inserted.id);
      }
    }
    if (apply) {
      const allFamilyRows = await tx
        .select({ id: productFamilies.id, slug: productFamilies.slug })
        .from(productFamilies)
        .where(inArray(productFamilies.slug, slugs.families));
      for (const row of allFamilyRows) familyIds.set(row.slug, row.id);
    }

    const existingProducts = await tx
      .select({
        id: products.id,
        slug: products.slug,
        categoryId: products.categoryId,
        familyId: products.familyId,
        sourceSku: products.sourceSku,
        sizeLabelAr: products.sizeLabelAr,
        sizeLabelEn: products.sizeLabelEn,
        nameAr: products.nameAr,
        nameEn: products.nameEn,
        descriptionAr: products.descriptionAr,
        descriptionEn: products.descriptionEn,
        weight: products.weight,
        weightUnit: products.weightUnit,
        retailPrice: products.retailPrice,
        professionalPrice: products.professionalPrice,
        priceCurrency: products.priceCurrency,
        availability: products.availability,
        stockQuantity: products.stockQuantity,
        status: products.status,
      })
      .from(products)
      .where(inArray(products.slug, slugs.products));
    const productBySlug = new Map(existingProducts.map((row) => [row.slug, row]));

    for (const product of preparedProducts) {
      const existing = productBySlug.get(product.source.slug);
      if (!existing) continue;
      const categoryId = allCategoryIds.get(product.source.category_slug);
      const familyId = familyIds.get(product.source.family_slug);
      if (
        !categoryId ||
        !familyId ||
        existing.sourceSku !== product.source.source_sku ||
        existing.categoryId !== categoryId ||
        existing.familyId !== familyId ||
        existing.sizeLabelAr !== product.proposed.size_label_ar ||
        existing.sizeLabelEn !== product.proposed.size_label_en ||
        existing.nameAr !== product.proposed.name_ar ||
        existing.nameEn !== product.proposed.name_en ||
        existing.descriptionAr !== (product.proposed.description_ar ?? "") ||
        existing.descriptionEn !== (product.proposed.description_en ?? "") ||
        existing.weight !== product.source.weight ||
        existing.weightUnit !== product.source.weight_unit ||
        existing.retailPrice !== product.source.retail_price ||
        existing.professionalPrice !== product.source.professional_price ||
        existing.priceCurrency !== product.source.price_currency ||
        existing.availability !== product.source.availability ||
        existing.stockQuantity !== product.source.stock_quantity ||
        existing.status !== product.proposed.status
      ) {
        throw new Error(`Existing product differs from reviewed proposal; refusing to update: ${product.source.slug}`);
      }
    }

    const productIds = new Map(existingProducts.map((row) => [row.slug, row.id]));
    let insertedProducts = 0;
    if (apply) {
      for (const product of preparedProducts) {
        if (productIds.has(product.source.slug)) continue;
        const categoryId = allCategoryIds.get(product.source.category_slug);
        const familyId = familyIds.get(product.source.family_slug);
        if (!categoryId || !familyId) throw new Error(`Category or family missing for ${product.source.slug}`);
        const [inserted] = await tx
          .insert(products)
          .values({
            slug: product.source.slug,
            categoryId,
            familyId,
            sourceSku: product.source.source_sku,
            sizeLabelAr: product.proposed.size_label_ar,
            sizeLabelEn: product.proposed.size_label_en,
            nameAr: product.proposed.name_ar,
            nameEn: product.proposed.name_en,
            descriptionAr: product.proposed.description_ar ?? "",
            descriptionEn: product.proposed.description_en ?? "",
            benefitsAr: null,
            benefitsEn: null,
            specsAr: null,
            specsEn: null,
            isSample: product.source.is_sample,
            weight: product.source.weight,
            weightUnit: product.source.weight_unit,
            originAr: null,
            originEn: null,
            retailPrice: product.source.retail_price,
            professionalPrice: product.source.professional_price,
            priceCurrency: product.source.price_currency,
            availability: product.source.availability,
            stockQuantity: product.source.stock_quantity,
            status: product.proposed.status,
            featured: product.source.featured,
            popular: product.source.popular,
            sortOrder: product.source.sort_order,
          })
          .onConflictDoNothing({ target: products.slug })
          .returning({ id: products.id, slug: products.slug });
        if (inserted) {
          productIds.set(inserted.slug, inserted.id);
          insertedProducts += 1;
        }
      }
    }

    let insertedImages = 0;
    if (imageManifest.size > 0) {
      for (const prepared of preparedProducts) {
        const productId = productIds.get(prepared.source.slug);
        if (!productId) continue;
        const primary = prepared.source.images.find((image) => image.is_primary);
        if (
          !primary ||
          imageFilesNeedingOwnerConfirmation.has(primary.file) ||
          !imageManifest.has(primary.file)
        ) {
          continue;
        }
        const [existingPrimary] = await tx
          .select({ id: productImages.id })
          .from(productImages)
          .where(
            and(
              eq(productImages.productId, productId),
              eq(productImages.isPrimary, true),
            ),
          )
          .limit(1);
        if (existingPrimary) continue;
        const images = prepared.source.images.filter(
          (image) =>
            !imageFilesNeedingOwnerConfirmation.has(image.file) &&
            imageManifest.has(image.file),
        );
        for (const image of images) {
          const [inserted] = await tx
            .insert(productImages)
            .values({
              productId,
              imageRef: imageManifest.get(image.file)!,
              altAr: prepared.proposed.name_ar,
              altEn: prepared.proposed.name_en,
              isPrimary: image.file === primary.file,
              sortOrder: image.sort_order,
            })
            .onConflictDoNothing({
              target: [productImages.productId, productImages.imageRef],
            })
            .returning({ id: productImages.id });
          if (inserted) insertedImages += 1;
        }
      }
    }

    return {
      categoriesPlanned: categories.length,
      categoriesInserted: apply
        ? categories.length - existingCategories.length
        : categories.length - existingCategories.length,
      familiesPlanned: slugs.families.length,
      familiesInserted: apply
        ? slugs.families.length - existingFamilies.length
        : slugs.families.length - existingFamilies.length,
      productsPlanned: preparedProducts.length,
      productsInserted: apply
        ? insertedProducts
        : preparedProducts.length - existingProducts.length,
      productsAlreadyPresent: existingProducts.length,
      imagesInserted: insertedImages,
      imageFilesAvailable: imageManifest.size,
      wrote: apply,
      target: apply ? target : "read-only preflight",
    };
  });

  console.log(JSON.stringify(result, null, 2));
}

main()
  .catch((error) => {
    const cause =
      error instanceof Error && error.cause instanceof Error
        ? error.cause.message
        : undefined;
    console.error(
      JSON.stringify({
        error: error instanceof Error ? error.message : "Catalog import failed.",
        cause,
      }),
    );
    process.exitCode = 1;
  })
  .finally(async () => {
    await pool.end();
  });
