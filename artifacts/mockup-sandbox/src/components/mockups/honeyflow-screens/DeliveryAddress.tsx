import { useState } from "react";
import { MapPin, Navigation2, ShieldCheck } from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
} from "./_shared/HoneyFlowShell";

type AddressFieldProps = {
  id: string;
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  direction: "rtl" | "ltr";
  optional?: boolean;
  inputMode?: "text" | "tel";
};

function AddressField({
  id,
  label,
  placeholder,
  value,
  onChange,
  direction,
  optional = false,
  inputMode = "text",
}: AddressFieldProps) {
  return (
    <label
      htmlFor={id}
      style={{
        display: "grid",
        gap: 6,
        color: "var(--ink)",
        fontSize: 11,
        fontWeight: 700,
      }}
    >
      <span style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
        <span>{label}</span>
        {optional ? (
          <span style={{ color: "var(--muted)", fontWeight: 500 }}>
            {direction === "rtl" ? "اختياري" : "Optional"}
          </span>
        ) : null}
      </span>
      <input
        id={id}
        inputMode={inputMode}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        aria-label={label}
        style={{
          boxSizing: "border-box",
          width: "100%",
          height: 43,
          border: "1px solid var(--line)",
          borderRadius: 12,
          outline: "none",
          background: "var(--surface)",
          color: "var(--ink)",
          padding: "0 12px",
          fontFamily: "inherit",
          fontSize: 12,
          fontWeight: 500,
          lineHeight: 1.3,
          textAlign: direction === "rtl" ? "right" : "left",
          direction,
        }}
      />
    </label>
  );
}

export function DeliveryAddress() {
  const [fields, setFields] = useState({
    name: "",
    phone: "",
    city: "",
    street: "",
    building: "",
    note: "",
  });
  const [previewed, setPreviewed] = useState(false);

  const update = (key: keyof typeof fields) => (value: string) => {
    setFields((previous) => ({ ...previous, [key]: value }));
    setPreviewed(false);
  };

  return (
    <HoneyFlowShell
      screenNumber="18"
      titleAr="عنوان التوصيل"
      titleEn="Delivery address"
      activeTab="cart"
      prototypeOnly
    >
      {({ locale, isDark, direction, t }) => {
        const palette = isDark
          ? honeyFlowMockupTokens.dark
          : honeyFlowMockupTokens.light;
        const canPreview = Boolean(fields.name.trim() && fields.phone.trim());
        const textAlign = direction === "rtl" ? "right" : "left";
        const ui: Record<string, string> = {
          ink: palette.foreground,
          muted: palette.mutedForeground,
          surface: palette.card,
          line: palette.border,
          soft: palette.secondary,
          accent: palette.primary,
        };

        return (
          <div
            style={{
              display: "grid",
              gap: 14,
              color: palette.foreground,
              fontFamily: "inherit",
              ["--ink" as string]: ui.ink,
              ["--muted" as string]: ui.muted,
              ["--surface" as string]: ui.surface,
              ["--line" as string]: ui.line,
            }}
          >
            <section
              aria-label={t("بيانات العنوان", "Address details")}
              style={{
                padding: "14px 13px 13px",
                border: `1px solid ${palette.border}`,
                borderRadius: 18,
                background: palette.card,
              }}
            >
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 10,
                  marginBottom: 13,
                  textAlign,
                }}
              >
                <div>
                  <h2
                    style={{
                      margin: 0,
                      fontSize: 14,
                      lineHeight: 1.4,
                      fontWeight: 750,
                    }}
                  >
                    {t("أين نوصّل طلبك؟", "Where should we deliver?")}
                  </h2>
                  <p
                    style={{
                      margin: "3px 0 0",
                      color: palette.mutedForeground,
                      fontSize: 10,
                      lineHeight: 1.5,
                    }}
                  >
                    {t(
                      "أدخل البيانات التي تريد مراجعتها.",
                      "Enter the details you want to review.",
                    )}
                  </p>
                </div>
                <span
                  aria-hidden="true"
                  style={{
                    width: 34,
                    height: 34,
                    flex: "0 0 auto",
                    display: "grid",
                    placeItems: "center",
                    borderRadius: 11,
                    color: palette.foreground,
                    background: palette.secondary,
                  }}
                >
                  <MapPin size={17} strokeWidth={1.8} />
                </span>
              </div>

              <div style={{ display: "grid", gap: 11 }}>
                <AddressField
                  id="hf-recipient-name"
                  label={t("اسم المستلم", "Recipient name")}
                  placeholder={t("الاسم كما تفضّل كتابته", "Name as you’d like it written")}
                  value={fields.name}
                  onChange={update("name")}
                  direction={direction}
                />
                <AddressField
                  id="hf-phone"
                  label={t("رقم التواصل", "Contact number")}
                  placeholder={t("أدخل رقمًا للتواصل", "Enter a contact number")}
                  value={fields.phone}
                  onChange={update("phone")}
                  direction={direction}
                  inputMode="tel"
                />
                <AddressField
                  id="hf-city"
                  label={t("المدينة", "City")}
                  placeholder={t("اكتب المدينة", "Enter a city")}
                  value={fields.city}
                  onChange={update("city")}
                  direction={direction}
                />
                <AddressField
                  id="hf-street"
                  label={t("الشارع أو الحي", "Street or neighborhood")}
                  placeholder={t("اكتب الشارع أو الحي", "Enter a street or neighborhood")}
                  value={fields.street}
                  onChange={update("street")}
                  direction={direction}
                />
                <AddressField
                  id="hf-building"
                  label={t("المبنى أو الشقة", "Building or apartment")}
                  placeholder={t("رقم المبنى، الطابق، أو الشقة", "Building, floor, or apartment")}
                  value={fields.building}
                  onChange={update("building")}
                  direction={direction}
                  optional
                />
                <AddressField
                  id="hf-note"
                  label={t("ملاحظة للمندوب", "Note for the courier")}
                  placeholder={t("تعليمات إضافية (اختياري)", "Additional directions (optional)")}
                  value={fields.note}
                  onChange={update("note")}
                  direction={direction}
                  optional
                />
              </div>
            </section>

            <section
              aria-label={t("موقع على الخريطة", "Map location")}
              style={{
                overflow: "hidden",
                border: `1px solid ${palette.border}`,
                borderRadius: 18,
                background: palette.card,
              }}
            >
              <div
                style={{
                  height: 116,
                  position: "relative",
                  display: "grid",
                  placeItems: "center",
                  overflow: "hidden",
                  backgroundColor: palette.muted,
                  backgroundImage: `linear-gradient(34deg, transparent 47%, ${palette.border} 48%, ${palette.border} 49%, transparent 50%), linear-gradient(145deg, transparent 44%, ${palette.border} 45%, ${palette.border} 46%, transparent 47%)`,
                  backgroundSize: "108px 92px, 137px 106px",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    width: 42,
                    height: 42,
                    borderRadius: 15,
                    display: "grid",
                    placeItems: "center",
                    background: palette.card,
                    color: palette.foreground,
                    border: `1px solid ${palette.border}`,
                    boxShadow: "0 5px 14px rgba(59, 41, 29, 0.09)",
                  }}
                >
                  <Navigation2 size={19} strokeWidth={1.7} />
                </div>
                <span
                  style={{
                    position: "absolute",
                    insetInlineStart: 10,
                    bottom: 9,
                    padding: "4px 7px",
                    borderRadius: 7,
                    background: palette.card,
                    color: palette.mutedForeground,
                    fontSize: 8,
                    fontWeight: 700,
                  }}
                >
                  {t("مخطط توضيحي", "Illustrative")}
                </span>
              </div>
              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 12px",
                  textAlign,
                }}
              >
                <MapPin size={14} color={palette.mutedForeground} />
                <p
                  style={{
                    margin: 0,
                    color: palette.mutedForeground,
                    fontSize: 9,
                    lineHeight: 1.5,
                  }}
                >
                  {t(
                    "مساحة خريطة تجريبية — لا تعرض موقعًا حقيقيًا.",
                    "Map placeholder — it does not show a real location.",
                  )}
                </p>
              </div>
            </section>

            <div
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "9px 10px",
                borderRadius: 12,
                color: palette.mutedForeground,
                background: palette.secondary,
                fontSize: 9,
                lineHeight: 1.55,
                textAlign,
              }}
              role="note"
            >
              <ShieldCheck
                size={15}
                style={{ flex: "0 0 auto", marginTop: 1 }}
                color={palette.foreground}
              />
              <span>
                {t(
                  "الحقول فارغة عمدًا. أي بيانات تدخلها هنا تبقى ضمن المعاينة المحلية فقط.",
                  "Fields are intentionally empty. Anything entered stays in this local preview only.",
                )}
              </span>
            </div>

            <button
              type="button"
              disabled={!canPreview}
              onClick={() => setPreviewed(true)}
              style={{
                minHeight: 45,
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
                gap: 7,
                border: "none",
                borderRadius: 14,
                color: palette.primaryForeground,
                background: palette.primary,
                fontFamily: "inherit",
                fontSize: 12,
                fontWeight: 700,
                opacity: canPreview ? 1 : 0.52,
                cursor: canPreview ? "pointer" : "not-allowed",
              }}
            >
              {t("معاينة الحفظ محليًا", "Preview save locally")}
              <span
                style={{
                  padding: "3px 6px",
                  border: `1px solid ${palette.primaryForeground}55`,
                  borderRadius: 6,
                  fontSize: 8,
                  letterSpacing: ".03em",
                }}
              >
                {t("معاينة", "PREVIEW")}
              </span>
            </button>

            <div
              aria-live="polite"
              style={{
                minHeight: 14,
                marginTop: -9,
                color: previewed ? palette.mutedForeground : palette.mutedForeground,
                fontSize: 9,
                lineHeight: 1.5,
                textAlign: "center",
              }}
            >
              {previewed
                ? t(
                    "تمت المعاينة محليًا فقط — لم يُحفظ عنوان.",
                    "Previewed locally only — no address was saved.",
                  )
                : locale === "ar"
                  ? "المعاينة لا ترسل البيانات ولا تحفظها."
                  : "Preview does not send or store your details."}
            </div>
          </div>
        );
      }}
    </HoneyFlowShell>
  );
}
