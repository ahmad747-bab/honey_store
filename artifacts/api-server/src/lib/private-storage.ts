import { randomUUID } from "node:crypto";
import { mkdir, readFile, unlink, writeFile } from "node:fs/promises";
import path from "node:path";
import { Storage } from "@google-cloud/storage";
import { AuthError } from "./auth/errors";

const REPLIT_SIDECAR_ENDPOINT = "http://127.0.0.1:1106";

export const ALLOWED_LICENSE_MIME_TYPES = [
  "application/pdf",
  "image/jpeg",
  "image/png",
] as const;

export type AllowedLicenseMimeType =
  (typeof ALLOWED_LICENSE_MIME_TYPES)[number];

export function getMaxLicenseFileSizeBytes(): number {
  const configured = Number.parseInt(
    process.env.HONEYFLOW_MAX_LICENSE_FILE_BYTES ?? "",
    10,
  );
  if (Number.isFinite(configured) && configured >= 256 * 1024 && configured <= 25 * 1024 * 1024) {
    return configured;
  }
  return 5 * 1024 * 1024; // 5 MB default configurable policy
}

export type StorageProviderKind =
  | "replit_object_storage"
  | "local_private"
  | "unconfigured";

export function resolveStorageConfig(): {
  provider: StorageProviderKind;
  configured: boolean;
  privateObjectDir?: string;
  localRootDir?: string;
} {
  const privateObjectDir = process.env.PRIVATE_OBJECT_DIR?.trim();
  if (privateObjectDir) {
    return {
      provider: "replit_object_storage",
      configured: true,
      privateObjectDir,
    };
  }

  const explicitLocalDir = process.env.HONEYFLOW_PRIVATE_STORAGE_DIR?.trim();
  if (explicitLocalDir) {
    return {
      provider: "local_private",
      configured: true,
      localRootDir: path.resolve(explicitLocalDir),
    };
  }

  if (process.env.NODE_ENV !== "production") {
    return {
      provider: "local_private",
      configured: true,
      localRootDir: path.resolve(process.cwd(), ".private-storage"),
    };
  }

  return {
    provider: "unconfigured",
    configured: false,
  };
}

let gcsClient: Storage | null = null;
function getGcsClient(): Storage {
  if (!gcsClient) {
    gcsClient = new Storage({
      credentials: {
        audience: "replit",
        subject_token_type: "access_token",
        token_url: `${REPLIT_SIDECAR_ENDPOINT}/token`,
        type: "external_account",
        credential_source: {
          url: `${REPLIT_SIDECAR_ENDPOINT}/credential`,
          format: {
            type: "json",
            subject_token_field_name: "access_token",
          },
        },
        universe_domain: "googleapis.com",
      },
      projectId: "",
    });
  }
  return gcsClient;
}

function parseGcsObjectPath(rawPath: string): {
  bucketName: string;
  objectName: string;
} {
  const normalized = rawPath.startsWith("/") ? rawPath : `/${rawPath}`;
  const parts = normalized.split("/");
  if (parts.length < 3 || !parts[1]) {
    throw new AuthError(
      503,
      "STORAGE_NOT_CONFIGURED",
      "Private object storage path is invalid.",
    );
  }
  return {
    bucketName: parts[1],
    objectName: parts.slice(2).join("/"),
  };
}

/**
 * Inspect actual binary magic bytes — never trust filename extension or HTTP Content-Type alone.
 */
export function detectVerifiedLicenseMimeType(
  buffer: Buffer,
  declaredMimeType?: string,
): { mimeType: AllowedLicenseMimeType; extension: "pdf" | "jpg" | "png" } {
  if (!buffer || buffer.length === 0) {
    throw new AuthError(400, "EMPTY_FILE", "The uploaded document is empty.");
  }

  let detected: { mimeType: AllowedLicenseMimeType; extension: "pdf" | "jpg" | "png" } | null = null;

  // PDF: %PDF-
  if (
    buffer.length >= 5 &&
    buffer[0] === 0x25 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x44 &&
    buffer[3] === 0x46 &&
    buffer[4] === 0x2d
  ) {
    detected = { mimeType: "application/pdf", extension: "pdf" };
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  else if (
    buffer.length >= 8 &&
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    detected = { mimeType: "image/png", extension: "png" };
  }
  // JPEG: FF D8 FF
  else if (
    buffer.length >= 3 &&
    buffer[0] === 0xff &&
    buffer[1] === 0xd8 &&
    buffer[2] === 0xff
  ) {
    detected = { mimeType: "image/jpeg", extension: "jpg" };
  }

  if (!detected) {
    throw new AuthError(
      400,
      "UNSUPPORTED_FILE_TYPE",
      "Only valid PDF, JPG, and PNG documents are allowed.",
    );
  }

  const normDeclared = declaredMimeType?.toLowerCase().trim();
  if (
    normDeclared &&
    normDeclared !== "application/octet-stream" &&
    normDeclared !== detected.mimeType &&
    !(normDeclared === "image/jpg" && detected.mimeType === "image/jpeg")
  ) {
    throw new AuthError(
      400,
      "FILE_TYPE_MISMATCH",
      "The file content does not match the declared file type.",
    );
  }

  return detected;
}

export function sanitizeDisplayFilename(rawFilename: string): string {
  const base = path.basename(rawFilename || "license-document")
    .replace(/[\x00-\x1f\x7f\\/:*?"<>|]/g, "_")
    .trim();
  return (base || "license-document").slice(0, 200);
}

export async function storePrivateDocument(params: {
  userId: string;
  buffer: Buffer;
  mimeType: AllowedLicenseMimeType;
  extension: "pdf" | "jpg" | "png";
}): Promise<{ storageProvider: Exclude<StorageProviderKind, "unconfigured">; storageKey: string }> {
  const config = resolveStorageConfig();
  if (!config.configured || config.provider === "unconfigured") {
    throw new AuthError(
      503,
      "STORAGE_NOT_CONFIGURED",
      "Private document storage is not configured on this server.",
    );
  }

  const safeKey = `pharmacist-licenses/${params.userId}/${randomUUID()}.${params.extension}`;

  if (config.provider === "replit_object_storage" && config.privateObjectDir) {
    const baseDir = config.privateObjectDir.endsWith("/")
      ? config.privateObjectDir.slice(0, -1)
      : config.privateObjectDir;
    const { bucketName, objectName } = parseGcsObjectPath(`${baseDir}/${safeKey}`);
    const file = getGcsClient().bucket(bucketName).file(objectName);
    await file.save(params.buffer, {
      resumable: false,
      contentType: params.mimeType,
      metadata: {
        cacheControl: "private, no-store",
        metadata: {
          ownerUserId: params.userId,
          visibility: "private",
        },
      },
    });
    return {
      storageProvider: "replit_object_storage",
      storageKey: safeKey,
    };
  }

  const rootDir = config.localRootDir!;
  const targetPath = path.resolve(rootDir, safeKey);
  if (!targetPath.startsWith(rootDir + path.sep)) {
    throw new AuthError(500, "STORAGE_PATH_INVALID", "Invalid storage path.");
  }
  await mkdir(path.dirname(targetPath), { recursive: true, mode: 0o700 });
  await writeFile(targetPath, params.buffer, { mode: 0o600 });

  return {
    storageProvider: "local_private",
    storageKey: safeKey,
  };
}

export async function deletePrivateDocument(params: {
  storageProvider: string;
  storageKey: string;
}): Promise<void> {
  const config = resolveStorageConfig();
  try {
    if (
      params.storageProvider === "replit_object_storage" &&
      config.privateObjectDir
    ) {
      const baseDir = config.privateObjectDir.endsWith("/")
        ? config.privateObjectDir.slice(0, -1)
        : config.privateObjectDir;
      const { bucketName, objectName } = parseGcsObjectPath(
        `${baseDir}/${params.storageKey}`,
      );
      await getGcsClient().bucket(bucketName).file(objectName).delete({
        ignoreNotFound: true,
      });
      return;
    }

    if (params.storageProvider === "local_private" && config.localRootDir) {
      const targetPath = path.resolve(config.localRootDir, params.storageKey);
      if (targetPath.startsWith(config.localRootDir + path.sep)) {
        await unlink(targetPath);
      }
    }
  } catch {
    // Best-effort cleanup during compensation
  }
}

export async function readPrivateDocument(params: {
  storageProvider: string;
  storageKey: string;
}): Promise<Buffer> {
  const config = resolveStorageConfig();

  if (params.storageProvider === "replit_object_storage") {
    if (!config.privateObjectDir) {
      throw new AuthError(
        503,
        "STORAGE_NOT_CONFIGURED",
        "Private object storage is not configured.",
      );
    }
    const baseDir = config.privateObjectDir.endsWith("/")
      ? config.privateObjectDir.slice(0, -1)
      : config.privateObjectDir;
    const { bucketName, objectName } = parseGcsObjectPath(
      `${baseDir}/${params.storageKey}`,
    );
    const [contents] = await getGcsClient()
      .bucket(bucketName)
      .file(objectName)
      .download();
    return contents;
  }

  if (params.storageProvider === "local_private" && config.localRootDir) {
    const targetPath = path.resolve(config.localRootDir, params.storageKey);
    if (!targetPath.startsWith(config.localRootDir + path.sep)) {
      throw new AuthError(403, "FORBIDDEN", "Access denied.");
    }
    return readFile(targetPath);
  }

  throw new AuthError(
    503,
    "STORAGE_NOT_CONFIGURED",
    "Private document storage is not available.",
  );
}
