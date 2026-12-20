"use client";

import { useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

type Status = "idle" | "downloading" | "ready" | "uploading" | "success" | "error";

function filenameFromDisposition(header: string | null) {
  if (!header) return "download";
  const utf = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utf?.[1]) return decodeURIComponent(utf[1]);
  const plain = header.match(/filename="([^"]+)"/i);
  return plain?.[1] ?? "download";
}

export function DownloadUploadFlow({
  className,
  label = "Download",
}: {
  className?: string;
  label?: string;
}) {
  const inputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const [status, setStatus] = useState<Status>("idle");
  const [open, setOpen] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [files, setFiles] = useState<File[]>([]);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!open) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  function addFiles(list: FileList | File[]) {
    const next = Array.from(list);
    setFiles((current) => {
      const names = new Set(current.map((file) => `${file.name}-${file.size}`));
      return [...current, ...next.filter((file) => !names.has(`${file.name}-${file.size}`))];
    });
    setStatus("ready");
    setMessage("");
  }

  function startAttachmentDownload(filename: string) {
    const link = document.createElement("a");
    link.href = "/api/download";
    link.download = filename;
    link.rel = "noopener";
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  async function onDownload() {
    setStatus("downloading");
    setMessage("");
    try {
      const response = await fetch("/api/download", { method: "HEAD" });
      if (!response.ok) {
        setStatus("error");
        setMessage("Could not download the file.");
        return;
      }

      const filename = filenameFromDisposition(response.headers.get("Content-Disposition"));
      startAttachmentDownload(filename);

      setFiles([]);
      setStatus("ready");
      setOpen(true);
    } catch {
      setStatus("error");
      setMessage("Network error. Try the download again.");
    }
  }

  async function onUpload() {
    if (files.length === 0) {
      setStatus("error");
      setMessage("Drop or choose at least one file.");
      return;
    }

    setStatus("uploading");
    setMessage("");

    const body = new FormData();
    for (const file of files) body.append("files", file);

    try {
      const response = await fetch("/api/upload", { method: "POST", body });
      const json = (await response.json()) as { ok: boolean; error?: string; count?: number };
      if (!response.ok || !json.ok) {
        setStatus("error");
        setMessage(json.error ?? "Could not upload the files.");
        return;
      }
      setFiles([]);
      setStatus("success");
      setMessage(
        json.count === 1 ? "File uploaded." : `${json.count ?? files.length} files uploaded.`
      );
    } catch {
      setStatus("error");
      setMessage("Network error. Try the upload again.");
    }
  }

  return (
    <>
      <button
        type="button"
        onClick={onDownload}
        disabled={status === "downloading"}
        className={cn(
          "inline-flex h-12 items-center justify-center rounded-full bg-[#c4a05a] px-7 text-sm font-medium text-[#1a1408] transition hover:bg-[#d4b36a]",
          "disabled:pointer-events-none disabled:opacity-50",
          className
        )}
      >
        {status === "downloading" ? "Applying…" : label}
      </button>
      {status === "error" && !open ? (
        <p className="mt-3 text-sm text-red-300" role="alert">
          {message}
        </p>
      ) : null}

      {open ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-[#07080A]/80 px-5">
          <button
            type="button"
            aria-label="Close upload window"
            className="absolute inset-0 cursor-default"
            onClick={() => setOpen(false)}
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby={`${inputId}-title`}
            className="relative z-[1] w-full max-w-lg rounded-[1.6rem] border border-white/10 bg-[#0c0d10] p-6 sm:p-8"
          >
            <p className="text-[11px] tracking-[0.28em] text-[#c4a05a] uppercase">Upload</p>
            <h2 id={`${inputId}-title`} className="font-heading mt-3 text-3xl text-zinc-50">
              Drop files to upload
            </h2>
            <p className="mt-3 text-sm leading-6 text-zinc-400">
              Upload your resume or cover letter.
            </p>

            <label
              htmlFor={inputId}
              onDragEnter={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={(event) => {
                event.preventDefault();
                setDragging(false);
              }}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                if (event.dataTransfer.files.length) addFiles(event.dataTransfer.files);
              }}
              className={cn(
                "mt-6 flex min-h-[180px] cursor-pointer flex-col items-center justify-center rounded-[1.2rem] border border-dashed px-5 py-8 text-center transition",
                dragging ? "border-[#c4a05a] bg-[#c4a05a]/10" : "border-white/20 bg-white/[0.03]"
              )}
            >
              <span className="text-sm text-zinc-200">Drag and drop files here</span>
              <span className="mt-2 text-xs tracking-[0.18em] text-zinc-500 uppercase">
                or click to choose
              </span>
              <input
                ref={inputRef}
                id={inputId}
                type="file"
                multiple
                className="sr-only"
                accept=".pdf,.doc,.docx,.txt,.png,.jpg,.jpeg,.webp"
                onChange={(event) => {
                  if (event.target.files?.length) addFiles(event.target.files);
                  event.target.value = "";
                }}
              />
            </label>

            {files.length > 0 ? (
              <ul className="mt-4 space-y-2 text-sm text-zinc-300">
                {files.map((file) => (
                  <li key={`${file.name}-${file.size}`} className="truncate">
                    {file.name}
                  </li>
                ))}
              </ul>
            ) : null}

            {message ? (
              <p
                className={cn(
                  "mt-4 rounded-lg border px-3 py-2 text-sm",
                  status === "success"
                    ? "border-[#c4a05a]/40 bg-[#c4a05a]/10 text-[#e4c98a]"
                    : "border-red-400/40 bg-red-950/40 text-red-300"
                )}
                role={status === "success" ? "status" : "alert"}
              >
                {message}
              </p>
            ) : null}

            <div className="mt-6 flex flex-wrap items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="inline-flex h-11 items-center rounded-full border border-white/20 px-5 text-sm text-zinc-100 hover:bg-white/10"
              >
                Close
              </button>
              <button
                type="button"
                onClick={onUpload}
                disabled={status === "uploading"}
                className="inline-flex h-11 items-center rounded-full bg-[#c4a05a] px-6 text-sm font-medium text-[#1a1408] hover:bg-[#d4b36a] disabled:pointer-events-none disabled:opacity-50"
              >
                {status === "uploading" ? "Uploading…" : "Upload"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
