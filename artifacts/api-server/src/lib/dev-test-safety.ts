const developmentOnlyOtpKeys = [
  "HONEYFLOW_EMAIL_WEBHOOK_URL",
  "HONEYFLOW_EMAIL_WEBHOOK_TOKEN",
  "HONEYFLOW_SMS_WEBHOOK_URL",
  "HONEYFLOW_SMS_WEBHOOK_TOKEN",
] as const;

export const HONEYFLOW_TEST_ACCOUNT_MARKER = "honeyflowDevTestFixture";
export const HONEYFLOW_TEST_DATA_MARKER =
  "HONEYFLOW DEVELOPMENT TEST DATA — NOT FOR SALE";

export function assertDevelopmentTestMode(action: string): void {
  if (
    process.env.NODE_ENV !== "development" ||
    process.env.HONEYFLOW_DEV_TEST_DATA !== "enabled"
  ) {
    throw new Error(
      `${action} is restricted to development. Set NODE_ENV=development and HONEYFLOW_DEV_TEST_DATA=enabled for this command only.`,
    );
  }
}

export function assertDevelopmentOtpFallback(): void {
  if (developmentOnlyOtpKeys.some((key) => process.env[key])) {
    throw new Error(
      "Development test accounts require the built-in OTP fallback. No email or SMS will be sent by this tool.",
    );
  }
}

export function isDevelopmentTestEmail(value: string): boolean {
  return /^hf-test-[a-z0-9-]+@example\.test$/.test(value.trim().toLowerCase());
}
