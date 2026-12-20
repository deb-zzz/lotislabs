import { open, stat } from "node:fs/promises";
import { NextResponse } from "next/server";
import {
  contentDisposition,
  downloadDir,
  downloadFileName,
  mimeFor,
  resolveInside,
} from "@/lib/file-transfer";

export const runtime = "nodejs";

async function downloadTarget() {
  const filename = downloadFileName();
  const filePath = resolveInside(downloadDir(), filename);
  const info = await stat(filePath);
  if (!info.isFile()) {
    throw new Error("Download file is missing.");
  }
  return { filename, filePath, size: info.size };
}

function downloadHeaders(filename: string, size: number) {
  return {
    "Content-Type": mimeFor(filename),
    "Content-Length": String(size),
    "Content-Disposition": contentDisposition(filename),
    "X-Content-Type-Options": "nosniff",
    "Cache-Control": "no-store",
  };
}

export async function HEAD() {
  try {
    const { filename, size } = await downloadTarget();
    return new Response(null, { headers: downloadHeaders(filename, size) });
  } catch {
    return NextResponse.json({ ok: false, error: "Download file is missing." }, { status: 404 });
  }
}

export async function GET() {
  try {
    const { filename, filePath, size } = await downloadTarget();
    const file = await open(filePath, "r");
    return new Response(file.readableWebStream(), {
      headers: downloadHeaders(filename, size),
    });
  } catch (error) {
    const invalid = error instanceof Error && error.message.startsWith("Invalid file");
    return NextResponse.json(
      {
        ok: false,
        error: invalid ? "Download file is not configured." : "Download file is missing.",
      },
      { status: invalid ? 500 : 404 }
    );
  }
}
