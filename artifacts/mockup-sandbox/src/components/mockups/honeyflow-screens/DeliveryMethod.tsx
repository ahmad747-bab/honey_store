import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, Clock3, MapPin, ShieldCheck, Truck } from "lucide-react";
import { HoneyFlowShell, honeyFlowMockupTokens } from "./_shared/HoneyFlowShell";

export function DeliveryMethod() {
  const [previewSelected, setPreviewSelected] = useState(false);

  return (
    <HoneyFlowShell
      screenNumber="19"
      titleAr="طريقة التوصيل"
      titleEn="Delivery method"
      activeTab="cart"
      prototypeOnly
    >
      {({ locale, isDark, direction, t }) => {
        const palette = isDark ? honeyFlowMockupTokens.dark : honeyFlowMockupTokens.light;
        const isRtl = direction === "rtl";
        const Arrow = isRtl ? ArrowLeft : ArrowRight;
        const softLine = isDark ? "rgba(221,174,88,.19)" : "rgba(144,102,43,.14)";
        const panel = isDark ? "#382B1F" : "#FFF9EF";
        const faint = isDark ? "#493823" : "#F6E9D1";

        return (
          <div dir={direction} style={{ color: palette.foreground }}>
            <div style={{ display: "flex", alignItems: "center", gap: 7, marginBottom: 19 }}>
              {[
                { n: "01", label: t("العنوان", "Address"), done: true },
                { n: "02", label: t("التوصيل", "Delivery"), active: true },
                { n: "03", label: t("المراجعة", "Review") },
              ].map((step, i) => (
                <div key={step.n} style={{ display: "flex", alignItems: "center", gap: 7, flex: i < 2 ? 1 : "0 0 auto" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: 6, whiteSpace: "nowrap" }}>
                    <span style={{
                      width: 23, height: 23, borderRadius: 99, display: "grid", placeItems: "center",
                      background: step.done ? palette.primary : step.active ? palette.foreground : palette.muted,
                      color: step.done ? palette.primaryForeground : step.active ? palette.card : palette.mutedForeground,
                      fontSize: 9, fontWeight: 800,
                    }}>{step.done ? <Check size={12} strokeWidth={2.5} /> : step.n.slice(-1)}</span>
                    <span style={{ fontSize: 9, fontWeight: step.active ? 800 : 600, color: step.active ? palette.foreground : palette.mutedForeground }}>{step.label}</span>
                  </div>
                  {i < 2 && <span aria-hidden="true" style={{ height: 1, flex: 1, background: softLine }} />}
                </div>
              ))}
            </div>

            <section style={{
              position: "relative", overflow: "hidden", borderRadius: 19, padding: "17px 16px 16px",
              background: palette.foreground, color: palette.card, marginBottom: 14,
            }}>
              <div aria-hidden="true" style={{
                position: "absolute", insetInlineEnd: -20, top: -33, width: 150, height: 150,
                border: `1px solid ${isDark ? "rgba(221,174,88,.28)" : "rgba(212,154,53,.3)"}`,
                borderRadius: "50%",
              }}>
                <div style={{ position: "absolute", inset: 17, border: "1px solid rgba(212,154,53,.24)", borderRadius: "50%" }} />
                <div style={{ position: "absolute", inset: 37, border: "1px solid rgba(212,154,53,.2)", borderRadius: "50%" }} />
                <div style={{ position: "absolute", width: 7, height: 7, borderRadius: 9, background: palette.primary, top: 58, left: 37 }} />
                <div style={{ position: "absolute", width: 5, height: 5, borderRadius: 9, background: palette.primary, bottom: 35, right: 32 }} />
              </div>
              <div style={{ position: "relative", zIndex: 1, display: "flex", alignItems: "center", gap: 7, marginBottom: 10 }}>
                <span style={{ width: 23, height: 23, borderRadius: 8, display: "grid", placeItems: "center", background: "rgba(212,154,53,.18)", color: palette.primary }}>
                  <MapPin size={13} />
                </span>
                <span style={{ color: palette.primary, fontSize: 9, fontWeight: 800, letterSpacing: locale === "en" ? ".12em" : 0 }}>
                  {t("تغطية المنطقة", "ZONE COVERAGE")}
                </span>
              </div>
              <h2 style={{ position: "relative", zIndex: 1, fontSize: 19, lineHeight: 1.45, margin: "0 0 6px", maxWidth: 240, fontWeight: 800 }}>
                {t("نجهّز خيارات التوصيل لدمشق", "Delivery options for Damascus are being prepared")}
              </h2>
              <p style={{ position: "relative", zIndex: 1, fontSize: 11, lineHeight: 1.7, margin: 0, maxWidth: 260, color: isDark ? "#D8C9B4" : "#E8D9C1" }}>
                {t("ستظهر التغطية والتوفّر والرسوم بعد إعداد المنطقة واعتمادها.", "Coverage, availability and fees will appear only after the zone is set up and approved.")}
              </p>
              <div style={{
                position: "relative", zIndex: 1, display: "inline-flex", alignItems: "center", gap: 6,
                marginTop: 13, borderRadius: 99, padding: "6px 9px",
                border: "1px solid rgba(212,154,53,.32)", color: palette.primary, fontSize: 9, fontWeight: 700,
              }}>
                <Clock3 size={12} />
                {t("بانتظار إعداد المنطقة", "Zone setup pending")}
              </div>
            </section>

            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", margin: "0 1px 9px" }}>
              <div>
                <div style={{ fontSize: 13, fontWeight: 800 }}>{t("اختيار التوصيل", "Choose delivery")}</div>
                <div style={{ marginTop: 2, fontSize: 9, color: palette.mutedForeground }}>{t("معاينة محلية فقط", "Local preview only")}</div>
              </div>
              <span style={{ fontSize: 9, color: palette.mutedForeground }}>{t("غير مفعّل", "Not active")}</span>
            </div>

            <button
              type="button"
              aria-pressed={previewSelected}
              onClick={() => setPreviewSelected((value) => !value)}
              style={{
                width: "100%", textAlign: "start", display: "flex", alignItems: "center", gap: 11,
                padding: 12, borderRadius: 15, border: `1px solid ${previewSelected ? palette.primary : palette.border}`,
                background: palette.card, color: palette.foreground, cursor: "pointer",
                boxShadow: previewSelected ? `0 0 0 2px ${softLine}` : "none",
              }}
            >
              <span style={{ width: 39, height: 39, flexShrink: 0, display: "grid", placeItems: "center", borderRadius: 12, background: palette.secondary, color: palette.foreground }}>
                <Truck size={19} strokeWidth={1.7} />
              </span>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 11, fontWeight: 800 }}>{t("خيار التوصيل", "Delivery option")}</span>
                <span style={{ display: "block", marginTop: 3, fontSize: 9, lineHeight: 1.5, color: palette.mutedForeground }}>
                  {t("عنصر تجريبي — لا يحدد خدمة فعلية", "Preview item — does not choose a real service")}
                </span>
              </span>
              <span style={{
                width: 18, height: 18, flexShrink: 0, borderRadius: 99,
                border: `1.5px solid ${previewSelected ? palette.primary : palette.border}`,
                display: "grid", placeItems: "center",
                background: previewSelected ? palette.primary : "transparent",
                color: palette.primaryForeground,
              }}>{previewSelected ? <Check size={11} strokeWidth={3} /> : null}</span>
            </button>

            <div style={{
              marginTop: 11, display: "flex", gap: 9, alignItems: "flex-start", padding: "11px 12px",
              borderRadius: 13, background: panel, border: `1px solid ${palette.border}`,
            }}>
              <ShieldCheck size={15} style={{ color: palette.primary, flexShrink: 0, marginTop: 1 }} />
              <p style={{ margin: 0, color: palette.mutedForeground, fontSize: 9, lineHeight: 1.65 }}>
                {t("لن تُعرض أي طريقة أو رسوم قبل اعتماد إعدادات المنطقة. هذا الاختيار محلي ولا يرسل طلبًا.", "No method or fee is shown before zone setup is approved. This selection stays local and sends no order.")}
              </p>
            </div>

            <div style={{ marginTop: 17, paddingTop: 13, borderTop: `1px solid ${softLine}`, display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <span style={{ fontSize: 9, color: palette.mutedForeground }}>
                {previewSelected ? t("اختيار معاينة محفوظ على هذه الشاشة", "Preview selection held on this screen") : t("لم يتم اختيار شيء", "Nothing selected")}
              </span>
              <button
                type="button"
                onClick={() => setPreviewSelected((value) => !value)}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 7, border: 0, borderRadius: 12,
                  padding: "10px 12px", background: palette.foreground, color: palette.card,
                  fontSize: 10, fontWeight: 800, cursor: "pointer",
                }}
              >
                {previewSelected ? t("إلغاء الاختيار", "Clear preview") : t("تجربة الاختيار", "Try selection")}
                <Arrow size={14} />
              </button>
            </div>
          </div>
        );
      }}
    </HoneyFlowShell>
  );
}
