import { useState, type CSSProperties } from "react";
import {
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  Minus,
  Plus,
  ShoppingBasket,
  Trash2,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
} from "./_shared/HoneyFlowShell";

export function Cart() {
  const [quantity, setQuantity] = useState(1);
  const [hasItem, setHasItem] = useState(true);
  const [notice, setNotice] = useState(false);

  return (
    <HoneyFlowShell
      screenNumber="15"
      titleAr="السلة"
      titleEn="Cart"
      activeTab="cart"
      prototypeOnly
    >
      {({ isDark, direction, t }) => {
        const colors = isDark
          ? honeyFlowMockupTokens.dark
          : honeyFlowMockupTokens.light;
        const rtl = direction === "rtl";
        const row: CSSProperties = {
          display: "flex",
          alignItems: "center",
          flexDirection: rtl ? "row-reverse" : "row",
        };
        const text: CSSProperties = {
          color: colors.foreground,
          textAlign: rtl ? "right" : "left",
          direction,
        };

        return (
          <div
            dir={direction}
            style={{
              color: colors.foreground,
              display: "flex",
              flexDirection: "column",
              gap: 13,
              paddingBottom: 10,
            }}
          >
            <div style={{ ...row, justifyContent: "space-between", gap: 8 }}>
              <div>
                <div style={{ ...text, fontSize: 11, fontWeight: 800 }}>
                  {t("مراجعة هادئة قبل المتابعة", "A clear look before you continue")}
                </div>
                <div style={{ ...text, color: colors.mutedForeground, fontSize: 9, marginTop: 3 }}>
                  {t("هذه معاينة محلية للسلة", "This is a local cart preview")}
                </div>
              </div>
              <div
                aria-hidden="true"
                style={{
                  width: 38,
                  height: 38,
                  flexShrink: 0,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 13,
                  background: colors.secondary,
                  color: colors.primary,
                }}
              >
                <ShoppingBasket size={19} />
              </div>
            </div>

            {hasItem ? (
              <section
                aria-label={t("عنصر توضيحي في السلة", "Illustrative cart item")}
                style={{
                  padding: 12,
                  borderRadius: 17,
                  border: `1px solid ${colors.border}`,
                  background: colors.card,
                  boxShadow: `0 5px 16px ${isDark ? "rgba(0,0,0,.12)" : "rgba(93,63,27,.05)"}`,
                }}
              >
                <div style={{ ...row, gap: 11, alignItems: "flex-start" }}>
                  <div
                    aria-hidden="true"
                    style={{
                      width: 66,
                      height: 72,
                      flexShrink: 0,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: 13,
                      background: `linear-gradient(145deg, ${colors.secondary}, ${colors.muted})`,
                    }}
                  >
                    <HoneyJar color={colors.primary} />
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div
                      style={{
                        ...row,
                        justifyContent: "space-between",
                        gap: 6,
                        alignItems: "flex-start",
                      }}
                    >
                      <strong style={{ ...text, fontSize: 12, lineHeight: 1.5 }}>
                        {t("عسل زهور موسمية", "Seasonal blossom honey")}
                      </strong>
                      <span
                        style={{
                          flexShrink: 0,
                          padding: "4px 7px",
                          borderRadius: 99,
                          background: colors.secondary,
                          color: colors.foreground,
                          fontSize: 8,
                          fontWeight: 800,
                        }}
                      >
                        {t("توضيحي", "Illustrative")}
                      </span>
                    </div>
                    <div style={{ ...text, color: colors.mutedForeground, fontSize: 9, marginTop: 2 }}>
                      {t("عنصر تجريبي للعرض فقط", "A sample item for display only")}
                    </div>
                    <div style={{ ...row, justifyContent: "space-between", marginTop: 12 }}>
                      <div
                        aria-label={t("الكمية", "Quantity")}
                        style={{
                          ...row,
                          gap: 2,
                          border: `1px solid ${colors.border}`,
                          borderRadius: 10,
                          padding: 3,
                        }}
                      >
                        <button
                          type="button"
                          aria-label={t("تقليل الكمية", "Decrease quantity")}
                          disabled={quantity <= 1}
                          onClick={() => setQuantity((current) => Math.max(1, current - 1))}
                          style={iconButton(colors, quantity <= 1)}
                        >
                          <Minus size={13} />
                        </button>
                        <span style={{ minWidth: 20, textAlign: "center", fontSize: 11, fontWeight: 800 }}>
                          {quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={t("زيادة الكمية", "Increase quantity")}
                          onClick={() => setQuantity((current) => current + 1)}
                          style={iconButton(colors)}
                        >
                          <Plus size={13} />
                        </button>
                      </div>
                      <button
                        type="button"
                        aria-label={t("إزالة العنصر التوضيحي", "Remove illustrative item")}
                        onClick={() => {
                          setHasItem(false);
                          setNotice(false);
                        }}
                        style={{
                          ...row,
                          gap: 5,
                          padding: "6px 3px",
                          border: 0,
                          background: "transparent",
                          color: colors.mutedForeground,
                          font: "inherit",
                          fontSize: 9,
                          cursor: "pointer",
                        }}
                      >
                        <Trash2 size={13} />
                        {t("إزالة", "Remove")}
                      </button>
                    </div>
                  </div>
                </div>
              </section>
            ) : (
              <section
                style={{
                  padding: "22px 16px",
                  textAlign: "center",
                  border: `1px dashed ${colors.border}`,
                  borderRadius: 17,
                  background: colors.card,
                }}
              >
                <div style={{ color: colors.primary, marginBottom: 8 }}>
                  <ShoppingBasket size={25} />
                </div>
                <strong style={{ ...text, display: "block", fontSize: 12 }}>
                  {t("سلتك فارغة", "Your cart is empty")}
                </strong>
                <p style={{ ...text, color: colors.mutedForeground, fontSize: 9, lineHeight: 1.6, margin: "5px 0 13px" }}>
                  {t("أزلنا العنصر التوضيحي من هذه المعاينة.", "The illustrative item was removed from this preview.")}
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setHasItem(true);
                    setQuantity(1);
                    setNotice(false);
                  }}
                  style={primaryButton(colors)}
                >
                  {t("استعادة العنصر التوضيحي", "Restore illustrative item")}
                </button>
              </section>
            )}

            <section
              style={{
                padding: "12px 13px",
                borderRadius: 15,
                background: colors.secondary,
                border: `1px solid ${colors.border}`,
              }}
            >
              <div style={{ ...row, gap: 8, alignItems: "flex-start" }}>
                <AlertCircle size={16} color={colors.primary} style={{ flexShrink: 0, marginTop: 1 }} />
                <div>
                  <strong style={{ ...text, display: "block", fontSize: 10 }}>
                    {t("السعر بانتظار التأكيد", "Price pending confirmation")}
                  </strong>
                  <p style={{ ...text, color: colors.mutedForeground, fontSize: 9, lineHeight: 1.55, margin: "4px 0 0" }}>
                    {t(
                      "لا نعرض سعرًا أو إجماليًا هنا. ستتوفر معلومات السعر بعد تأكيدها.",
                      "No item price or total is shown here. Price information will appear once confirmed.",
                    )}
                  </p>
                </div>
              </div>
            </section>

            <section
              style={{
                padding: "12px 13px",
                borderRadius: 15,
                border: `1px solid ${colors.border}`,
                background: colors.card,
              }}
            >
              <div style={{ ...row, justifyContent: "space-between", gap: 8 }}>
                <span style={{ ...text, fontSize: 10, fontWeight: 750 }}>
                  {t("ملخص السلة", "Cart summary")}
                </span>
                <span style={{ color: colors.mutedForeground, fontSize: 8 }}>
                  {hasItem ? t("عنصر توضيحي", "Illustrative item") : t("لا توجد عناصر", "No items")}
                </span>
              </div>
              <div style={{ height: 1, background: colors.border, margin: "10px 0" }} />
              <div style={{ ...row, justifyContent: "space-between", gap: 8 }}>
                <span style={{ ...text, color: colors.mutedForeground, fontSize: 9 }}>
                  {t("الإجمالي", "Total")}
                </span>
                <span style={{ ...text, color: colors.mutedForeground, fontSize: 9, fontWeight: 700 }}>
                  {t("بانتظار تأكيد السعر", "Pending price confirmation")}
                </span>
              </div>
            </section>

            {notice ? (
              <div
                role="status"
                style={{
                  padding: "9px 11px",
                  borderRadius: 11,
                  background: colors.muted,
                  color: colors.foreground,
                  fontSize: 9,
                  lineHeight: 1.5,
                  textAlign: rtl ? "right" : "left",
                }}
              >
                {t(
                  "هذه معاينة فقط؛ لم يتم إنشاء طلب أو إرسال أي بيانات.",
                  "Preview only; no order was created and no data was sent.",
                )}
              </div>
            ) : null}

            <button
              type="button"
              onClick={() => setNotice(true)}
              style={{
                ...primaryButton(colors),
                minHeight: 44,
                opacity: hasItem ? 1 : 0.58,
              }}
            >
              {t("متابعة المعاينة", "Continue preview")}
              {rtl ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
            </button>

            <div style={{ ...row, gap: 6, justifyContent: "center", color: colors.mutedForeground, fontSize: 8 }}>
              <span>{t("تحكم محلي فقط", "Local controls only")}</span>
              <span aria-hidden="true">·</span>
              <span>{t("لا يتم حفظ تغييرات", "Changes are not saved")}</span>
            </div>
          </div>
        );
      }}
    </HoneyFlowShell>
  );
}

function iconButton(
  colors: (typeof honeyFlowMockupTokens)["light"],
  disabled = false,
): CSSProperties {
  return {
    width: 25,
    height: 25,
    display: "grid",
    placeItems: "center",
    border: 0,
    borderRadius: 7,
    background: "transparent",
    color: colors.foreground,
    opacity: disabled ? 0.38 : 1,
    cursor: disabled ? "not-allowed" : "pointer",
  };
}

function primaryButton(colors: (typeof honeyFlowMockupTokens)["light"]): CSSProperties {
  return {
    minHeight: 36,
    display: "inline-flex",
    alignItems: "center",
    justifyContent: "center",
    gap: 7,
    padding: "8px 13px",
    border: 0,
    borderRadius: 12,
    background: colors.primary,
    color: colors.primaryForeground,
    font: "inherit",
    fontSize: 10,
    fontWeight: 800,
    cursor: "pointer",
  };
}

function HoneyJar({ color }: { color: string }) {
  return (
    <svg width="42" height="48" viewBox="0 0 42 48" fill="none" aria-hidden="true">
      <path d="M14 5h14v6H14z" fill={color} opacity=".78" />
      <path d="M12 11h18l3 6v20a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V17l3-6Z" fill={color} opacity=".28" stroke={color} strokeWidth="1.6" />
      <path d="M10 27c5-3 12 3 23-1v11a4 4 0 0 1-4 4H13a4 4 0 0 1-4-4V28l1-1Z" fill={color} opacity=".78" />
      <path d="M15 19h12" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity=".75" />
      <path d="M18 23h6" stroke={color} strokeWidth="1.5" strokeLinecap="round" opacity=".75" />
    </svg>
  );
}
