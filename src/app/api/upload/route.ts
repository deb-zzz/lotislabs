import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { NextResponse } from "next/server";
import {
  isAllowedUpload,
  MAX_UPLOAD_BYTES,
  MAX_UPLOAD_FILES,
  resolveInside,
  sanitizeUploadName,
  uploadDir,
} from "@/lib/file-transfer";

export const runtime = "nodejs";

const WINDOW_MS = 60_000;
const MAX_REQUESTS_PER_WINDOW = 10;
const hits = new Map<string, number[]>();

function clientKey(request: Request) {
  return request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
}

function allowRequest(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((time) => now - time < WINDOW_MS);
  if (recent.length >= MAX_REQUESTS_PER_WINDOW) {
    hits.set(key, recent);
    return false;
  }
  recent.push(now);
  hits.set(key, recent);
  return true;
}

function collectFiles(formData: FormData) {
  const files: File[] = [];
  for (const value of formData.values()) {
    if (value instanceof File && value.size > 0) files.push(value);
  }
  return files;
}

export async function POST(request: Request) {
  if (!allowRequest(clientKey(request))) {
    return NextResponse.json({ ok: false, error: "Too many uploads. Try again shortly." }, { status: 429 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ ok: false, error: "Send the files as form data." }, { status: 400 });
  }

  const files = collectFiles(formData);
  if (files.length === 0) {
    return NextResponse.json({ ok: false, error: "Add at least one file." }, { status: 400 });
  }
  if (files.length > MAX_UPLOAD_FILES) {
    return NextResponse.json(
      { ok: false, error: `Upload up to ${MAX_UPLOAD_FILES} files at a time.` },
      { status: 400 }
    );
  }

  const destination = uploadDir();
  await mkdir(destination, { recursive: true });

  const saved: string[] = [];

  for (const file of files) {
    const originalName = sanitizeUploadName(file.name);
    if (!isAllowedUpload(originalName)) {
      return NextResponse.json(
        { ok: false, error: `${originalName} is not an allowed file type.` },
        { status: 400 }
      );
    }
    if (file.size > MAX_UPLOAD_BYTES) {
      return NextResponse.json(
        { ok: false, error: `${originalName} is larger than 10 MB.` },
        { status: 400 }
      );
    }

    const storedName = `${Date.now()}-${crypto.randomUUID()}-${originalName}`;
    const target = resolveInside(destination, storedName);
    const bytes = Buffer.from(await file.arrayBuffer());
    await writeFile(target, bytes);
    saved.push(path.basename(target));
  }

  return NextResponse.json({ ok: true, count: saved.length });
}
