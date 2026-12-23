import path from "node:path";

export const MAX_UPLOAD_FILES = 5;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

export const ALLOWED_UPLOAD_EXTENSIONS = [
  ".pdf",
  ".doc",
  ".docx",
  ".txt",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
] as const;

const MIME_BY_EXTENSION: Record<string, string> = {
  ".pdf": "application/pdf",
  ".doc": "application/msword",
  ".docx": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  ".txt": "text/plain; charset=utf-8",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".webp": "image/webp",
  ".csv": "text/csv; charset=utf-8",
  ".zip": "application/zip",
};

export function downloadDir() {
  return path.join(process.cwd(), "private", "downloads");
}

export function uploadDir() {
  const configured = process.env.XELORA_UPLOAD_DIR?.trim();
  return configured ? path.resolve(configured) : path.join(process.cwd(), "private", "uploads");
}

export function downloadFileName() {
  const configured = process.env.XELORA_DOWNLOAD_FILE?.trim();
  return configured && isSafeBaseName(configured) ? configured : "Senior_Blockchain_Engineer.docx";
}

export function isSafeBaseName(name: string) {
  if (!name || name !== path.basename(name)) return false;
  if (name === "." || name === "..") return false;
  return !name.includes("\0");
}

export function resolveInside(dir: string, name: string) {
  if (!isSafeBaseName(name)) {
    throw new Error("Invalid file name.");
  }
  const resolvedDir = path.resolve(dir);
  const resolvedFile = path.resolve(resolvedDir, name);
  const relative = path.relative(resolvedDir, resolvedFile);
  if (!relative || relative.startsWith("..") || path.isAbsolute(relative)) {
    throw new Error("Invalid file path.");
  }
  return resolvedFile;
}

export function extensionOf(name: string) {
  return path.extname(name).toLowerCase();
}

export function mimeFor(name: string) {
  return MIME_BY_EXTENSION[extensionOf(name)] ?? "application/octet-stream";
}

export function isAllowedUpload(name: string) {
  return (ALLOWED_UPLOAD_EXTENSIONS as readonly string[]).includes(extensionOf(name));
}

export function sanitizeUploadName(name: string) {
  const base = path.basename(name).replace(/[^\w.\- ()]/g, "_").trim();
  if (!base || base === "." || base === "..") return "upload";
  return base.slice(0, 120);
}

export function contentDisposition(filename: string) {
  const safe = filename.replace(/["\\]/g, "_");
  return `attachment; filename="${safe}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}
