import { useMemo, useState } from "react";
import {
  ArrowDownUp,
  Check,
  ChevronDown,
  Heart,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
  type HoneyFlowViewContext,
} from "./_shared/HoneyFlowShell";

type Category = "all" | "sidr" | "wildflower" | "manuka";

const sampleProducts = [
  {
    id: "sample-sidr",
    category: "sidr" as const,
    nameAr: "عسل السدر",
    nameEn: "Sidr honey",
    categoryAr: "سدر",
    categoryEn: "Sidr",
    available: true,
    art: "#D49A35",
  },
  {
    id: "sample-wildflower",
    category: "wildflower" as const,
    nameAr: "عسل الأزهار البرية",
    nameEn: "Wildflower honey",
    categoryAr: "أزهار برية",
    categoryEn: "Wildflower",
    available: false,
    art: "#B98243",
  },
  {
    id: "sample-manuka",
    category: "manuka" as const,
    nameAr: "عسل مانوكا",
    nameEn: "Manuka honey",
    categoryAr: "مانوكا",
    categoryEn: "Manuka",
    available: true,
    art: "#A87847",
  },
];

const categoryOptions: Array<{
  id: Category;
  ar: string;
  en: string;
}> = [
  { id: "all", ar: "الكل", en: "All" },
  { id: "sidr", ar: "السدر", en: "Sidr" },
  { id: "wildflower", ar: "الأزهار البرية", en: "Wildflower" },
  { id: "manuka", ar: "مانوكا", en: "Manuka" },
];

function HoneyJarArt({
  tint,
  background,
  foreground,
}: {
  tint: string;
  background: string;
  foreground: string;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        position: "relative",
        height: 112,
        overflow: "hidden",
        borderRadius: 14,
        background: `linear-gradient(145deg, ${background}, ${tint}26)`,
        display: "grid",
        placeItems: "center",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 88,
          height: 88,
          border: `1px solid ${tint}45`,
          borderRadius: 22,
          transform: "rotate(28deg)",
          insetInlineEnd: -22,
          top: -26,
        }}
      />
      <div
        style={{
          position: "absolute",
          width: 54,
          height: 54,
          border: `1px solid ${tint}55`,
          borderRadius: 15,
          transform: "rotate(28deg)",
          insetInlineStart: -17,
          bottom: -18,
        }}
      />
      <svg width="76" height="92" viewBox="0 0 76 92" fill="none">
        <rect x="26" y="9" width="24" height="10" rx="3" fill={foreground} opacity=".88" />
        <path
          d="M21 19h34l5 9v49a7 7 0 0 1-7 7H23a7 7 0 0 1-7-7V28l5-9Z"
          fill={tint}
          stroke={foreground}
          strokeOpacity=".32"
          strokeWidth="1.5"
        />
        <path
          d="M18 39c7-4 12 4 19 0 7-4 12 4 22 0v11c-10 4-15-4-22 0-7 4-12-4-19 0V39Z"
          fill={background}
          fillOpacity=".94"
        />
        <path
          d="M29 58h18M31 63h14"
          stroke={foreground}
          strokeOpacity=".65"
          strokeWidth="2"
          strokeLinecap="round"
        />
        <path
          d="M38 28.5 43 31.4v5.8L38 40l-5-2.8v-5.8l5-2.9Z"
          stroke={background}
          strokeWidth="1.5"
        />
      </svg>
      <span
        style={{
          position: "absolute",
          bottom: 7,
          insetInlineStart: 8,
          fontSize: 8,
          letterSpacing: ".13em",
          fontWeight: 800,
          color: foreground,
          opacity: 0.66,
        }}
      >
        HONEYFLOW
      </span>
    </div>
  );
}

function ProductCatalogContent({
  locale,
  isDark,
  direction,
  t,
}: HoneyFlowViewContext) {
  const palette = isDark ? honeyFlowMockupTokens.dark : honeyFlowMockupTokens.light;
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState<Category>("all");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [nameOrder, setNameOrder] = useState(false);
  const [favorites, setFavorites] = useState<string[]>([]);
  const isArabic = locale === "ar";

  const visibleProducts = useMemo(() => {
    const normalized = query.trim().toLocaleLowerCase(isArabic ? "ar" : "en");
    const result = sampleProducts.filter((product) => {
      const matchesCategory = category === "all" || product.category === category;
      const matchesAvailability = !availableOnly || product.available;
      const localizedName = t(product.nameAr, product.nameEn);
      const localizedCategory = t(product.categoryAr, product.categoryEn);
      const matchesQuery =
        !normalized ||
        `${localizedName} ${localizedCategory}`
          .toLocaleLowerCase(isArabic ? "ar" : "en")
          .includes(normalized);
      return matchesCategory && matchesAvailability && matchesQuery;
    });
    if (nameOrder) {
      result.sort((a, b) =>
        t(a.nameAr, a.nameEn).localeCompare(
          t(b.nameAr, b.nameEn),
          isArabic ? "ar" : "en",
        ),
      );
    }
    return result;
  }, [availableOnly, category, isArabic, nameOrder, query, t]);

  const toggleFavorite = (id: string) => {
    setFavorites((current) =>
      current.includes(id)
        ? current.filter((savedId) => savedId !== id)
        : [...current, id],
    );
  };

  const text = (ar: string, en: string) => t(ar, en);

  return (
          <div
            dir={direction}
            style={{
              color: palette.foreground,
              display: "flex",
              flexDirection: "column",
              gap: 13,
              fontFamily: "inherit",
              paddingBottom: 2,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "10px 11px",
                border: `1px solid ${palette.border}`,
                borderRadius: 13,
                background: palette.secondary,
              }}
            >
              <span
                style={{
                  width: 23,
                  height: 23,
                  flexShrink: 0,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 8,
                  background: palette.primary,
                  color: palette.primaryForeground,
                }}
              >
                <Check size={13} strokeWidth={2.5} />
              </span>
              <p
                style={{
                  flex: 1,
                  margin: 0,
                  fontSize: 10,
                  lineHeight: 1.5,
                  color: palette.foreground,
                  textAlign: isArabic ? "right" : "left",
                }}
              >
                {text(
                  "عناصر توضيحية فقط — التوفر والأسعار هنا ليست بيانات متجر فعلية.",
                  "Illustrative samples only — availability and prices are not live store data.",
                )}
              </p>
            </div>

            <label
              style={{
                minHeight: 44,
                display: "flex",
                alignItems: "center",
                gap: 9,
                padding: "0 12px",
                border: `1px solid ${palette.border}`,
                borderRadius: 14,
                background: palette.card,
              }}
            >
              <Search size={17} color={palette.mutedForeground} />
              <input
                aria-label={text("ابحث في منتجات العسل", "Search honey")}
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                placeholder={text(
                  "ابحث عن نوع العسل…",
                  "Search honey varieties…",
                )}
                style={{
                  width: "100%",
                  minWidth: 0,
                  border: 0,
                  outline: 0,
                  background: "transparent",
                  color: palette.foreground,
                  font: "inherit",
                  fontSize: 11,
                  textAlign: isArabic ? "right" : "left",
                }}
              />
              {query ? (
                <button
                  type="button"
                  aria-label={text("مسح البحث", "Clear search")}
                  onClick={() => setQuery("")}
                  style={{
                    border: 0,
                    padding: 2,
                    background: "transparent",
                    color: palette.mutedForeground,
                    cursor: "pointer",
                    display: "inline-flex",
                  }}
                >
                  <X size={15} />
                </button>
              ) : null}
            </label>

            <div
              style={{
                display: "flex",
                gap: 7,
                overflowX: "auto",
                paddingBottom: 2,
                scrollbarWidth: "none",
              }}
            >
              {categoryOptions.map((option) => {
                const selected = category === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setCategory(option.id)}
                    style={{
                      minHeight: 31,
                      flexShrink: 0,
                      padding: "0 12px",
                      border: `1px solid ${selected ? palette.foreground : palette.border}`,
                      borderRadius: 999,
                      background: selected ? palette.foreground : palette.card,
                      color: selected ? palette.card : palette.mutedForeground,
                      fontFamily: "inherit",
                      fontSize: 10,
                      fontWeight: selected ? 700 : 500,
                      cursor: "pointer",
                      transition: "background 160ms ease, color 160ms ease",
                    }}
                  >
                    {text(option.ar, option.en)}
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                marginTop: 1,
              }}
            >
              <div>
                <div
                  style={{
                    fontSize: 14,
                    lineHeight: 1.35,
                    fontWeight: 750,
                    letterSpacing: "-.02em",
                  }}
                >
                  {text("مختارات من العسل", "Honey selections")}
                </div>
                <div
                  style={{
                    marginTop: 3,
                    color: palette.mutedForeground,
                    fontSize: 9,
                  }}
                >
                  {text("عينات للمعاينة", "Sample catalog")}
                </div>
              </div>
              <button
                type="button"
                aria-label={text("تغيير ترتيب العرض", "Change sort order")}
                onClick={() => setNameOrder((current) => !current)}
                style={{
                  minHeight: 32,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                  padding: "0 9px",
                  border: `1px solid ${palette.border}`,
                  borderRadius: 10,
                  background: palette.card,
                  color: palette.foreground,
                  fontFamily: "inherit",
                  fontSize: 9,
                  cursor: "pointer",
                }}
              >
                <ArrowDownUp size={13} />
                <span>
                  {nameOrder
                    ? text("الاسم", "Name")
                    : text("الترتيب", "Order")}
                </span>
                <ChevronDown size={12} />
              </button>
            </div>

            <button
              type="button"
              aria-pressed={availableOnly}
              onClick={() => setAvailableOnly((current) => !current)}
              style={{
                minHeight: 34,
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "0 10px",
                border: `1px solid ${availableOnly ? palette.primary : palette.border}`,
                borderRadius: 11,
                background: availableOnly ? palette.secondary : palette.card,
                color: palette.foreground,
                fontFamily: "inherit",
                cursor: "pointer",
                textAlign: "start",
              }}
            >
              <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
                <SlidersHorizontal size={14} color={palette.mutedForeground} />
                <span style={{ fontSize: 10, fontWeight: 600 }}>
                  {text("المتوفر في العينة فقط", "Available samples only")}
                </span>
              </span>
              <span
                aria-hidden="true"
                style={{
                  width: 28,
                  height: 16,
                  display: "flex",
                  alignItems: "center",
                  padding: 2,
                  borderRadius: 999,
                  background: availableOnly ? palette.primary : palette.muted,
                  justifyContent: availableOnly ? "flex-end" : "flex-start",
                  transition: "background 160ms ease",
                }}
              >
                <span
                  style={{
                    width: 12,
                    height: 12,
                    borderRadius: "50%",
                    background: palette.card,
                  }}
                />
              </span>
            </button>

            <div
              aria-live="polite"
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                color: palette.mutedForeground,
                fontSize: 9,
                marginTop: -3,
              }}
            >
              <span>
                {text(
                  `${visibleProducts.length} عناصر نموذجية`,
                  `${visibleProducts.length} sample items`,
                )}
              </span>
              <span>{text("الأسعار غير معروضة", "Prices not shown")}</span>
            </div>

            {visibleProducts.length ? (
              <div style={{ display: "grid", gap: 10 }}>
                {visibleProducts.map((product, index) => {
                  const isFavorite = favorites.includes(product.id);
                  const unavailableLabel = text(
                    "غير متوفر في العينة",
                    "Unavailable in sample",
                  );
                  return (
                    <article
                      key={product.id}
                      style={{
                        display: "grid",
                        gridTemplateColumns: "92px minmax(0, 1fr)",
                        alignItems: "stretch",
                        gap: 11,
                        padding: 9,
                        border: `1px solid ${palette.border}`,
                        borderRadius: 17,
                        background: palette.card,
                        boxShadow: `0 4px 12px ${palette.foreground}0A`,
                      }}
                    >
                      <HoneyJarArt
                        tint={product.art}
                        background={palette.secondary}
                        foreground={palette.foreground}
                      />
                      <div
                        style={{
                          minWidth: 0,
                          display: "flex",
                          flexDirection: "column",
                          justifyContent: "space-between",
                          gap: 7,
                          padding: "1px 0",
                        }}
                      >
                        <div>
                          <div
                            style={{
                              display: "flex",
                              alignItems: "flex-start",
                              justifyContent: "space-between",
                              gap: 5,
                            }}
                          >
                            <span
                              style={{
                                display: "inline-flex",
                                alignItems: "center",
                                minHeight: 18,
                                padding: "0 6px",
                                borderRadius: 6,
                                background: palette.secondary,
                                color: palette.foreground,
                                fontSize: 8,
                                fontWeight: 750,
                                letterSpacing: ".02em",
                                whiteSpace: "nowrap",
                              }}
                            >
                              {text("عينة", "SAMPLE")}
                            </span>
                            <button
                              type="button"
                              aria-label={
                                isFavorite
                                  ? text("إزالة من المفضلة", "Remove from saved")
                                  : text("حفظ في المفضلة", "Save to favorites")
                              }
                              aria-pressed={isFavorite}
                              onClick={() => toggleFavorite(product.id)}
                              style={{
                                width: 26,
                                height: 26,
                                flexShrink: 0,
                                display: "grid",
                                placeItems: "center",
                                marginTop: -3,
                                marginInlineEnd: -3,
                                border: `1px solid ${palette.border}`,
                                borderRadius: 9,
                                background: palette.card,
                                color: isFavorite
                                  ? palette.primary
                                  : palette.mutedForeground,
                                cursor: "pointer",
                              }}
                            >
                              <Heart
                                size={13}
                                fill={isFavorite ? "currentColor" : "none"}
                              />
                            </button>
                          </div>
                          <h3
                            style={{
                              margin: "2px 0 0",
                              color: palette.foreground,
                              fontSize: 12,
                              lineHeight: 1.35,
                              fontWeight: 720,
                              textAlign: isArabic ? "right" : "left",
                            }}
                          >
                            {text(product.nameAr, product.nameEn)}
                          </h3>
                          <p
                            style={{
                              margin: "3px 0 0",
                              color: palette.mutedForeground,
                              fontSize: 9,
                              textAlign: isArabic ? "right" : "left",
                            }}
                          >
                            {text("فئة العسل", "Honey type")} ·{" "}
                            {text(product.categoryAr, product.categoryEn)}
                          </p>
                        </div>
                        <div
                          style={{
                            display: "flex",
                            flexDirection: isArabic ? "row" : "row-reverse",
                            alignItems: "center",
                            justifyContent: "space-between",
                            gap: 5,
                          }}
                        >
                          <span
                            style={{
                              display: "inline-flex",
                              alignItems: "center",
                              gap: 4,
                              color: product.available
                                ? palette.foreground
                                : palette.mutedForeground,
                              fontSize: 8,
                              fontWeight: 600,
                              whiteSpace: "nowrap",
                            }}
                          >
                            <span
                              style={{
                                width: 6,
                                height: 6,
                                flexShrink: 0,
                                borderRadius: "50%",
                                background: product.available
                                  ? palette.primary
                                  : palette.mutedForeground,
                              }}
                            />
                            {product.available
                              ? text("متوفر · عينة", "Available · sample")
                              : unavailableLabel}
                          </span>
                          <span
                            style={{
                              color: palette.mutedForeground,
                              fontSize: 8,
                              textAlign: isArabic ? "left" : "right",
                              whiteSpace: "nowrap",
                            }}
                          >
                            {text("السعر غير متاح", "Price unavailable")}
                          </span>
                        </div>
                      </div>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div
                style={{
                  padding: "26px 16px",
                  border: `1px dashed ${palette.border}`,
                  borderRadius: 15,
                  background: palette.card,
                  textAlign: "center",
                }}
              >
                <div
                  style={{
                    width: 34,
                    height: 34,
                    display: "grid",
                    placeItems: "center",
                    margin: "0 auto 8px",
                    borderRadius: 12,
                    background: palette.secondary,
                    color: palette.mutedForeground,
                  }}
                >
                  <Search size={16} />
                </div>
                <p
                  style={{
                    margin: 0,
                    fontSize: 11,
                    fontWeight: 700,
                    color: palette.foreground,
                  }}
                >
                  {text("لا توجد عينات مطابقة", "No matching samples")}
                </p>
                <p
                  style={{
                    margin: "4px 0 0",
                    fontSize: 9,
                    lineHeight: 1.5,
                    color: palette.mutedForeground,
                  }}
                >
                  {text(
                    "جرّب تغيير البحث أو الفئة المحددة.",
                    "Try another search or category.",
                  )}
                </p>
              </div>
            )}
          </div>
  );
}

export function ProductListing() {
  return (
    <HoneyFlowShell
      screenNumber="11"
      titleAr="قائمة المنتجات"
      titleEn="Honey catalog"
      activeTab="categories"
      prototypeOnly
    >
      {(context) => <ProductCatalogContent {...context} />}
    </HoneyFlowShell>
  );
}
