import {
  isValidEmail,
  normalizeEmail,
  type VerificationChannel,
} from "@workspace/api-zod";

export { normalizeEmail };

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
  if (channel === "email") return isValidEmail(value);
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15;
}

export type RegistrationUniqueConflict = "email" | "phone" | "unknown";

export function getRegistrationUniqueConflict(
  error: unknown,
): RegistrationUniqueConflict | null {
  let current: unknown = error;
  const seen = new Set<object>();

  for (let depth = 0; depth < 4; depth += 1) {
    if (typeof current !== "object" || current === null || seen.has(current)) {
      return null;
    }
    seen.add(current);

    const candidate = current as {
      code?: unknown;
      constraint?: unknown;
      cause?: unknown;
    };
    if (candidate.code === "23505") {
      if (candidate.constraint === "honeyflow_users_email_uq") return "email";
      if (candidate.constraint === "honeyflow_users_phone_uq") return "phone";
      return "unknown";
    }
    current = candidate.cause;
  }

  return null;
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
