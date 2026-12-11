import type {
  VerificationChannel,
  VerificationDeliveryDeliveryMode,
} from "@workspace/api-zod";
import { AuthError } from "./errors";

type DeliveryResult = {
  deliveryMode: VerificationDeliveryDeliveryMode;
  developmentCode?: string;
};

type ProviderConfiguration = {
  url: string | undefined;
  token: string | undefined;
};

function getEmailFromAddress(): string | undefined {
  return process.env.HONEYFLOW_EMAIL_FROM_ADDRESS?.trim() || undefined;
}

function isDevelopmentOtpMode(): boolean {
  return process.env.NODE_ENV === "development" || process.env.NODE_ENV === "test";
}

function getProviderConfiguration(
  channel: VerificationChannel,
): ProviderConfiguration {
  if (channel === "email") {
    return {
      url: process.env.HONEYFLOW_EMAIL_WEBHOOK_URL,
      token: process.env.HONEYFLOW_EMAIL_WEBHOOK_TOKEN,
    };
  }
  return {
    url: process.env.HONEYFLOW_SMS_WEBHOOK_URL,
    token: process.env.HONEYFLOW_SMS_WEBHOOK_TOKEN,
  };
}

export function assertDeliveryConfigured(
  channel: VerificationChannel,
): URL | null {
  const { url, token } = getProviderConfiguration(channel);
  if (channel === "email" && getEmailFromAddress()) return null;
  if (!url && !token && isDevelopmentOtpMode()) return null;
  if (!url && !token) {
    throw new AuthError(
      503,
      channel === "email"
        ? "EMAIL_SENDER_NOT_CONFIGURED"
        : "VERIFICATION_DELIVERY_NOT_CONFIGURED",
      channel === "email"
        ? "Email verification requires a configured sender address."
        : "Verification delivery is not configured for this environment.",
    );
  }
  if (!url || !token) {
    throw new AuthError(
      503,
      "VERIFICATION_DELIVERY_MISCONFIGURED",
      "Verification delivery requires both a provider URL and token.",
    );
  }

  let endpoint: URL;
  try {
    endpoint = new URL(url);
  } catch {
    throw new AuthError(
      503,
      "VERIFICATION_DELIVERY_MISCONFIGURED",
      "The verification provider URL is invalid.",
    );
  }
  if (
    endpoint.protocol !== "https:" &&
    !(isDevelopmentOtpMode() && endpoint.hostname === "localhost")
  ) {
    throw new AuthError(
      503,
      "VERIFICATION_DELIVERY_MISCONFIGURED",
      "Verification provider URLs must use HTTPS.",
    );
  }
  return endpoint;
}

export async function deliverVerificationCode(
  channel: VerificationChannel,
  destination: string,
  code: string,
  purpose: "registration" | "password_reset",
  idempotencyKey: string,
): Promise<DeliveryResult> {
  const endpoint = assertDeliveryConfigured(channel);
  const { token } = getProviderConfiguration(channel);
  const fromAddress = channel === "email" ? getEmailFromAddress() : undefined;

  if (channel === "email" && fromAddress) {
    try {
      const { ReplitConnectors } = await import("@replit/connectors-sdk");
      const connectors = new ReplitConnectors();
      const subject =
        purpose === "registration"
          ? "HoneyFlow email verification"
          : "HoneyFlow password recovery";
      const text =
        purpose === "registration"
          ? `Your HoneyFlow verification code is ${code}. It expires in 5 minutes.\nرمز التحقق لحساب HoneyFlow هو ${code}. تنتهي صلاحيته خلال 5 دقائق.`
          : `Your HoneyFlow password recovery code is ${code}. It expires in 5 minutes.\nرمز استعادة كلمة مرور HoneyFlow هو ${code}. تنتهي صلاحيته خلال 5 دقائق.`;
      const response = await connectors.proxy("resend", "/emails", {
        method: "POST",
        signal: AbortSignal.timeout(8_000),
        headers: {
          "Content-Type": "application/json",
          "Idempotency-Key": `honeyflow-verification-${idempotencyKey}`,
        },
        body: JSON.stringify({
          from: `HoneyFlow <${fromAddress}>`,
          to: destination,
          subject,
          text,
        }),
      });
      if (!response.ok) {
        throw new AuthError(
          503,
          "VERIFICATION_DELIVERY_FAILED",
          "The email provider did not accept the verification message.",
        );
      }
      return { deliveryMode: "sent" };
    } catch (error) {
      if (error instanceof AuthError) throw error;
      throw new AuthError(
        503,
        "VERIFICATION_DELIVERY_FAILED",
        "The email provider could not be reached.",
      );
    }
  }

  if (!endpoint || !token) {
    return { deliveryMode: "development", developmentCode: code };
  }

  let response: Response;
  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers: {
        authorization: `Bearer ${token}`,
        "content-type": "application/json",
      },
      body: JSON.stringify({
        channel,
        to: destination,
        code,
        purpose,
        expiresInSeconds: 300,
      }),
      signal: AbortSignal.timeout(5_000),
    });
  } catch {
    throw new AuthError(
      503,
      "VERIFICATION_DELIVERY_FAILED",
      "The verification provider could not be reached.",
    );
  }

  if (!response.ok) {
    throw new AuthError(
      503,
      "VERIFICATION_DELIVERY_FAILED",
      "The verification provider did not accept the message.",
    );
  }
  return { deliveryMode: "sent" };
}
