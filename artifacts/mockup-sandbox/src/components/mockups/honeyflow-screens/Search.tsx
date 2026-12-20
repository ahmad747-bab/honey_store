import { useState } from "react";
import {
  ArrowUpLeft,
  Clock3,
  Hexagon,
  Search as SearchIcon,
  Sparkles,
  X,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
} from "./_shared/HoneyFlowShell";

const sampleProducts = [
  {
    id: "sidr",
    nameAr: "عسل السدر",
    nameEn: "Sidr honey",
    detailAr: "اسم توضيحي · عسل",
    detailEn: "Illustrative name · Honey",
    keywords: ["sidr", "سدر", "honey", "عسل"],
    tone: "#D9A34A",
  },
  {
    id: "talah",
    nameAr: "عسل الطلح",
    nameEn: "Talah honey",
    detailAr: "اسم توضيحي · عسل",
    detailEn: "Illustrative name · Honey",
    keywords: ["talah", "طلح", "honey", "عسل"],
    tone: "#9B7040",
  },
  {
    id: "flower",
    nameAr: "عسل الأزهار",
    nameEn: "Wildflower honey",
    detailAr: "اسم توضيحي · عسل",
    detailEn: "Illustrative name · Honey",
    keywords: ["flower", "wildflower", "أزهار", "زهور", "honey", "عسل"],
    tone: "#C58A35",
  },
];

const suggestions = [
  { ar: "عسل السدر", en: "Sidr honey" },
  { ar: "عسل الطلح", en: "Talah honey" },
  { ar: "عسل الأزهار", en: "Wildflower honey" },
];

export function Search() {
  const [query, setQuery] = useState("");

  return (
    <HoneyFlowShell screenNumber="13" titleAr="البحث" titleEn="Search">
      {({ locale, isDark, direction, t }) => {
        const palette = isDark
          ? honeyFlowMockupTokens.dark
          : honeyFlowMockupTokens.light;
        const isArabic = locale === "ar";
        const normalizedQuery = query.trim().toLocaleLowerCase(
          isArabic ? "ar" : "en",
        );
        const results = normalizedQuery
          ? sampleProducts.filter((product) =>
              [product.nameAr, product.nameEn, ...product.keywords].some((value) =>
                value
                  .toLocaleLowerCase(isArabic ? "ar" : "en")
                  .includes(normalizedQuery),
              ),
            )
          : sampleProducts;

        const setSuggestedQuery = (value: string) => setQuery(value);
        const card = palette.card;
        const ink = palette.foreground;
        const muted = palette.mutedForeground;
        const border = palette.border;
        const secondary = palette.secondary;

        return (
          <div
            dir={direction}
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 17,
              color: ink,
              fontFamily: "inherit",
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "0 13px",
                height: 49,
                border: `1px solid ${border}`,
                borderRadius: 16,
                background: card,
                boxShadow: isDark ? "none" : "0 5px 16px rgba(82,54,22,.045)",
              }}
            >
              <SearchIcon size={19} color={muted} aria-hidden="true" />
              <input
                aria-label={t("ابحث في المنتجات", "Search products")}
                autoComplete="off"
                value={query}
                onChange={(event) => setQuery(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Escape") setQuery("");
                }}
                placeholder={t(
                  "ابحث عن نوع العسل…",
                  "Search honey varieties…",
                )}
                style={{
                  minWidth: 0,
                  flex: 1,
                  height: "100%",
                  padding: 0,
                  border: 0,
                  outline: 0,
                  color: ink,
                  background: "transparent",
                  font: "inherit",
                  fontSize: 13,
                  textAlign: isArabic ? "right" : "left",
                  direction,
                }}
              />
              {query ? (
                <button
                  type="button"
                  onClick={() => setQuery("")}
                  aria-label={t("مسح البحث", "Clear search")}
                  style={{
                    border: 0,
                    padding: 4,
                    color: muted,
                    background: "transparent",
                    cursor: "pointer",
                    display: "grid",
                    placeItems: "center",
                  }}
                >
                  <X size={16} />
                </button>
              ) : null}
            </div>

            <div
              role="note"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 9,
                padding: "10px 11px",
                borderRadius: 12,
                background: secondary,
                color: muted,
                fontSize: 10,
                lineHeight: 1.55,
              }}
            >
              <Sparkles size={15} color={palette.primary} style={{ flexShrink: 0, marginTop: 1 }} />
              <span>
                {t(
                  "هذه معاينة محلية بمحتوى توضيحي، وليست بحثًا في كتالوج HoneyFlow.",
                  "Local preview with illustrative content; this does not search the HoneyFlow catalog.",
                )}
              </span>
            </div>

            {!normalizedQuery ? (
              <section aria-labelledby="search-suggestions">
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    marginBottom: 10,
                  }}
                >
                  <h2
                    id="search-suggestions"
                    style={{ margin: 0, fontSize: 14, lineHeight: 1.3, fontWeight: 750 }}
                  >
                    {t("ابدأ ببحث شائع", "Try a search")}
                  </h2>
                  <Clock3 size={15} color={muted} />
                </div>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                  {suggestions.map((item) => (
                    <button
                      key={item.en}
                      type="button"
                      onClick={() => setSuggestedQuery(t(item.ar, item.en))}
                      style={{
                        border: `1px solid ${border}`,
                        borderRadius: 999,
                        padding: "8px 11px",
                        color: ink,
                        background: card,
                        font: "inherit",
                        fontSize: 11,
                        cursor: "pointer",
                      }}
                    >
                      {t(item.ar, item.en)}
                    </button>
                  ))}
                </div>
              </section>
            ) : null}

            <section aria-labelledby="search-results">
              <div
                style={{
                  display: "flex",
                  alignItems: "baseline",
                  justifyContent: "space-between",
                  marginBottom: 10,
                }}
              >
                <h2
                  id="search-results"
                  style={{ margin: 0, fontSize: 14, lineHeight: 1.3, fontWeight: 750 }}
                >
                  {normalizedQuery
                    ? t("نتائج توضيحية", "Illustrative matches")
                    : t("أمثلة من المنتجات", "Product examples")}
                </h2>
                <span style={{ color: muted, fontSize: 10 }}>
                  {normalizedQuery
                    ? t(`${results.length} نتيجة`, `${results.length} found`)
                    : t("عينة محلية", "Local sample")}
                </span>
              </div>

              {results.length ? (
                <div style={{ display: "grid", gap: 9 }}>
                  {results.map((product, index) => (
                    <div
                      key={product.id}
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 11,
                        minHeight: 67,
                        padding: "9px 11px",
                        border: `1px solid ${border}`,
                        borderRadius: 15,
                        background: card,
                        animation: "honeyflow-search-in 220ms ease both",
                        animationDelay: `${index * 35}ms`,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        style={{
                          width: 45,
                          height: 45,
                          flex: "0 0 45px",
                          display: "grid",
                          placeItems: "center",
                          borderRadius: 13,
                          color: product.tone,
                          background: secondary,
                        }}
                      >
                        <Hexagon size={25} strokeWidth={1.5} />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontSize: 12, fontWeight: 750, lineHeight: 1.4 }}>
                          {t(product.nameAr, product.nameEn)}
                        </div>
                        <div style={{ marginTop: 3, color: muted, fontSize: 10 }}>
                          {t(product.detailAr, product.detailEn)}
                        </div>
                      </div>
                      <span
                        aria-label={t("محتوى توضيحي", "Illustrative content")}
                        style={{
                          padding: "5px 7px",
                          borderRadius: 7,
                          color: palette.primaryForeground,
                          background: palette.primary,
                          fontSize: 9,
                          fontWeight: 700,
                          whiteSpace: "nowrap",
                        }}
                      >
                        {t("مثال", "Sample")}
                      </span>
                    </div>
                  ))}
                </div>
              ) : (
                <div
                  role="status"
                  style={{
                    minHeight: 150,
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "center",
                    justifyContent: "center",
                    padding: 18,
                    border: `1px dashed ${border}`,
                    borderRadius: 17,
                    background: card,
                    textAlign: "center",
                  }}
                >
                  <div
                    style={{
                      width: 42,
                      height: 42,
                      display: "grid",
                      placeItems: "center",
                      marginBottom: 10,
                      borderRadius: 14,
                      background: secondary,
                      color: palette.primary,
                    }}
                  >
                    <SearchIcon size={20} />
                  </div>
                  <strong style={{ fontSize: 13 }}>
                    {t("لا توجد أمثلة مطابقة", "No sample matches")}
                  </strong>
                  <span style={{ marginTop: 5, color: muted, fontSize: 10, lineHeight: 1.5 }}>
                    {t(
                      "جرّب كلمة أخرى مثل السدر أو الطلح.",
                      "Try another term, such as Sidr or Talah.",
                    )}
                  </span>
                  <button
                    type="button"
                    onClick={() => setQuery("")}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 5,
                      marginTop: 11,
                      padding: "7px 10px",
                      border: `1px solid ${border}`,
                      borderRadius: 10,
                      color: ink,
                      background: secondary,
                      font: "inherit",
                      fontSize: 10,
                      fontWeight: 700,
                      cursor: "pointer",
                    }}
                  >
                    {t("عرض الأمثلة", "Show examples")}
                    <ArrowUpLeft size={13} />
                  </button>
                </div>
              )}
            </section>
          </div>
        );
      }}
    </HoneyFlowShell>
  );
}
