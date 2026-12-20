import { useState } from "react";
import {
  ArrowDownLeft,
  ArrowDownRight,
  Heart,
  HeartOff,
  PackageOpen,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import {
  HoneyFlowShell,
  honeyFlowMockupTokens,
} from "./_shared/HoneyFlowShell";

type PreviewMode = "saved" | "empty";

function HoneyJarIllustration({
  palette,
}: {
  palette: typeof honeyFlowMockupTokens.light;
}) {
  return (
    <div
      aria-hidden="true"
      style={{
        height: 154,
        width: "100%",
        display: "grid",
        placeItems: "center",
        position: "relative",
        overflow: "hidden",
        borderRadius: 18,
        background:
          palette === honeyFlowMockupTokens.dark
            ? "linear-gradient(145deg, #49351f, #38291d 67%, #30251b)"
            : "linear-gradient(145deg, #f6e5bf, #f8efde 68%, #f2e6d2)",
      }}
    >
      <div
        style={{
          position: "absolute",
          width: 114,
          height: 114,
          border: `1px solid ${palette.border}`,
          borderRadius: "50%",
          opacity: 0.7,
        }}
      />
      <svg width="120" height="130" viewBox="0 0 120 130" fill="none">
        <path
          d="M45 13h30v13H45z"
          fill={palette.foreground}
          opacity=".88"
        />
        <path
          d="M42 25h36v12c0 5 15 13 15 25v43c0 8-6 13-14 13H41c-8 0-14-5-14-13V62c0-12 15-20 15-25V25Z"
          fill={palette.primary}
          stroke={palette.foreground}
          strokeWidth="2"
        />
        <path
          d="M29 67c18-7 44 8 64-1v39c0 8-6 13-14 13H41c-8 0-14-5-14-13V67Z"
          fill={palette.card}
          opacity=".92"
        />
        <path
          d="M43 80h34M43 87h24"
          stroke={palette.foreground}
          strokeLinecap="round"
          strokeWidth="2"
          opacity=".55"
        />
        <path
          d="M60 56c6 6 8 10 8 14a8 8 0 1 1-16 0c0-4 2-8 8-14Z"
          fill={palette.foreground}
        />
      </svg>
      <span
        style={{
          position: "absolute",
          insetInlineStart: 11,
          top: 11,
          padding: "5px 8px",
          borderRadius: 999,
          color: palette.foreground,
          background: palette.card,
          border: `1px solid ${palette.border}`,
          fontSize: 9,
          fontWeight: 700,
          letterSpacing: ".02em",
        }}
      >
        HoneyFlow · preview
      </span>
    </div>
  );
}

export function Wishlist() {
  const [mode, setMode] = useState<PreviewMode>("saved");

  return (
    <HoneyFlowShell
      screenNumber="16"
      titleAr="المفضلة"
      titleEn="Wishlist"
      activeTab="home"
      prototypeOnly
    >
      {({ isDark, direction, t }) => {
        const palette = isDark
          ? honeyFlowMockupTokens.dark
          : honeyFlowMockupTokens.light;
        const isRtl = direction === "rtl";
        const saved = mode === "saved";
        const border = palette.border;
        const cardStyle = {
          background: palette.card,
          border: `1px solid ${border}`,
          borderRadius: 18,
        };

        return (
          <div
            dir={direction}
            style={{
              color: palette.foreground,
              fontFamily: "Cairo, system-ui, sans-serif",
            }}
          >
            <div
              style={{
                padding: "13px 14px",
                marginBottom: 16,
                borderRadius: 15,
                background: palette.foreground,
                color: palette.card,
                display: "flex",
                alignItems: "center",
                gap: 11,
              }}
            >
              <div
                style={{
                  width: 35,
                  height: 35,
                  flexShrink: 0,
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 12,
                  background: palette.primary,
                  color: palette.primaryForeground,
                }}
              >
                <Heart size={17} strokeWidth={2.2} />
              </div>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ fontSize: 12, fontWeight: 800, lineHeight: 1.5 }}>
                  {t("احتفظ بما لفت انتباهك", "Keep what caught your eye")}
                </div>
                <div
                  style={{
                    marginTop: 2,
                    color: palette.card,
                    opacity: 0.76,
                    fontSize: 10,
                    lineHeight: 1.5,
                  }}
                >
                  {t(
                    "قائمة محلية للمعاينة، وليست محفوظة في حساب.",
                    "A local preview list, not saved to an account.",
                  )}
                </div>
              </div>
            </div>

            <div
              role="group"
              aria-label={t("حالة المعاينة", "Preview state")}
              style={{
                display: "grid",
                gridTemplateColumns: "1fr 1fr",
                gap: 6,
                padding: 4,
                marginBottom: 17,
                borderRadius: 14,
                border: `1px solid ${border}`,
                background: palette.muted,
              }}
            >
              {(["saved", "empty"] as const).map((itemMode) => {
                const selected = mode === itemMode;
                return (
                  <button
                    key={itemMode}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => setMode(itemMode)}
                    style={{
                      minHeight: 36,
                      border: selected ? `1px solid ${border}` : "1px solid transparent",
                      borderRadius: 10,
                      background: selected ? palette.card : "transparent",
                      color: selected ? palette.foreground : palette.mutedForeground,
                      fontFamily: "inherit",
                      fontSize: 10,
                      fontWeight: selected ? 800 : 600,
                      cursor: "pointer",
                    }}
                  >
                    {itemMode === "saved"
                      ? t("عنصر تجريبي محفوظ", "Sample saved item")
                      : t("قائمة فارغة", "Empty wishlist")}
                  </button>
                );
              })}
            </div>

            <div
              style={{
                display: "flex",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 10,
              }}
            >
              <div>
                <div style={{ fontSize: 15, fontWeight: 800 }}>
                  {saved
                    ? t("أشياء وضعتها جانبًا", "Things set aside")
                    : t("مساحة لقائمتك", "Room for your list")}
                </div>
                <div
                  style={{
                    marginTop: 3,
                    fontSize: 10,
                    color: palette.mutedForeground,
                  }}
                >
                  {saved
                    ? t("عنصر توضيحي واحد", "One illustrative item")
                    : t("لا توجد عناصر في هذه المعاينة", "No items in this preview")}
                </div>
              </div>
              <span
                style={{
                  minWidth: 29,
                  height: 29,
                  padding: "0 8px",
                  display: "grid",
                  placeItems: "center",
                  borderRadius: 10,
                  background: palette.secondary,
                  color: palette.foreground,
                  fontSize: 11,
                  fontWeight: 800,
                }}
              >
                {saved ? "01" : "00"}
              </span>
            </div>

            {saved ? (
              <article
                style={{
                  ...cardStyle,
                  padding: 10,
                  boxShadow: isDark
                    ? "0 8px 24px rgba(0,0,0,.14)"
                    : "0 8px 24px rgba(72,48,19,.06)",
                }}
              >
                <HoneyJarIllustration palette={palette} />
                <div
                  style={{
                    display: "flex",
                    alignItems: "flex-start",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "12px 3px 4px",
                  }}
                >
                  <div style={{ minWidth: 0 }}>
                    <span
                      style={{
                        display: "inline-flex",
                        alignItems: "center",
                        gap: 5,
                        padding: "4px 7px",
                        borderRadius: 7,
                        background: palette.secondary,
                        color: palette.foreground,
                        fontSize: 9,
                        fontWeight: 800,
                      }}
                    >
                      <Sparkles size={11} />
                      {t("عنصر توضيحي", "Illustrative item")}
                    </span>
                    <h2
                      style={{
                        margin: "8px 0 2px",
                        fontSize: 16,
                        lineHeight: 1.5,
                        fontWeight: 800,
                      }}
                    >
                      {t("عسل تجريبي", "Sample honey")}
                    </h2>
                    <p
                      style={{
                        margin: 0,
                        color: palette.mutedForeground,
                        fontSize: 10,
                        lineHeight: 1.6,
                      }}
                    >
                      {t(
                        "اسم وصورة توضيحيان فقط — لا يمثلان منتجًا معروضًا.",
                        "Illustrative name and artwork only — not a live listing.",
                      )}
                    </p>
                  </div>
                  <span
                    aria-label={t("عنصر في المفضلة", "Wishlisted item")}
                    style={{
                      width: 31,
                      height: 31,
                      flexShrink: 0,
                      display: "grid",
                      placeItems: "center",
                      borderRadius: 11,
                      background: palette.secondary,
                      color: palette.foreground,
                    }}
                  >
                    <Heart size={16} fill={palette.primary} strokeWidth={1.8} />
                  </span>
                </div>
                <div
                  style={{
                    height: 1,
                    margin: "8px 2px 10px",
                    background: border,
                  }}
                />
                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    gap: 7,
                    color: palette.mutedForeground,
                    fontSize: 9,
                    lineHeight: 1.5,
                    padding: "0 3px 10px",
                  }}
                >
                  <ShieldCheck size={14} color={palette.primary} />
                  <span>
                    {t(
                      "لا يتضمن هذا المثال سعرًا أو تفاصيل شراء.",
                      "This example includes no price or purchase details.",
                    )}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMode("empty")}
                  style={{
                    width: "100%",
                    minHeight: 42,
                    border: `1px solid ${border}`,
                    borderRadius: 12,
                    background: "transparent",
                    color: palette.foreground,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    fontFamily: "inherit",
                    fontSize: 11,
                    fontWeight: 700,
                    cursor: "pointer",
                  }}
                >
                  <HeartOff size={15} />
                  {t("إزالة من المعاينة", "Remove from preview")}
                </button>
              </article>
            ) : (
              <section
                style={{
                  ...cardStyle,
                  padding: "24px 18px 21px",
                  textAlign: "center",
                  position: "relative",
                  overflow: "hidden",
                }}
              >
                <div
                  aria-hidden="true"
                  style={{
                    position: "absolute",
                    width: 160,
                    height: 160,
                    border: `1px dashed ${border}`,
                    borderRadius: "50%",
                    insetInlineStart: -86,
                    top: -93,
                    opacity: 0.8,
                  }}
                />
                <div
                  style={{
                    width: 78,
                    height: 78,
                    margin: "0 auto 14px",
                    borderRadius: 26,
                    display: "grid",
                    placeItems: "center",
                    background: palette.secondary,
                    color: palette.foreground,
                    transform: "rotate(-5deg)",
                  }}
                >
                  <PackageOpen size={34} strokeWidth={1.35} />
                </div>
                <div
                  style={{
                    color: palette.primary,
                    fontSize: 9,
                    fontWeight: 800,
                    letterSpacing: ".13em",
                    textTransform: "uppercase",
                  }}
                >
                  {t("البداية من هنا", "A little room to begin")}
                </div>
                <h2
                  style={{
                    margin: "8px 0 5px",
                    fontSize: 17,
                    lineHeight: 1.55,
                    fontWeight: 800,
                  }}
                >
                  {t("لم تحفظ شيئًا بعد", "Nothing saved just yet")}
                </h2>
                <p
                  style={{
                    maxWidth: 235,
                    margin: "0 auto",
                    color: palette.mutedForeground,
                    fontSize: 11,
                    lineHeight: 1.8,
                  }}
                >
                  {t(
                    "حين تجد عسلًا ترغب في الرجوع إليه، يمكنك وضعه هنا. هذه القائمة محلية في المعاينة فقط.",
                    "When you spot honey to revisit, you can keep it here. This list stays local to the preview.",
                  )}
                </p>
                <button
                  type="button"
                  onClick={() => setMode("saved")}
                  style={{
                    minHeight: 42,
                    marginTop: 18,
                    padding: "0 16px",
                    border: "none",
                    borderRadius: 12,
                    background: palette.foreground,
                    color: palette.card,
                    display: "inline-flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: 8,
                    fontFamily: "inherit",
                    fontSize: 11,
                    fontWeight: 800,
                    cursor: "pointer",
                  }}
                >
                  {t("جرّب عنصرًا توضيحيًا", "Try an illustrative item")}
                  {isRtl ? (
                    <ArrowDownLeft size={15} />
                  ) : (
                    <ArrowDownRight size={15} />
                  )}
                </button>
              </section>
            )}

            <div
              role="note"
              style={{
                display: "flex",
                alignItems: "flex-start",
                gap: 8,
                padding: "10px 11px",
                marginTop: 13,
                borderRadius: 12,
                background: palette.secondary,
                color: palette.mutedForeground,
                fontSize: 9,
                lineHeight: 1.7,
              }}
            >
              <ShieldCheck
                size={14}
                style={{ flexShrink: 0, marginTop: 1 }}
                color={palette.foreground}
              />
              <span>
                {t(
                  "كل ما يظهر هنا للتوضيح فقط. أزرار الحفظ والإزالة تغيّر هذه المعاينة ولا تحفظ بيانات الحساب.",
                  "Everything here is illustrative. Save and remove buttons only change this preview; no account data is stored.",
                )}
              </span>
            </div>
          </div>
        );
      }}
    </HoneyFlowShell>
  );
}
