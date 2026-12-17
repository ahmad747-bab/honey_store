import { RegisterUserBody } from "./generated/api";

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

export function isValidEmail(value: string): boolean {
  return RegisterUserBody.shape.email.safeParse(value).success;
}
