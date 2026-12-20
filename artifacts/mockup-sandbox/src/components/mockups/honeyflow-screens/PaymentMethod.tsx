import { useState } from "react";
import {
  Banknote,
  Check,
  ChevronLeft,
  ChevronRight,
  CircleAlert,
  CreditCard,
  LockKeyhole,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
} from "./_shared/HoneyFlowShell";

type PaymentChoice = "cod" | "sham" | null;

export function PaymentMethod() {
  const [selected, setSelected] = useState<PaymentChoice>(null);
  const [previewNotice, setPreviewNotice] = useState(false);

  return (
    <HoneyFlowShell
      screenNumber="20"
      titleAr="طريقة الدفع"
      titleEn="Payment method"
      activeTab="cart"
      prototypeOnly
    >
      {({ locale, isDark, direction, t }) => {
        const palette = isDark
          ? honeyFlowMockupTokens.dark
          : honeyFlowMockupTokens.light;
        const isRtl = direction === "rtl";
        const colors = {
          background: palette.background,
          foreground: palette.foreground,
          card: palette.card,
          primary: palette.primary,
          secondary: palette.secondary,
          muted: palette.muted,
          mutedForeground: palette.mutedForeground,
          border: palette.border,
        };
        const methods: Array<{
          id: Exclude<PaymentChoice, null>;
          title: string;
          subtitle: string;
          Icon: typeof Banknote;
        }> = [
          {
            id: "cod",
            title: t("الدفع عند الاستلام", "Cash on delivery"),
            subtitle: t(
              "الطريقة متاحة للمعاينة فقط",
              "Shown for preview only",
            ),
            Icon: Banknote,
          },
          {
            id: "sham",
            title: "Sham Cash",
            subtitle: t(
              "التعليمات والإعدادات قيد التجهيز",
              "Instructions and setup are pending",
            ),
            Icon: CreditCard,
          },
        ];

        return (
          <div
            dir={direction}
            style={{
              color: colors.foreground,
              fontFamily:
                locale === "ar"
                  ? "Cairo, system-ui, sans-serif"
                  : "DM Sans, system-ui, sans-serif",
              paddingBottom: 4,
            }}
          >
            <section
              aria-label={t("اختيار طريقة الدفع", "Choose a payment method")}
              style={{
                position: "relative",
                overflow: "hidden",
                borderRadius: 20,
                border: `1px solid ${colors.border}`,
                background: colors.card,
                padding: "18px 16px 16px",
                marginBottom: 14,
              }}
            >
              <div
                aria-hidden="true"
                style={{
                  position: "absolute",
                  insetInlineEnd: -25,
                  top: -32,
                  width: 104,
                  height: 104,
                  borderRadius: "50%",
                  border: `1px solid ${colors.border}`,
                  opacity: 0.75,
                }}
              />
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 11,
                  marginBottom: 16,
                }}
              >
                <div
                  style={{
                    width: 40,
                    height: 40,
                    borderRadius: 14,
                    background: colors.secondary,
                    color: colors.primary,
                    display: "grid",
                    placeItems: "center",
                    flexShrink: 0,
                  }}
                >
                  <LockKeyhole size={19} strokeWidth={1.8} />
                </div>
                <div>
                  <div style={{ fontSize: 15, lineHeight: 1.35, fontWeight: 750 }}>
                    {t("اختر طريقة الدفع", "Choose how to pay")}
                  </div>
                  <div
                    style={{
                      color: colors.mutedForeground,
                      fontSize: 10,
                      marginTop: 3,
                    }}
                  >
                    {t("الخطوة ٣ من ٣", "Step 3 of 3")}
                  </div>
                </div>
              </div>

              <div
                aria-hidden="true"
                style={{
                  height: 4,
                  borderRadius: 8,
                  background: colors.muted,
                  overflow: "hidden",
                  marginBottom: 14,
                }}
              >
                <div
                  style={{
                    height: "100%",
                    width: "100%",
                    background: colors.primary,
                    borderRadius: 8,
                    opacity: 0.8,
                  }}
                />
              </div>
              <p
                style={{
                  fontSize: 11,
                  lineHeight: 1.65,
                  color: colors.mutedForeground,
                  margin: 0,
                }}
              >
                {t(
                  "اختر خيارًا للمعاينة. إعدادات الدفع والتعليمات لم تكتمل بعد.",
                  "Select an option to preview it. Payment setup and instructions are not ready yet.",
                )}
              </p>
            </section>

            <div
              style={{
                display: "flex",
                alignItems: "baseline",
                justifyContent: "space-between",
                margin: "19px 2px 10px",
                gap: 8,
              }}
            >
              <h2 style={{ fontSize: 13, margin: 0, fontWeight: 750 }}>
                {t("الخيارات المتاحة", "Available options")}
              </h2>
              <span
                style={{
                  fontSize: 9,
                  color: colors.mutedForeground,
                  letterSpacing: locale === "en" ? "0.06em" : undefined,
                }}
              >
                {t("معاينة فقط", "PREVIEW ONLY")}
              </span>
            </div>

            <div style={{ display: "grid", gap: 9 }}>
              {methods.map(({ id, title, subtitle, Icon }) => {
                const active = selected === id;
                return (
                  <button
                    key={id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => {
                      setSelected(id);
                      setPreviewNotice(false);
                    }}
                    style={{
                      width: "100%",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                      textAlign: isRtl ? "right" : "left",
                      border: `1px solid ${active ? colors.primary : colors.border}`,
                      borderRadius: 16,
                      background: active ? colors.secondary : colors.card,
                      color: colors.foreground,
                      padding: "13px 12px",
                      font: "inherit",
                      cursor: "pointer",
                      transition: "transform 140ms ease, opacity 140ms ease",
                    }}
                  >
                    <span
                      style={{
                        width: 38,
                        height: 38,
                        flexShrink: 0,
                        display: "grid",
                        placeItems: "center",
                        borderRadius: 13,
                        background: active ? colors.card : colors.muted,
                        color: colors.primary,
                      }}
                    >
                      <Icon size={19} strokeWidth={1.8} />
                    </span>
                    <span style={{ minWidth: 0, flex: 1 }}>
                      <span
                        style={{
                          display: "block",
                          fontSize: 12,
                          fontWeight: 750,
                          lineHeight: 1.4,
                        }}
                      >
                        {title}
                      </span>
                      <span
                        style={{
                          display: "block",
                          color: colors.mutedForeground,
                          fontSize: 9,
                          marginTop: 4,
                          lineHeight: 1.45,
                        }}
                      >
                        {subtitle}
                      </span>
                    </span>
                    <span
                      aria-hidden="true"
                      style={{
                        width: 19,
                        height: 19,
                        flexShrink: 0,
                        borderRadius: "50%",
                        border: `1.5px solid ${active ? colors.primary : colors.border}`,
                        background: active ? colors.primary : "transparent",
                        color: colors.card,
                        display: "grid",
                        placeItems: "center",
                      }}
                    >
                      {active ? <Check size={12} strokeWidth={3} /> : null}
                    </span>
                  </button>
                );
              })}
            </div>

            <div
              role="note"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 9,
                padding: "11px 12px",
                marginTop: 13,
                background: colors.muted,
                border: `1px solid ${colors.border}`,
                borderRadius: 14,
              }}
            >
              <CircleAlert
                size={16}
                style={{ flexShrink: 0, marginTop: 1, color: colors.primary }}
              />
              <div>
                <div style={{ fontSize: 10, fontWeight: 750, lineHeight: 1.5 }}>
                  {t("الإعدادات قيد التجهيز", "Configuration pending")}
                </div>
                <div
                  style={{
                    fontSize: 9,
                    color: colors.mutedForeground,
                    lineHeight: 1.6,
                    marginTop: 3,
                  }}
                >
                  {t(
                    "لا توجد تعليمات دفع متاحة الآن. لا تتم معالجة أي دفعة أو تأكيدها في هذه المعاينة.",
                    "Payment instructions are not available yet. No payment is processed or confirmed in this preview.",
                  )}
                </div>
              </div>
            </div>

            {previewNotice ? (
              <div
                role="status"
                style={{
                  marginTop: 10,
                  borderRadius: 12,
                  padding: "9px 11px",
                  background: colors.secondary,
                  color: colors.foreground,
                  fontSize: 10,
                  lineHeight: 1.55,
                }}
              >
                {t(
                  "تم تحديث الاختيار للمعاينة فقط؛ لم يتم حفظه أو إرسال أي دفعة.",
                  "Selection updated for preview only; nothing was saved and no payment was sent.",
                )}
              </div>
            ) : null}

            <button
              type="button"
              aria-label={t("متابعة المعاينة فقط", "Continue preview only")}
              onClick={() => setPreviewNotice(true)}
              style={{
                width: "100%",
                minHeight: 46,
                marginTop: 15,
                border: 0,
                borderRadius: 15,
                background: colors.foreground,
                color: colors.card,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 8,
                fontFamily: "inherit",
                fontWeight: 750,
                fontSize: 11,
                cursor: "pointer",
              }}
            >
              {t("متابعة المعاينة", "Continue preview")}
              {isRtl ? (
                <ChevronLeft size={16} />
              ) : (
                <ChevronRight size={16} />
              )}
            </button>
            <div
              style={{
                textAlign: "center",
                fontSize: 9,
                lineHeight: 1.5,
                color: colors.mutedForeground,
                marginTop: 9,
              }}
            >
              {t(
                "تفاعل تجريبي — لا يتم إنشاء طلب أو تأكيد دفع.",
                "Preview interaction — no order or payment confirmation is created.",
              )}
            </div>
          </div>
        );
      }}
    </HoneyFlowShell>
  );
}
