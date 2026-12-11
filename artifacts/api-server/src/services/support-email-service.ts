import type { SupportContactSetting, SupportMessage } from "@workspace/db";

export type SupportEmailResult = "sent" | "not_configured" | "failed";

export async function notifySupportInbox(
  settings: SupportContactSetting | undefined,
  message: SupportMessage,
): Promise<SupportEmailResult> {
  if (
    !settings?.emailEnabled ||
    !settings.supportEmail ||
    !settings.resendFromEmail
  ) {
    return "not_configured";
  }

  try {
    const { ReplitConnectors } = await import("@replit/connectors-sdk");
    const connectors = new ReplitConnectors();
    const subject = `[HoneyFlow ${message.reference}] ${message.subject.replace(/[\r\n]+/g, " ")}`;
    const response = await connectors.proxy("resend", "/emails", {
      method: "POST",
      signal: AbortSignal.timeout(8_000),
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": `honeyflow-support-${message.reference}`,
      },
      body: JSON.stringify({
        from: `HoneyFlow Support <${settings.resendFromEmail}>`,
        to: settings.supportEmail,
        reply_to: message.email,
        subject,
        text: [
          `Reference: ${message.reference}`,
          `Name: ${message.fullName}`,
          `Email: ${message.email}`,
          `Inquiry type: ${message.inquiryType}`,
          `Order reference: ${message.orderReference ?? "Not provided"}`,
          "",
          message.message,
        ].join("\n"),
      }),
    });

    return response.ok ? "sent" : "failed";
  } catch {
    // The saved support request remains valid even when the optional email provider fails.
    return "failed";
  }
}
