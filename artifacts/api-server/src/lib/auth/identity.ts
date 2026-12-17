import type { VerificationChannel } from "@workspace/api-zod";

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function normalizePhone(value: string): string {
  const trimmed = value.trim();
  const digits = trimmed.replace(/\D/g, "");
  if (trimmed.startsWith("+")) return `+${digits}`;
  if (digits.startsWith("00")) return `+${digits.slice(2)}`;
  if (digits.startsWith("09") && digits.length === 10) {
    return `+963${digits.slice(1)}`;
  }
  if (digits.startsWith("966")) return `+${digits}`;
  if (digits.startsWith("0") && digits.length === 10) {
    return `+966${digits.slice(1)}`;
  }
  if (digits.length === 9 && digits.startsWith("5")) {
    return `+966${digits}`;
  }
  return `+${digits}`;
}

export function normalizeRegistrationPhone(value: string): string | null {
  const compact = value.trim().replace(/[\s()-]/g, "");
  if (/^09\d{8}$/.test(compact)) return `+963${compact.slice(1)}`;
  if (/^(?:\+|00)?9639\d{8}$/.test(compact)) {
    return compact.startsWith("+")
      ? compact
      : compact.startsWith("00")
        ? `+${compact.slice(2)}`
        : `+${compact}`;
  }
  if (/^(?:\+|00)(?!963)[1-9]\d{7,14}$/.test(compact)) {
    return compact.startsWith("+") ? compact : `+${compact.slice(2)}`;
  }
  return null;
}

export function normalizeContact(value: string, channel: VerificationChannel) {
  return channel === "email" ? normalizeEmail(value) : normalizePhone(value);
}

export function isValidContact(
  value: string,
  channel: VerificationChannel,
): boolean {
  if (channel === "email") return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

export function maskDestination(
  value: string,
  channel: VerificationChannel,
): string {
  if (channel === "email") {
    const [local = "", domain = ""] = value.split("@");
    return `${local.slice(0, 1)}•••@${domain}`;
  }

  const digits = value.replace(/\D/g, "");
  return `${value.startsWith("+") ? "+" : ""}${digits.slice(0, 2)}••••${digits.slice(-2)}`;
}
