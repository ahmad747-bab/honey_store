import { useState, type CSSProperties } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  MapPin,
  Minus,
  Plus,
  ShieldCheck,
  ShoppingBag,
  Weight,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
  type HoneyFlowViewContext,
} from "./_shared/HoneyFlowShell";

function ProductContent({
  isDark,
  direction,
  t,
}: HoneyFlowViewContext) {
  const colors = isDark ? honeyFlowMockupTokens.dark : honeyFlowMockupTokens.light;
  const [quantity, setQuantity] = useState(1);
  const [isSaved, setIsSaved] = useState(false);
  const [added, setAdded] = useState(false);
  const [relatedSelected, setRelatedSelected] = useState(false);
  const isRtl = direction === "rtl";

  const text = {
    badge: t("عينة توضيحية", "Illustrative sample"),
    available: t("متوفر في المعاينة", "Available in preview"),
    product: relatedSelected
      ? t("عسل زهور الربيع", "Spring blossom honey")
      : t("عسل السدر", "Sidr honey"),
    type: relatedSelected
      ? t("عسل أحادي المصدر · عينة", "Single-origin honey · sample")
      : t("عسل أحادي المصدر · عينة", "Single-origin honey · sample"),
    about: t(
      "مساحة تعريف موجزة للمنتج. تُعرض التفاصيل النهائية بعد مراجعة بيانات المورد واعتمادها.",
      "A concise product introduction. Final details appear after supplier information is reviewed and approved.",
    ),
  };

  const iconButton: CSSProperties = {
    border: `1px solid ${colors.border}`,
    background: colors.card,
    color: colors.foreground,
    width: 36,
    height: 36,
    borderRadius: 13,
    display: "grid",
    placeItems: "center",
    cursor: "pointer",
  };

  return (
    <div dir={direction} style={{ color: colors.foreground }}>
      <div
        style={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          marginBottom: 12,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          {isRtl ? <ArrowRight size={15} /> : <ArrowLeft size={15} />}
          <span style={{ color: colors.mutedForeground, fontSize: 10 }}>
            {t("الكتالوج", "Catalog")}
          </span>
          <span style={{ color: colors.border, fontSize: 12 }}>/</span>
          <span style={{ color: colors.foreground, fontSize: 10, fontWeight: 600 }}>
            {t("تفاصيل المنتج", "Product details")}
          </span>
        </div>
        <button
          type="button"
          aria-label={isSaved ? t("إزالة من المحفوظات", "Remove from saved") : t("حفظ المنتج", "Save product")}
          aria-pressed={isSaved}
          onClick={() => setIsSaved((value) => !value)}
          style={{
            ...iconButton,
            color: isSaved ? colors.primary : colors.foreground,
            borderColor: isSaved ? colors.primary : colors.border,
          }}
        >
          <Heart size={16} fill={isSaved ? colors.primary : "none"} />
        </button>
      </div>

      <section
        aria-label={t("صورة المنتج", "Product image")}
        style={{
          height: 208,
          position: "relative",
          overflow: "hidden",
          borderRadius: 20,
          border: `1px solid ${colors.border}`,
          background: isDark
            ? "linear-gradient(145deg, #49351f 0%, #33271d 70%)"
            : "linear-gradient(145deg, #f6e5c4 0%, #f8efdf 72%)",
          display: "grid",
          placeItems: "center",
        }}
      >
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            width: 192,
            height: 192,
            border: `1px solid ${isDark ? "#735a37" : "#e2c891"}`,
            borderRadius: "50%",
            opacity: 0.6,
          }}
        />
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            insetInlineStart: 18,
            top: 24,
            color: isDark ? "#9b7842" : "#d9b970",
            opacity: 0.65,
          }}
        >
          <HoneycombMark />
        </div>
        <svg
          role="img"
          aria-label={t("رسم توضيحي لعبوة عسل", "Illustration of a honey jar")}
          width="128"
          height="170"
          viewBox="0 0 128 170"
          style={{ position: "relative", filter: "drop-shadow(0 12px 13px rgba(65, 43, 18, .19))" }}
        >
          <defs>
            <linearGradient id="honeyglass" x1="0" x2="1" y1="0" y2="1">
              <stop offset="0" stopColor="#f3c765" />
              <stop offset=".52" stopColor="#d89426" />
              <stop offset="1" stopColor="#a85e18" />
            </linearGradient>
            <linearGradient id="jarshine" x1="0" x2="1">
              <stop offset="0" stopColor="#fff4d5" stopOpacity=".75" />
              <stop offset=".34" stopColor="#fff4d5" stopOpacity=".08" />
              <stop offset="1" stopColor="#fff4d5" stopOpacity="0" />
            </linearGradient>
          </defs>
          <path d="M44 18h40v20c0 6 8 9 11 18l5 79c1 12-7 19-18 19H46c-11 0-19-7-18-19l5-79c1-9 11-12 11-18V18Z" fill="url(#honeyglass)" stroke="#8d571e" strokeWidth="2" />
          <path d="M44 18h40v16H44z" fill="#9a6b35" />
          <path d="M40 61c15 7 34 7 48 0l4 60c-16 8-39 8-55 0l3-60Z" fill="#f7e9c8" stroke="#ead3a2" strokeWidth="1.5" />
          <path d="M43 72c12 5 29 5 42 0v31c-12 5-29 5-42 0V72Z" fill="#f0dcb3" />
          <path d="M43 72c12 5 29 5 42 0" fill="none" stroke="#d8bd8b" />
          <path d="M42 24h5v25c0 7-7 9-8 17l-4 53c-.6 8 2 13 7 16" fill="none" stroke="url(#jarshine)" strokeLinecap="round" strokeWidth="6" />
          <path d="m64 78 10 6v12l-10 6-10-6V84l10-6Z" fill="none" stroke="#98611f" strokeWidth="1.4" />
          <path d="M64 83c2.3 2.5 3.1 4.3 3.1 5.8a3.1 3.1 0 1 1-6.2 0c0-1.5.8-3.3 3.1-5.8Z" fill="#b67b2e" />
          <text x="64" y="114" textAnchor="middle" fill="#705333" fontSize="6.5" fontFamily="sans-serif" letterSpacing=".8">HONEYFLOW</text>
        </svg>
        <span
          style={{
            position: "absolute",
            insetInlineStart: 11,
            bottom: 11,
            borderRadius: 999,
            padding: "6px 9px",
            background: colors.card,
            color: colors.foreground,
            fontSize: 9,
            fontWeight: 700,
            border: `1px solid ${colors.border}`,
          }}
        >
          {text.badge}
        </span>
        <span
          style={{
            position: "absolute",
            insetInlineEnd: 11,
            top: 11,
            display: "inline-flex",
            alignItems: "center",
            gap: 5,
            padding: "6px 8px",
            borderRadius: 999,
            background: colors.card,
            color: colors.foreground,
            fontSize: 9,
            fontWeight: 600,
            border: `1px solid ${colors.border}`,
          }}
        >
          <span style={{ width: 6, height: 6, borderRadius: 9, background: colors.primary }} />
          {text.available}
        </span>
      </section>

      <section style={{ padding: "14px 1px 12px" }}>
        <div
          style={{
            display: "flex",
            flexDirection: isRtl ? "row-reverse" : "row",
            alignItems: "flex-start",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <div style={{ minWidth: 0 }}>
            <div style={{ color: colors.mutedForeground, fontSize: 9, marginBottom: 4 }}>
              {text.type}
            </div>
            <h2
              style={{
                fontSize: 22,
                lineHeight: 1.2,
                letterSpacing: isRtl ? 0 : -0.5,
                margin: 0,
                fontWeight: 750,
              }}
            >
              {text.product}
            </h2>
          </div>
          <span
            style={{
              flexShrink: 0,
              padding: "5px 8px",
              borderRadius: 8,
              color: colors.foreground,
              background: colors.secondary,
              fontSize: 9,
              fontWeight: 700,
            }}
          >
            {t("بيانات تجريبية", "Sample listing")}
          </span>
        </div>
        <p
          style={{
            color: colors.mutedForeground,
            fontSize: 11,
            lineHeight: 1.65,
            margin: "8px 0 11px",
            textAlign: isRtl ? "right" : "left",
          }}
        >
          {text.about}
        </p>

        <div
          style={{
            display: "grid",
            gridTemplateColumns: "1fr 1fr",
            gap: 8,
          }}
        >
          <InfoTile
            label={t("الوزن · توضيحي", "Weight · illustrative")}
            value={t("٥٠٠ جم", "500 g")}
            colors={colors}
            icon="weight"
          />
          <InfoTile
            label={t("المنشأ · توضيحي", "Origin · illustrative")}
            value={t("منطقة تجريبية", "Sample region")}
            colors={colors}
            icon="origin"
          />
        </div>
      </section>

      <section
        style={{
          borderTop: `1px solid ${colors.border}`,
          borderBottom: `1px solid ${colors.border}`,
          padding: "10px 0",
          display: "flex",
          alignItems: "center",
          gap: 8,
          marginBottom: 11,
        }}
      >
        <ShieldCheck size={17} color={colors.primary} />
        <div style={{ minWidth: 0 }}>
          <div style={{ fontSize: 10, fontWeight: 700, marginBottom: 2 }}>
            {t("معلومات واضحة", "Clear product information")}
          </div>
          <div style={{ fontSize: 9, lineHeight: 1.45, color: colors.mutedForeground }}>
            {t(
              "الحقول المعروضة هنا للتصميم فقط وتحتاج إلى اعتماد.",
              "Fields shown here are design placeholders and require approval.",
            )}
          </div>
        </div>
      </section>

      <div
        style={{
          display: "flex",
          flexDirection: isRtl ? "row-reverse" : "row",
          alignItems: "center",
          gap: 9,
          padding: "11px 0 3px",
        }}
      >
        <div
          aria-label={t("تحديد الكمية", "Choose quantity")}
          style={{
            display: "flex",
            alignItems: "center",
            height: 42,
            border: `1px solid ${colors.border}`,
            borderRadius: 13,
            background: colors.card,
            overflow: "hidden",
          }}
        >
          <button
            type="button"
            aria-label={t("تقليل الكمية", "Decrease quantity")}
            onClick={() => setQuantity((value) => Math.max(1, value - 1))}
            style={{ ...iconButton, width: 34, height: 40, border: 0, borderRadius: 0 }}
          >
            <Minus size={14} />
          </button>
          <span
            aria-live="polite"
            style={{ width: 23, textAlign: "center", fontSize: 12, fontWeight: 700 }}
          >
            {quantity}
          </span>
          <button
            type="button"
            aria-label={t("زيادة الكمية", "Increase quantity")}
            onClick={() => setQuantity((value) => Math.min(9, value + 1))}
            style={{ ...iconButton, width: 34, height: 40, border: 0, borderRadius: 0 }}
          >
            <Plus size={14} />
          </button>
        </div>
        <button
          type="button"
          disabled={added}
          onClick={() => setAdded(true)}
          style={{
            flex: 1,
            minWidth: 0,
            height: 42,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            gap: 7,
            padding: "0 10px",
            border: 0,
            borderRadius: 13,
            background: colors.foreground,
            color: isDark ? colors.background : colors.card,
            fontSize: 11,
            fontWeight: 700,
            cursor: added ? "default" : "pointer",
          }}
        >
          {added ? <Check size={15} /> : <ShoppingBag size={15} />}
          {added
            ? t("أضيفت للمعاينة", "Added to preview")
            : t("أضف للسلة التجريبية", "Add to demo cart")}
        </button>
      </div>
      <div
        role="status"
        aria-live="polite"
        style={{
          minHeight: 16,
          paddingTop: 5,
          color: colors.mutedForeground,
          fontSize: 8,
          textAlign: "center",
        }}
      >
        {added
          ? t("تحديث محلي للمعاينة فقط — لا يتم حفظ طلب.", "Local preview state only — no order is saved.")
          : t(
              "السعر غير معروض حتى اعتماد قائمة الأسعار.",
              "Price hidden until an approved price list is available.",
            )}
      </div>

      <section aria-label={t("منتج ذو صلة", "Related item")} style={{ paddingTop: 7 }}>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            marginBottom: 7,
          }}
        >
          <h3 style={{ margin: 0, fontSize: 12, fontWeight: 700 }}>
            {t("من المجموعة نفسها", "From the same collection")}
          </h3>
          <span style={{ fontSize: 9, color: colors.mutedForeground }}>
            {t("١ منتج", "1 item")}
          </span>
        </div>
        <button
          type="button"
          onClick={() => {
            setRelatedSelected((value) => !value);
            setAdded(false);
          }}
          aria-pressed={relatedSelected}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            flexDirection: isRtl ? "row-reverse" : "row",
            textAlign: isRtl ? "right" : "left",
            gap: 10,
            padding: 9,
            border: `1px solid ${relatedSelected ? colors.primary : colors.border}`,
            borderRadius: 15,
            background: colors.card,
            color: colors.foreground,
            cursor: "pointer",
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 43,
              height: 43,
              flexShrink: 0,
              borderRadius: 12,
              display: "grid",
              placeItems: "center",
              color: colors.primaryForeground,
              background: colors.secondary,
            }}
          >
            <HoneycombMark small />
          </span>
          <span style={{ minWidth: 0, flex: 1 }}>
            <span style={{ display: "block", fontSize: 11, fontWeight: 700 }}>
              {t("عسل زهور الربيع", "Spring blossom honey")}
            </span>
            <span style={{ display: "block", marginTop: 3, color: colors.mutedForeground, fontSize: 9 }}>
              {t("عينة توضيحية · تفاصيل قيد المراجعة", "Illustrative sample · details under review")}
            </span>
          </span>
          {isRtl ? <ArrowLeft size={15} color={colors.mutedForeground} /> : <ArrowRight size={15} color={colors.mutedForeground} />}
        </button>
      </section>
    </div>
  );
}

function InfoTile({
  label,
  value,
  colors,
  icon,
}: {
  label: string;
  value: string;
  colors: (typeof honeyFlowMockupTokens)["light"];
  icon: "weight" | "origin";
}) {
  return (
    <div
      style={{
        padding: "9px 10px",
        border: `1px solid ${colors.border}`,
        borderRadius: 13,
        background: colors.card,
      }}
    >
      <div style={{ display: "flex", alignItems: "center", gap: 5, color: colors.mutedForeground }}>
        {icon === "weight" ? <Weight size={12} /> : <MapPin size={12} />}
        <span style={{ fontSize: 10, lineHeight: 1.45, marginBottom: 4 }}>{label}</span>
      </div>
      <div style={{ fontSize: 11, fontWeight: 700 }}>{value}</div>
    </div>
  );
}

function HoneycombMark({ small = false }: { small?: boolean }) {
  const size = small ? 23 : 58;
  return (
    <svg aria-hidden="true" width={size} height={size} viewBox="0 0 60 60" fill="none">
      <path d="m30 4 12 7v14l-12 7-12-7V11l12-7Zm18 31 8 5v10l-8 5-8-5V40l8-5ZM12 35l8 5v10l-8 5-8-5V40l8-5Z" stroke="currentColor" strokeWidth="1.6" />
      <path d="M30 14c3.4 3.6 4.5 6.1 4.5 8.2a4.5 4.5 0 1 1-9 0c0-2.1 1.1-4.6 4.5-8.2Z" fill="currentColor" />
    </svg>
  );
}

export function ProductDetails() {
  return (
    <HoneyFlowShell
      screenNumber="12"
      titleAr="تفاصيل المنتج"
      titleEn="Product details"
      activeTab="home"
      prototypeOnly
    >
      {(context) => <ProductContent {...context} />}
    </HoneyFlowShell>
  );
}
