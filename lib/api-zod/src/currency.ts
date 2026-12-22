export const HONEYFLOW_CURRENCY = {
  code: "SYP",
  symbolAr: "ليرة جديدة",
  nameAr: "ليرة سورية جديدة",
  nameEn: "new SYP",
  fractionDigits: 2,
} as const;

export type HoneyFlowLocale = "ar" | "en";

export function parseSypMinorUnits(value: string | number): bigint | null {
  const normalized =
    typeof value === "number" && Number.isFinite(value)
      ? value.toFixed(HONEYFLOW_CURRENCY.fractionDigits)
      : String(value).trim();
  const match = /^(0|[1-9]\d*)(?:\.(\d{1,2}))?$/.exec(normalized);
  if (!match) return null;

  const whole = BigInt(match[1]);
  const fraction = BigInt((match[2] ?? "").padEnd(2, "0") || "0");
  return whole * 100n + fraction;
}

export function sypMinorUnitsToAmount(value: bigint): string {
  if (value < 0n) throw new RangeError("SYP amounts cannot be negative.");
  const whole = value / 100n;
  const fraction = (value % 100n).toString().padStart(2, "0");
  return `${whole}.${fraction}`;
}

export function formatSypAmount(
  amount: string | number | bigint,
  locale: HoneyFlowLocale,
): string {
  const minor =
    typeof amount === "bigint"
      ? amount
      : parseSypMinorUnits(amount);
  if (minor === null || minor < 0n) {
    return locale === "ar" ? "السعر غير متاح" : "Price unavailable";
  }

  const whole = minor / 100n;
  const fraction = minor % 100n;
  const localeTag = locale === "ar" ? "ar-SY-u-nu-latn" : "en";
  // Hermes (Android/iOS) cannot format a BigInt, so convert to a number first.
  const wholeLabel = new Intl.NumberFormat(localeTag, {
    maximumFractionDigits: 0,
  }).format(Number(whole));
  const numberLabel =
    fraction === 0n
      ? wholeLabel
      : `${wholeLabel}${getDecimalSeparator(localeTag)}${new Intl.NumberFormat(
          localeTag,
          { minimumIntegerDigits: 2, useGrouping: false, maximumFractionDigits: 0 },
        ).format(Number(fraction))}`;

  return locale === "ar"
    ? `${numberLabel} ${HONEYFLOW_CURRENCY.symbolAr}`
    : `${numberLabel} ${HONEYFLOW_CURRENCY.nameEn}`;
}

function getDecimalSeparator(locale: string): string {
  return (
    new Intl.NumberFormat(locale)
      .formatToParts?.(1.1)
      ?.find((part) => part.type === "decimal")?.value ?? "."
  );
}
