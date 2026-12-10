import crypto from "crypto";

const MAX_CLOUDINARY_BYTES = 10 * 1024 * 1024;
const ALLOWED_EXTENSIONS = [".pdf", ".jpg", ".jpeg", ".png"];

export interface CloudinaryConfig {
  cloudName: string;
  apiKey: string;
  apiSecret: string;
  baseFolder: string;
}

export interface CloudinaryUploadResult {
  url: string;
  publicId: string;
  resourceType: "image" | "raw";
  format?: string;
  bytes: number;
}

export function getCloudinaryConfig(): CloudinaryConfig {
  return {
    cloudName: (process.env.CLOUDINARY_CLOUD_NAME || "").trim(),
    apiKey: (process.env.CLOUDINARY_API_KEY || "").trim(),
    apiSecret: (process.env.CLOUDINARY_API_SECRET || "").trim(),
    baseFolder: (process.env.CLOUDINARY_FOLDER || "nitya-sundaram-erp").trim(),
  };
}

export function isCloudinaryConfigured(): boolean {
  const cfg = getCloudinaryConfig();
  return Boolean(cfg.cloudName && cfg.apiKey && cfg.apiSecret);
}

export function resolveCloudinaryResourceType(fileName: string, mimeType?: string): "image" | "raw" {
  const lower = fileName.toLowerCase();
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    return "raw";
  }
  return "image";
}

export function signCloudinaryParams(
  params: Record<string, string | number>,
  apiSecret: string
): string {
  const toSign = Object.keys(params)
    .filter((k) => params[k] !== undefined && params[k] !== "")
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join("&");

  return crypto
    .createHash("sha1")
    .update(`${toSign}${apiSecret}`)
    .digest("hex");
}

export async function uploadBufferToCloudinary(input: {
  buffer: Buffer;
  fileName: string;
  mimeType: string;
  subFolder?: string;
}): Promise<CloudinaryUploadResult> {
  const lowerName = input.fileName.toLowerCase();
  if (!ALLOWED_EXTENSIONS.some((ext) => lowerName.endsWith(ext))) {
    throw new Error("Only PDF, JPG, and PNG files up to 10 MB are allowed.");
  }
  if (input.buffer.byteLength <= 0 || input.buffer.byteLength > MAX_CLOUDINARY_BYTES) {
    throw new Error("File size must be between 1 byte and 10 MB.");
  }

  const cfg = getCloudinaryConfig();
  if (!cfg.cloudName || !cfg.apiKey || !cfg.apiSecret) {
    throw new Error(
      "Cloudinary is not configured. Set CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, and CLOUDINARY_API_SECRET in .env.local."
    );
  }

  const resourceType = resolveCloudinaryResourceType(input.fileName, input.mimeType);
  const timestamp = Math.floor(Date.now() / 1000);
  const cleanFolder = input.subFolder
    ? `${cfg.baseFolder}/${input.subFolder.replace(/[^a-zA-Z0-9/_-]/g, "")}`
    : cfg.baseFolder;

  const safeBaseName = input.fileName
    .replace(/\.[^/.]+$/, "")
    .replace(/[^a-zA-Z0-9_-]/g, "_")
    .slice(0, 60);
  const ext = input.fileName.includes(".")
    ? `.${input.fileName.split(".").pop()?.toLowerCase()}`
    : "";
  const publicId =
    resourceType === "raw"
      ? `${Date.now()}_${safeBaseName}${ext}`
      : `${Date.now()}_${safeBaseName}`;

  const signature = signCloudinaryParams(
    {
      folder: cleanFolder,
      public_id: publicId,
      timestamp,
    },
    cfg.apiSecret
  );

  const formData = new FormData();
  const blob = new Blob([new Uint8Array(input.buffer)], {
    type: input.mimeType || "application/octet-stream",
  });
  formData.append("file", blob, input.fileName);
  formData.append("api_key", cfg.apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", cleanFolder);
  formData.append("public_id", publicId);
  formData.append("signature", signature);

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(cfg.cloudName)}/${resourceType}/upload`;
  const res = await fetch(endpoint, {
    method: "POST",
    body: formData,
  });

  const payload = (await res.json()) as {
    secure_url?: string;
    public_id?: string;
    resource_type?: string;
    format?: string;
    bytes?: number;
    error?: { message?: string };
  };

  if (!res.ok || !payload.secure_url || !payload.public_id) {
    throw new Error(payload.error?.message || `Cloudinary upload failed (${res.status}).`);
  }

  return {
    url: payload.secure_url,
    publicId: payload.public_id,
    resourceType,
    format: payload.format,
    bytes: payload.bytes ?? input.buffer.byteLength,
  };
}
