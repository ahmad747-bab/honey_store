import { createInterface } from "node:readline";
import { pool } from "@workspace/db";
import {
  createDevelopmentTestAccount,
  verifyDevelopmentTestAccount,
  type DevelopmentTestAccountType,
} from "../services/auth-service";
import { assertDevelopmentOtpFallback, assertDevelopmentTestMode } from "../lib/dev-test-safety";

const roles: DevelopmentTestAccountType[] = [
  "customer",
  "merchant",
  "pharmacist",
  "delivery_agent",
  "admin",
];

function ask(prompt: string): Promise<string> {
  const readline = createInterface({ input: process.stdin, output: process.stdout });
  return new Promise((resolve) => {
    readline.question(prompt, (answer) => {
      readline.close();
      resolve(answer.trim());
    });
  });
}

function askHidden(prompt: string): Promise<string> {
  if (!process.stdin.isTTY || !process.stdout.isTTY) {
    throw new Error("Run this command in the Replit Shell so password and code prompts stay private.");
  }
  process.stdout.write(prompt);
  process.stdin.setRawMode(true);
  process.stdin.resume();
  return new Promise((resolve, reject) => {
    let value = "";
    const cleanup = () => {
      process.stdin.off("data", onData);
      process.stdin.setRawMode(false);
      process.stdout.write("\n");
    };
    const onData = (chunk: Buffer | string) => {
      const input = chunk.toString("utf8");
      for (const character of input) {
        if (character === "\u0003") {
          cleanup();
          reject(new Error("Prompt cancelled."));
          return;
        }
        if (character === "\r" || character === "\n") {
          cleanup();
          resolve(value);
          return;
        }
        if (character === "\u007f" || character === "\b") {
          value = value.slice(0, -1);
          continue;
        }
        if (character >= " ") value += character;
      }
    };
    process.stdin.on("data", onData);
  });
}

async function createAccount() {
  const roleInput = await ask(
    `Role (${roles.join(" / ")}): `,
  );
  if (!roles.includes(roleInput as DevelopmentTestAccountType)) {
    throw new Error("Choose one of the listed test roles.");
  }
  const accountType = roleInput as DevelopmentTestAccountType;
  if (
    accountType === "admin" &&
    (await ask("Restricted administrator account. Type ADMIN to continue: ")) !== "ADMIN"
  ) {
    throw new Error("Administrator provisioning cancelled.");
  }

  const email = await ask("Test email (must use hf-test-...@example.test): ");
  const phone = await ask("Test phone (local OTP only; no message will be sent): ");
  const password = await askHidden("New password (minimum 12 characters, hidden): ");
  const confirmation = await askHidden("Confirm password (hidden): ");
  if (password !== confirmation) throw new Error("Passwords do not match.");

  const created = await createDevelopmentTestAccount(
    { accountType, email, phone, password },
    { ip: "127.0.0.1", userAgent: "HoneyFlow development test-account tool" },
  );
  if (!created.verification.developmentCode) {
    throw new Error("No development OTP was returned; the account remains pending verification.");
  }

  process.stdout.write(
    `Development OTP (displayed only here; no message sent): ${created.verification.developmentCode}\n`,
  );
  const code = await askHidden("Enter that OTP to complete account verification: ");
  const verified = await verifyDevelopmentTestAccount(
    email,
    code,
    { ip: "127.0.0.1", userAgent: "HoneyFlow development test-account tool" },
  );
  process.stdout.write(
    `Development test account verified. Role: ${verified.accountType}; status: ${verified.status}. Sign in from the HoneyFlow preview using the password you entered.\n`,
  );
}

async function verifyAccount() {
  const email = await ask("Test account email: ");
  const code = await askHidden("Development OTP (hidden): ");
  const verified = await verifyDevelopmentTestAccount(
    email,
    code,
    { ip: "127.0.0.1", userAgent: "HoneyFlow development test-account tool" },
  );
  process.stdout.write(
    `Development test account verified. Role: ${verified.accountType}; status: ${verified.status}.\n`,
  );
}

async function main() {
  assertDevelopmentTestMode("Test account provisioning");
  assertDevelopmentOtpFallback();
  if (process.argv[2] === "verify") await verifyAccount();
  else if (!process.argv[2] || process.argv[2] === "create") await createAccount();
  else throw new Error("Use the create or verify command.");
}

try {
  await main();
} catch (error) {
  process.stderr.write(
    `${error instanceof Error ? error.message : "Test account operation failed."}\n`,
  );
  process.exitCode = 1;
} finally {
  await pool.end().catch(() => undefined);
}
