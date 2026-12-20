import { useState, type CSSProperties } from "react";
import {
  ArrowDownWideNarrow,
  Check,
  ChevronDown,
  CircleHelp,
  RotateCcw,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
} from "./_shared/HoneyFlowShell";

type Option = { id: string; ar: string; en: string };

const categories: Option[] = [
  { id: "sidr", ar: "عسل السدر", en: "Sidr honey" },
  { id: "wildflower", ar: "عسل الزهور", en: "Wildflower honey" },
  { id: "talah", ar: "عسل الطلح", en: "Talah honey" },
];

const origins: Option[] = [
  { id: "mountains", ar: "مناطق جبلية", en: "Mountain regions" },
  { id: "coastal", ar: "مناطق ساحلية", en: "Coastal regions" },
  { id: "valleys", ar: "مناطق وديان", en: "Valley regions" },
];

const sortOptions: Option[] = [
  { id: "recommended", ar: "المقترح", en: "Recommended" },
  { id: "name", ar: "الاسم", en: "Name" },
  { id: "recent", ar: "الأحدث", en: "Recently added" },
];

export function FiltersSorting() {
  const [selectedCategories, setSelectedCategories] = useState<string[]>(["sidr"]);
  const [selectedOrigins, setSelectedOrigins] = useState<string[]>([]);
  const [sort, setSort] = useState("recommended");
  const [applied, setApplied] = useState(false);

  return (
    <HoneyFlowShell
      screenNumber="14"
      titleAr="التصفية والترتيب"
      titleEn="Filters & sorting"
      activeTab="categories"
    >
      {({ locale, isDark, direction, t }) => {
        const colors = isDark
          ? honeyFlowMockupTokens.dark
          : honeyFlowMockupTokens.light;
        const activeCount = selectedCategories.length + selectedOrigins.length;
        const allTags = [
          ...selectedCategories.map((id) => ({
            id: `category-${id}`,
            label: categories.find((item) => item.id === id),
            remove: () =>
              setSelectedCategories((items) => items.filter((item) => item !== id)),
          })),
          ...selectedOrigins.map((id) => ({
            id: `origin-${id}`,
            label: origins.find((item) => item.id === id),
            remove: () =>
              setSelectedOrigins((items) => items.filter((item) => item !== id)),
          })),
        ];
        const toggle = (
          id: string,
          values: string[],
          setter: (value: string[] | ((current: string[]) => string[])) => void,
        ) => {
          setter(values.includes(id) ? values.filter((value) => value !== id) : [...values, id]);
          setApplied(false);
        };
        const reset = () => {
          setSelectedCategories([]);
          setSelectedOrigins([]);
          setSort("recommended");
          setApplied(false);
        };
        const text = {
          color: colors.foreground,
          direction,
          textAlign: direction === "rtl" ? "right" : "left",
        } as const;
        const mutedText = { ...text, color: colors.mutedForeground };
        const fieldLabel = (option: Option) => (locale === "ar" ? option.ar : option.en);
        const sortLabel = sortOptions.find((item) => item.id === sort);
        const previewTitle = t("عسل السدر", "Sidr honey");

        return (
          <div
            dir={direction}
            style={{
              color: colors.foreground,
              fontFamily: "inherit",
              display: "flex",
              flexDirection: "column",
              gap: 14,
              paddingBottom: 8,
            }}
          >
            <section
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 12,
                padding: "13px 14px",
                background: colors.foreground,
                color: colors.card,
                borderRadius: 17,
                position: "relative",
                overflow: "hidden",
              }}
            >
              <div aria-hidden="true" style={{ position: "absolute", insetInlineEnd: -12, top: -20, opacity: 0.13 }}>
                <HoneyMark color={colors.primary} />
              </div>
              <div style={{ position: "relative" }}>
                <div style={{ fontSize: 14, fontWeight: 800, lineHeight: 1.5 }}>
                  {t("اعثر على ما يناسبك", "Find your kind of honey")}
                </div>
                <div style={{ color: colors.mutedForeground, fontSize: 10, marginTop: 3 }}>
                  {t("خيارات توضيحية للكتالوج", "Illustrative catalog controls")}
                </div>
              </div>
              <div
                aria-label={t("تصفية", "Filters")}
                style={{
                  position: "relative",
                  width: 37,
                  height: 37,
                  borderRadius: 12,
                  display: "grid",
                  placeItems: "center",
                  background: colors.primary,
                  color: colors.primaryForeground,
                }}
              >
                <SlidersHorizontal size={18} />
              </div>
            </section>

            <section
              style={{
                background: colors.card,
                border: `1px solid ${colors.border}`,
                borderRadius: 16,
                padding: "13px 13px 12px",
              }}
            >
              <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
                <div style={{ display: "flex", alignItems: "center", gap: 7 }}>
                  <span style={{ color: colors.primary }}><SlidersHorizontal size={16} /></span>
                  <strong style={{ ...text, fontSize: 12 }}>{t("اختياراتك", "Your selections")}</strong>
                  {activeCount > 0 && (
                    <span style={{
                      minWidth: 19,
                      height: 19,
                      borderRadius: 99,
                      display: "grid",
                      placeItems: "center",
                      padding: "0 5px",
                      background: colors.secondary,
                      color: colors.foreground,
                      fontSize: 9,
                      fontWeight: 800,
                    }}>{activeCount}</span>
                  )}
                </div>
                <button
                  type="button"
                  onClick={reset}
                  style={textButton(colors.primary)}
                  aria-label={t("إعادة ضبط التصفية", "Reset filters")}
                >
                  <RotateCcw size={12} />
                  {t("إعادة ضبط", "Reset")}
                </button>
              </div>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 7, marginTop: 11 }}>
                {allTags.length ? allTags.map((tag) => (
                  <button
                    key={tag.id}
                    type="button"
                    onClick={tag.remove}
                    aria-label={`${t("إزالة", "Remove")} ${fieldLabel(tag.label!)}`}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 6,
                      border: `1px solid ${colors.primary}`,
                      borderRadius: 99,
                      padding: "6px 9px",
                      background: colors.secondary,
                      color: colors.foreground,
                      font: "inherit",
                      fontSize: 10,
                      cursor: "pointer",
                    }}
                  >
                    {fieldLabel(tag.label!)} <X size={11} />
                  </button>
                )) : (
                  <span style={{ ...mutedText, fontSize: 10 }}>
                    {t("لم تُحدد خيارات بعد", "No filters selected yet")}
                  </span>
                )}
              </div>
            </section>

            <section style={sectionStyle(colors.card, colors.border)}>
              <SectionHeading icon="hex" title={t("نوع العسل", "Honey type")} subtitle={t("اختر نوعًا أو أكثر", "Choose one or more")} colors={colors} />
              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 12 }}>
                {categories.map((option, index) => (
                  <ChoiceTile
                    key={option.id}
                    active={selectedCategories.includes(option.id)}
                    label={fieldLabel(option)}
                    index={index}
                    colors={colors}
                    onClick={() => toggle(option.id, selectedCategories, setSelectedCategories)}
                  />
                ))}
              </div>
            </section>

            <section style={sectionStyle(colors.card, colors.border)}>
              <SectionHeading icon="pin" title={t("المنشأ", "Origin")} subtitle={t("مناطق عامة، دون تحديد مورد", "Broad regions, no supplier specified")} colors={colors} />
              <div style={{ display: "grid", gap: 7, marginTop: 10 }}>
                {origins.map((option) => {
                  const checked = selectedOrigins.includes(option.id);
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={checked}
                      onClick={() => toggle(option.id, selectedOrigins, setSelectedOrigins)}
                      style={{
                        minHeight: 39,
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        gap: 10,
                        padding: "7px 10px",
                        border: `1px solid ${checked ? colors.primary : colors.border}`,
                        borderRadius: 11,
                        background: checked ? colors.secondary : colors.card,
                        color: colors.foreground,
                        font: "inherit",
                        cursor: "pointer",
                      }}
                    >
                      <span style={{ ...text, fontSize: 10, fontWeight: checked ? 700 : 500 }}>{fieldLabel(option)}</span>
                      <span style={checkStyle(checked, colors)}>{checked && <Check size={11} strokeWidth={3} />}</span>
                    </button>
                  );
                })}
              </div>
            </section>

            <section style={sectionStyle(colors.card, colors.border)}>
              <SectionHeading icon="sort" title={t("ترتيب النتائج", "Sort results")} subtitle={t("كيف تريد استكشاف المنتجات؟", "How would you browse the products?")} colors={colors} />
              <div style={{ display: "flex", gap: 7, marginTop: 11 }}>
                {sortOptions.map((option) => {
                  const active = sort === option.id;
                  return (
                    <button
                      key={option.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => { setSort(option.id); setApplied(false); }}
                      style={{
                        flex: 1,
                        minHeight: 38,
                        border: `1px solid ${active ? colors.primary : colors.border}`,
                        borderRadius: 11,
                        background: active ? colors.secondary : colors.card,
                        color: active ? colors.foreground : colors.mutedForeground,
                        font: "inherit",
                        fontSize: 9,
                        fontWeight: active ? 750 : 550,
                        cursor: "pointer",
                      }}
                    >
                      {fieldLabel(option)}
                    </button>
                  );
                })}
              </div>
            </section>

            <section
              aria-live="polite"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 10,
                padding: "10px 11px",
                borderRadius: 13,
                background: colors.muted,
              }}
            >
              <div style={{ width: 33, height: 33, borderRadius: 10, background: colors.secondary, display: "grid", placeItems: "center", color: colors.primary }}>
                <HoneyMark color={colors.primary} small />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                  <strong style={{ ...text, fontSize: 10 }}>{t("معاينة النتائج", "Results preview")}</strong>
                  <span style={{ fontSize: 8, color: colors.mutedForeground }}>{t("عينة توضيحية", "Illustrative sample")}</span>
                </div>
                <div style={{ ...mutedText, fontSize: 9, marginTop: 3 }}>
                  {t("ترتيب حسب", "Sorted by")} {sortLabel ? fieldLabel(sortLabel) : ""}
                  {" · "}
                  {activeCount ? t("تصفية نشطة", "filters active") : t("كل الخيارات", "all options")}
                </div>
              </div>
              <ChevronDown size={14} color={colors.mutedForeground} />
            </section>

            <div style={{
              display: "flex",
              alignItems: "center",
              gap: 7,
              padding: "0 2px",
              color: colors.mutedForeground,
              fontSize: 9,
              lineHeight: 1.5,
            }}>
              <CircleHelp size={13} style={{ flexShrink: 0 }} />
              <span style={text}>{t("الخيارات هنا محلية للمعاينة ولا تغيّر الكتالوج.", "These controls are local to this preview and do not change the catalog.")}</span>
            </div>

            <div style={{ display: "flex", gap: 9, paddingTop: 1 }}>
              <button
                type="button"
                onClick={reset}
                style={{
                  width: 44,
                  height: 43,
                  display: "grid",
                  placeItems: "center",
                  border: `1px solid ${colors.border}`,
                  borderRadius: 13,
                  background: colors.card,
                  color: colors.mutedForeground,
                  cursor: "pointer",
                }}
                aria-label={t("مسح الخيارات", "Clear selections")}
              >
                <RotateCcw size={16} />
              </button>
              <button
                type="button"
                onClick={() => setApplied(true)}
                style={{
                  flex: 1,
                  height: 43,
                  display: "flex",
                  justifyContent: "center",
                  alignItems: "center",
                  gap: 8,
                  border: 0,
                  borderRadius: 13,
                  background: colors.primary,
                  color: colors.primaryForeground,
                  font: "inherit",
                  fontSize: 12,
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {applied ? <Check size={16} /> : <ArrowDownWideNarrow size={16} />}
                {applied ? t("تم تطبيق الاختيارات", "Preview updated") : t("عرض النتائج", "Show results")}
                <span style={{
                  padding: "3px 7px",
                  borderRadius: 99,
                  background: "rgba(255,255,255,.28)",
                  fontSize: 9,
                }}>12</span>
              </button>
            </div>
          </div>
        );
      }}
    </HoneyFlowShell>
  );
}

function textButton(color: string): CSSProperties {
  return {
    border: 0,
    background: "transparent",
    color,
    display: "inline-flex",
    alignItems: "center",
    gap: 5,
    font: "inherit",
    fontSize: 9,
    fontWeight: 700,
    cursor: "pointer",
  };
}

function sectionStyle(background: string, border: string): CSSProperties {
  return {
    padding: "12px 13px",
    borderRadius: 16,
    background,
    border: `1px solid ${border}`,
  };
}

function SectionHeading({
  icon,
  title,
  subtitle,
  colors,
}: {
  icon: "hex" | "pin" | "sort";
  title: string;
  subtitle: string;
  colors: (typeof honeyFlowMockupTokens)["light"];
}) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
      <div style={{
        width: 31,
        height: 31,
        borderRadius: 10,
        display: "grid",
        placeItems: "center",
        background: colors.secondary,
        color: colors.primary,
      }}>
        {icon === "sort" ? <ArrowDownWideNarrow size={15} /> : <HoneyMark color={colors.primary} small={icon === "pin"} />}
      </div>
      <div style={{ minWidth: 0 }}>
        <div style={{ color: colors.foreground, fontSize: 11, fontWeight: 800 }}>{title}</div>
        <div style={{ color: colors.mutedForeground, fontSize: 8, marginTop: 2 }}>{subtitle}</div>
      </div>
    </div>
  );
}

function ChoiceTile({
  active,
  label,
  index,
  colors,
  onClick,
}: {
  active: boolean;
  label: string;
  index: number;
  colors: (typeof honeyFlowMockupTokens)["light"];
  onClick: () => void;
}) {
  const swatches = ["#D9A747", "#E6C878", "#B97835"];
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      style={{
        minHeight: 56,
        display: "flex",
        alignItems: "center",
        gap: 8,
        padding: "8px 9px",
        textAlign: "start",
        border: `1px solid ${active ? colors.primary : colors.border}`,
        borderRadius: 12,
        background: active ? colors.secondary : colors.card,
        color: colors.foreground,
        font: "inherit",
        cursor: "pointer",
      }}
    >
      <span style={{
        width: 28,
        height: 28,
        flexShrink: 0,
        borderRadius: "50%",
        background: `radial-gradient(circle at 36% 33%, #F7E6AA 0 14%, ${swatches[index]} 15% 57%, #A96C2D 58% 100%)`,
        border: `2px solid ${colors.card}`,
        boxShadow: `0 0 0 1px ${colors.border}`,
      }} />
      <span style={{ flex: 1, fontSize: 9, lineHeight: 1.4, fontWeight: active ? 750 : 600 }}>{label}</span>
      <span style={checkStyle(active, colors)}>{active && <Check size={10} strokeWidth={3} />}</span>
    </button>
  );
}

function checkStyle(active: boolean, colors: (typeof honeyFlowMockupTokens)["light"]): CSSProperties {
  return {
    width: 17,
    height: 17,
    flexShrink: 0,
    display: "grid",
    placeItems: "center",
    borderRadius: 6,
    border: `1px solid ${active ? colors.primary : colors.border}`,
    background: active ? colors.primary : colors.card,
    color: colors.primaryForeground,
  };
}

function HoneyMark({ color, small = false }: { color: string; small?: boolean }) {
  const size = small ? 19 : 72;
  return (
    <svg width={size} height={size} viewBox="0 0 44 44" fill="none" aria-hidden="true">
      <path d="M22 3 36.5 11.4v16.8L22 36.5 7.5 28.2V11.4L22 3Z" stroke={color} strokeWidth="2.1" />
      <path d="M22 13c3.7 4 5.1 6.8 5.1 9.4a5.1 5.1 0 1 1-10.2 0c0-2.6 1.4-5.4 5.1-9.4Z" fill={color} />
      <path d="M2.5 36.5 7 34m30 0 4.5 2.5M2.5 7.5 7 10m30 0 4.5-2.5" stroke={color} strokeWidth="1.5" opacity=".7" />
    </svg>
  );
}
