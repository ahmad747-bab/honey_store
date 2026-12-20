import { useState, type ReactNode } from "react";
import {
  Heart,
  Home,
  LayoutGrid,
  Moon,
  ShoppingBag,
  Sun,
  UserRound,
} from "lucide-react";

export type HoneyFlowLocale = "ar" | "en";

export type HoneyFlowViewContext = {
  locale: HoneyFlowLocale;
  isDark: boolean;
  direction: "rtl" | "ltr";
  t: (arabic: string, english: string) => string;
};

type Tab = "home" | "categories" | "cart" | "account";

type HoneyFlowShellProps = {
  screenNumber: string;
  titleAr: string;
  titleEn: string;
  activeTab?: Tab;
  showBottomNav?: boolean;
  prototypeOnly?: boolean;
  children: (context: HoneyFlowViewContext) => ReactNode;
};

const light = {
  background: "#FBF6EE",
  foreground: "#3B291D",
  card: "#FFFEFB",
  primary: "#D49A35",
  primaryForeground: "#3B291D",
  secondary: "#FFF2D8",
  muted: "#F4EADD",
  mutedForeground: "#786958",
  border: "#EBD8B8",
};

const dark = {
  background: "#211912",
  foreground: "#F8EBD7",
  card: "#30251B",
  primary: "#DDAE58",
  primaryForeground: "#211912",
  secondary: "#3A2D20",
  muted: "#34281D",
  mutedForeground: "#C8B79F",
  border: "#59452F",
};

const tabs: Array<{
  id: Tab;
  labelAr: string;
  labelEn: string;
  Icon: typeof Home;
}> = [
  { id: "home", labelAr: "الرئيسية", labelEn: "Home", Icon: Home },
  { id: "categories", labelAr: "التصنيفات", labelEn: "Categories", Icon: LayoutGrid },
  { id: "cart", labelAr: "السلة", labelEn: "Cart", Icon: ShoppingBag },
  { id: "account", labelAr: "حسابي", labelEn: "Account", Icon: UserRound },
];

export function HoneyFlowShell({
  screenNumber,
  titleAr,
  titleEn,
  activeTab = "home",
  showBottomNav = true,
  prototypeOnly = false,
  children,
}: HoneyFlowShellProps) {
  const [locale, setLocale] = useState<HoneyFlowLocale>("ar");
  const [isDark, setIsDark] = useState(false);
  const palette = isDark ? dark : light;
  const direction: HoneyFlowViewContext["direction"] =
    locale === "ar" ? "rtl" : "ltr";
  const t = (arabic: string, english: string) =>
    locale === "ar" ? arabic : english;
  const context = { locale, isDark, direction, t };

  return (
    <div
      dir={direction}
      style={{
        width: "100%",
        height: "844px",
        maxWidth: "390px",
        margin: "0 auto",
        display: "flex",
        flexDirection: "column",
        overflow: "hidden",
        color: palette.foreground,
        background: palette.background,
        fontFamily: "Inter, Cairo, system-ui, sans-serif",
        transition: "background 180ms ease, color 180ms ease",
      }}
    >
      <div
        style={{
          height: 30,
          flexShrink: 0,
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          padding: "0 20px",
          fontSize: 11,
          fontWeight: 600,
        }}
      >
        <span>9:41</span>
        <span aria-hidden="true">●  ▮▮▮  ▰</span>
      </div>

      <header
        style={{
          minHeight: 64,
          flexShrink: 0,
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          padding: "0 18px 10px",
          borderBottom: `1px solid ${palette.border}`,
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            minWidth: 0,
          }}
        >
          <div
            aria-hidden="true"
            style={{
              width: 36,
              height: 36,
              borderRadius: 11,
              display: "grid",
              placeItems: "center",
              color: palette.primaryForeground,
              background: palette.foreground,
            }}
          >
            <svg width="21" height="21" viewBox="0 0 24 24" fill="none">
              <path
                d="M12 3.5 17.4 6.6v6.2L12 16l-5.4-3.2V6.6L12 3.5Z"
                stroke={palette.primary}
                strokeWidth="1.8"
              />
              <path
                d="M12 8.1c1.6 1.7 2.1 3 2.1 4.1a2.1 2.1 0 1 1-4.2 0c0-1.1.5-2.4 2.1-4.1Z"
                fill={palette.primary}
              />
            </svg>
          </div>
          <div style={{ minWidth: 0 }}>
            <div style={{ fontSize: 15, lineHeight: "18px", fontWeight: 700 }}>
              HoneyFlow
            </div>
            <div style={{ fontSize: 9, color: palette.mutedForeground }}>
              {t("متجر العسل", "Honey marketplace")}
            </div>
          </div>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
          <button
            type="button"
            aria-label={t("تغيير اللغة", "Change language")}
            onClick={() => setLocale(locale === "ar" ? "en" : "ar")}
            style={{
              border: `1px solid ${palette.border}`,
              background: palette.card,
              color: palette.foreground,
              borderRadius: 999,
              padding: "6px 9px",
              fontSize: 10,
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            {locale === "ar" ? "EN" : "ع"}
          </button>
          <button
            type="button"
            aria-label={t("تغيير المظهر", "Change appearance")}
            onClick={() => setIsDark((value) => !value)}
            style={{
              width: 30,
              height: 30,
              border: `1px solid ${palette.border}`,
              background: palette.card,
              color: palette.foreground,
              borderRadius: 999,
              display: "grid",
              placeItems: "center",
              cursor: "pointer",
            }}
          >
            {isDark ? <Sun size={14} /> : <Moon size={14} />}
          </button>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          minHeight: 0,
          overflowY: "auto",
          padding: "16px 18px 24px",
          scrollbarWidth: "thin",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            marginBottom: 13,
          }}
        >
          <div style={{ display: "flex", alignItems: "center", gap: 9 }}>
            <span
              style={{
                width: 27,
                height: 27,
                display: "grid",
                placeItems: "center",
                borderRadius: 9,
                color: palette.foreground,
                background: palette.secondary,
                fontSize: 10,
                fontWeight: 700,
              }}
            >
              {screenNumber}
            </span>
            <h1 style={{ margin: 0, fontSize: 17, fontWeight: 700 }}>
              {t(titleAr, titleEn)}
            </h1>
          </div>
          <span
            aria-label={t("قائمة المفضلة", "Wishlist")}
            style={{ color: palette.mutedForeground, display: "inline-flex" }}
          >
            <Heart size={17} />
          </span>
        </div>

        {prototypeOnly ? (
          <div
            role="note"
            style={{
              padding: "8px 10px",
              marginBottom: 13,
              border: `1px solid ${palette.border}`,
              borderRadius: 10,
              background: palette.secondary,
              color: palette.foreground,
              fontSize: 10,
              lineHeight: 1.5,
            }}
          >
            {t(
              "معاينة تصميم فقط — لا يتم حفظ طلب أو تنفيذ دفع.",
              "Design preview only — no order is saved and no payment is processed.",
            )}
          </div>
        ) : null}

        {children(context)}
      </main>

      {showBottomNav ? (
        <nav
          aria-label={t("التنقل الرئيسي", "Main navigation")}
          style={{
            flexShrink: 0,
            minHeight: 60,
            display: "grid",
            gridTemplateColumns: "repeat(4, 1fr)",
            background: palette.card,
            borderTop: `1px solid ${palette.border}`,
            padding: "7px 8px 10px",
          }}
        >
          {tabs.map(({ id, labelAr, labelEn, Icon }) => {
            const selected = id === activeTab;
            return (
              <div
                key={id}
                aria-current={selected ? "page" : undefined}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "center",
                  gap: 3,
                  color: selected ? palette.primary : palette.mutedForeground,
                  fontSize: 9,
                  fontWeight: selected ? 700 : 500,
                }}
              >
                <Icon size={17} strokeWidth={selected ? 2.5 : 1.8} />
                <span>{t(labelAr, labelEn)}</span>
              </div>
            );
          })}
        </nav>
      ) : null}
    </div>
  );
}

export const honeyFlowMockupTokens = {
  light,
  dark,
};
