import { useState, type CSSProperties } from "react";
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Clock3,
  MapPin,
  Minus,
  PackageCheck,
  Plus,
  ShieldCheck,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
  type HoneyFlowViewContext,
} from "./_shared/HoneyFlowShell";

type SampleLine = {
  id: string;
  nameAr: string;
  nameEn: string;
  detailAr: string;
  detailEn: string;
  quantity: number;
  mark: string;
};

const initialLines: SampleLine[] = [
  {
    id: "sidr",
    nameAr: "عسل سدر",
    nameEn: "Sidr honey",
    detailAr: "حجم توضيحي",
    detailEn: "Illustrative size",
    quantity: 1,
    mark: "س",
  },
  {
    id: "wildflower",
    nameAr: "عسل أزهار",
    nameEn: "Wildflower honey",
    detailAr: "حجم توضيحي",
    detailEn: "Illustrative size",
    quantity: 2,
    mark: "ز",
  },
];

function OrderReviewContent({
  locale,
  isDark,
  direction,
  t,
}: HoneyFlowViewContext) {
  const palette = isDark ? honeyFlowMockupTokens.dark : honeyFlowMockupTokens.light;
  const [lines, setLines] = useState(initialLines);
  const [expanded, setExpanded] = useState(true);
  const [notice, setNotice] = useState(false);
  const isArabic = locale === "ar";
  const text = (ar: string, en: string) => t(ar, en);
  const softBorder = `1px solid ${palette.border}`;
  const alignment = isArabic ? "right" : "left";

  const updateQuantity = (id: string, delta: number) => {
    setLines((current) =>
      current
        .map((line) =>
          line.id === id
            ? { ...line, quantity: Math.max(1, line.quantity + delta) }
            : line,
        )
        .filter((line) => line.quantity > 0),
    );
  };
  const removeLine = (id: string) =>
    setLines((current) => current.filter((line) => line.id !== id));

  const card: CSSProperties = {
    border: softBorder,
    borderRadius: 16,
    background: palette.card,
  };
  const sectionTitle: CSSProperties = {
    margin: 0,
    fontSize: 12,
    fontWeight: 750,
    lineHeight: 1.4,
    textAlign: alignment,
  };
  const muted: CSSProperties = {
    color: palette.mutedForeground,
    fontSize: 9,
    lineHeight: 1.5,
    textAlign: alignment,
  };

  return (
    <div
      dir={direction}
      style={{
        display: "flex",
        flexDirection: "column",
        gap: 11,
        paddingBottom: 6,
        color: palette.foreground,
        fontFamily: "inherit",
      }}
    >
      <div
        role="note"
        style={{
          display: "flex",
          alignItems: "flex-start",
          gap: 8,
          padding: "10px 11px",
          border: `1px solid ${palette.primary}77`,
          borderRadius: 13,
          background: palette.secondary,
        }}
      >
        <AlertCircle size={16} style={{ flexShrink: 0, marginTop: 1 }} color={palette.foreground} />
        <div>
          <div style={{ fontSize: 10, fontWeight: 750, lineHeight: 1.4 }}>
            {text("مراجعة تجريبية — الأسعار والتوصيل غير معتمدين", "Preview review — prices and delivery are not approved")}
          </div>
          <div style={{ ...muted, marginTop: 3 }}>
            {text(
              "هذه بيانات توضيحية فقط. لا يوجد إجمالي نهائي ولا يمكن إرسال طلب.",
              "All entries are illustrative. No final total is available and an order cannot be submitted.",
            )}
          </div>
        </div>
      </div>

      <section style={{ ...card, overflow: "hidden" }}>
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((value) => !value)}
          style={{
            width: "100%",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            border: 0,
            padding: "12px 13px",
            color: palette.foreground,
            background: "transparent",
            fontFamily: "inherit",
            textAlign: "start",
            cursor: "pointer",
          }}
        >
          <span style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <ShoppingBasket size={16} color={palette.primary} />
            <span style={sectionTitle}>{text("عناصر السلة", "Basket items")}</span>
            <span
              style={{
                padding: "2px 6px",
                borderRadius: 999,
                background: palette.secondary,
                color: palette.foreground,
                fontSize: 8,
                fontWeight: 700,
              }}
            >
              {text("عينات", "SAMPLES")}
            </span>
          </span>
          <span style={{ display: "flex", alignItems: "center", gap: 7 }}>
            <span style={{ ...muted, whiteSpace: "nowrap" }}>
              {text(`${lines.length} عناصر`, `${lines.length} items`)}
            </span>
            {expanded ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </span>
        </button>
        {expanded ? (
          <div style={{ padding: "0 11px 11px", display: "grid", gap: 8 }}>
            {lines.length ? (
              lines.map((line) => (
                <article
                  key={line.id}
                  style={{
                    display: "grid",
                    gridTemplateColumns: "40px minmax(0,1fr) auto",
                    alignItems: "center",
                    gap: 9,
                    padding: "9px 8px",
                    borderRadius: 12,
                    background: palette.background,
                    border: `1px solid ${palette.border}`,
                  }}
                >
                  <div
                    aria-hidden="true"
                    style={{
                      width: 40,
                      height: 44,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: 11,
                      color: palette.primaryForeground,
                      background: palette.primary,
                      fontSize: 15,
                      fontWeight: 800,
                    }}
                  >
                    {line.mark}
                  </div>
                  <div style={{ minWidth: 0 }}>
                    <div style={{ fontSize: 10, fontWeight: 750, lineHeight: 1.4 }}>
                      {text(line.nameAr, line.nameEn)}
                    </div>
                    <div style={{ ...muted, marginTop: 2 }}>
                      {text(line.detailAr, line.detailEn)}
                    </div>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        gap: 5,
                        marginTop: 5,
                        color: palette.mutedForeground,
                        fontSize: 8,
                      }}
                    >
                      <span
                        style={{
                          padding: "2px 5px",
                          borderRadius: 5,
                          background: palette.secondary,
                          color: palette.foreground,
                          fontWeight: 700,
                        }}
                      >
                        {text("عنصر توضيحي", "ILLUSTRATIVE")}
                      </span>
                      <span>{text("السعر غير معتمد", "Price not approved")}</span>
                    </div>
                  </div>
                  <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 5 }}>
                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        border: softBorder,
                        borderRadius: 9,
                        background: palette.card,
                      }}
                    >
                      <button
                        type="button"
                        aria-label={text("تقليل الكمية", "Decrease quantity")}
                        onClick={() => updateQuantity(line.id, -1)}
                        style={iconButton(palette)}
                      >
                        <Minus size={11} />
                      </button>
                      <span style={{ minWidth: 17, textAlign: "center", fontSize: 9, fontWeight: 700 }}>
                        {line.quantity}
                      </span>
                      <button
                        type="button"
                        aria-label={text("زيادة الكمية", "Increase quantity")}
                        onClick={() => updateQuantity(line.id, 1)}
                        style={iconButton(palette)}
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                    <button
                      type="button"
                      aria-label={text("إزالة العنصر التوضيحي", "Remove illustrative item")}
                      onClick={() => removeLine(line.id)}
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 3,
                        border: 0,
                        padding: 2,
                        color: palette.mutedForeground,
                        background: "transparent",
                        fontFamily: "inherit",
                        fontSize: 8,
                        cursor: "pointer",
                      }}
                    >
                      <Trash2 size={10} />
                      {text("إزالة", "Remove")}
                    </button>
                  </div>
                </article>
              ))
            ) : (
              <div
                style={{
                  padding: "17px 12px",
                  border: `1px dashed ${palette.border}`,
                  borderRadius: 12,
                  color: palette.mutedForeground,
                  textAlign: "center",
                  fontSize: 10,
                  lineHeight: 1.6,
                }}
              >
                {text("أزلت جميع العناصر التوضيحية من المعاينة.", "You removed all illustrative items from this preview.")}
              </div>
            )}
          </div>
        ) : null}
      </section>

      <section style={{ ...card, padding: 12 }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <MapPin size={16} color={palette.primary} />
            <h2 style={sectionTitle}>{text("عنوان التسليم", "Delivery address")}</h2>
          </div>
          <span
            style={{
              padding: "4px 7px",
              borderRadius: 7,
              color: palette.foreground,
              background: palette.secondary,
              fontSize: 8,
              fontWeight: 700,
            }}
          >
            {text("غير مهيأ", "NOT SET")}
          </span>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "flex-start",
            gap: 9,
            marginTop: 10,
            padding: "10px",
            borderRadius: 11,
            background: palette.background,
          }}
        >
          <div style={{ color: palette.mutedForeground, paddingTop: 1 }}><PackageCheck size={15} /></div>
          <div>
            <div style={{ fontSize: 9, fontWeight: 700 }}>
              {text("لا يوجد عنوان محفوظ في هذه المعاينة", "No saved address in this preview")}
            </div>
            <div style={{ ...muted, marginTop: 3 }}>
              {text("المنطقة وطريقة التسليم قيد الاعتماد.", "Delivery area and setup are pending approval.")}
            </div>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setNotice((value) => !value)}
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            width: "100%",
            marginTop: 9,
            padding: "8px 0 0",
            border: 0,
            borderTop: softBorder,
            color: palette.foreground,
            background: "transparent",
            fontFamily: "inherit",
            fontSize: 9,
            fontWeight: 700,
            cursor: "pointer",
          }}
        >
          <span>{text("إضافة عنوان", "Add an address")}</span>
          <span style={{ color: palette.primary }}>
            {text("معاينة فقط", "Preview only")}
          </span>
        </button>
        {notice ? (
          <div
            role="status"
            style={{
              marginTop: 8,
              padding: "8px 9px",
              borderRadius: 9,
              background: palette.secondary,
              color: palette.foreground,
              fontSize: 9,
              lineHeight: 1.55,
            }}
          >
            {text("إدخال العنوان غير متاح هنا؛ لا تحفظ هذه المعاينة أي بيانات شخصية.", "Address entry is unavailable here; this preview does not save personal information.")}
          </div>
        ) : null}
      </section>

      <section style={{ ...card, padding: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <Clock3 size={16} color={palette.primary} />
          <h2 style={sectionTitle}>{text("التوصيل", "Delivery")}</h2>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8, marginTop: 10 }}>
          <div>
            <div style={{ fontSize: 9, fontWeight: 700 }}>
              {text("التكلفة والموعد", "Fee and timing")}
            </div>
            <div style={{ ...muted, marginTop: 3 }}>
              {text("لم يتم اعتماد إعدادات التوصيل بعد.", "Delivery settings have not been approved.")}
            </div>
          </div>
          <span style={{ fontSize: 9, fontWeight: 700, color: palette.mutedForeground }}>
            {text("غير متاح", "Not available")}
          </span>
        </div>
      </section>

      <section style={{ ...card, padding: 12 }}>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <ShieldCheck size={16} color={palette.primary} />
          <h2 style={sectionTitle}>{text("طريقة الدفع", "Payment method")}</h2>
        </div>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginTop: 10,
            padding: "9px 10px",
            borderRadius: 10,
            background: palette.background,
          }}
        >
          <span style={{ fontSize: 9, fontWeight: 650 }}>
            {text("لم يتم اختيار طريقة دفع", "No payment method selected")}
          </span>
          <span style={{ fontSize: 8, color: palette.mutedForeground }}>
            {text("غير مهيأ", "Not configured")}
          </span>
        </div>
        <div style={{ ...muted, marginTop: 7 }}>
          {text("لا توجد عملية دفع أو تأكيد في هذا النموذج.", "No payment or confirmation takes place in this prototype.")}
        </div>
      </section>

      <section
        aria-label={text("ملخص التكلفة غير متاح", "Cost summary unavailable")}
        style={{
          padding: "12px",
          border: `1px dashed ${palette.primary}99`,
          borderRadius: 15,
          background: palette.secondary,
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: 11, fontWeight: 750 }}>
            {text("ملخص الطلب", "Order summary")}
          </div>
          <span style={{ fontSize: 8, fontWeight: 750, letterSpacing: ".04em" }}>
            {text("قيد الاعتماد", "PENDING APPROVAL")}
          </span>
        </div>
        <div style={{ ...muted, marginTop: 6 }}>
          {text(
            "لن يظهر إجمالي قبل اعتماد أسعار المنتجات ورسوم التوصيل.",
            "No total is shown until product prices and delivery fees are approved.",
          )}
        </div>
        <div
          style={{
            marginTop: 10,
            paddingTop: 9,
            borderTop: `1px solid ${palette.primary}55`,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            fontSize: 9,
            fontWeight: 750,
          }}
        >
          <span>{text("الإجمالي", "Total")}</span>
          <span>{text("غير متاح بعد", "Not available yet")}</span>
        </div>
      </section>

      <button
        type="button"
        disabled
        aria-disabled="true"
        style={{
          minHeight: 43,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          gap: 7,
          border: 0,
          borderRadius: 13,
          color: palette.mutedForeground,
          background: palette.muted,
          fontFamily: "inherit",
          fontSize: 10,
          fontWeight: 750,
          cursor: "not-allowed",
          opacity: 0.9,
        }}
      >
        <ShieldCheck size={15} />
        {text("إرسال الطلب غير متاح في المعاينة", "Order submission unavailable in preview")}
      </button>
      <div style={{ ...muted, textAlign: "center", marginTop: -5 }}>
        {text("يتطلب الإطلاق التجاري اعتماد الأسعار والتوصيل أولًا.", "Commercial checkout requires approved prices and delivery setup.")}
      </div>
    </div>
  );
}

function iconButton(palette: (typeof honeyFlowMockupTokens)["light"]): CSSProperties {
  return {
    width: 23,
    height: 24,
    display: "grid",
    placeItems: "center",
    padding: 0,
    border: 0,
    color: palette.foreground,
    background: "transparent",
    cursor: "pointer",
  };
}

export function Checkout() {
  return (
    <HoneyFlowShell
      screenNumber="17"
      titleAr="مراجعة الطلب"
      titleEn="Order review"
      activeTab="cart"
      prototypeOnly
    >
      {(context) => <OrderReviewContent {...context} />}
    </HoneyFlowShell>
  );
}
