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
  if (!url && !token && isDevelopmentOtpMode()) return null;
  if (!url && !token) {
    throw new AuthError(
      503,
      "VERIFICATION_DELIVERY_NOT_CONFIGURED",
      "Verification delivery is not configured for this environment.",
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
): Promise<DeliveryResult> {
  const endpoint = assertDeliveryConfigured(channel);
  const { token } = getProviderConfiguration(channel);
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
