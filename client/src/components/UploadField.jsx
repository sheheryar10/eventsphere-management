import { useRef, useState } from "react";
import { FileText, ImagePlus, Loader2, Paperclip, Trash2, UploadCloud, X } from "lucide-react";
import api, { getErrorMessage, uploadDocument, uploadImage } from "../api/client";
import { useToast } from "../context/ToastContext";
import { Button, Label, cn } from "./ui";

const MAX_IMAGE_MB = 3;
const MAX_DOC_MB = 8;
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp", "image/gif"];
const DOC_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
  ...IMAGE_TYPES,
];

const fileNameFromUrl = (url = "") => {
  try {
    const clean = String(url).split("?")[0];
    const base = decodeURIComponent(clean.split("/").pop() || "file");
    return base.replace(/^(img|doc)_\d+_[a-z0-9]+_/i, "") || base;
  } catch {
    return "file";
  }
};

/* ------------------------------------------------------------------ Image */
/**
 * Real image upload (multipart → server/uploads) with live preview.
 * Used for expo cover images and exhibitor company logos.
 */
export function ImageUpload({
  label = "Image",
  value = "",
  onChange,
  hint = "JPG, PNG, WEBP or GIF · up to 3 MB",
  previewClass = "aspect-[16/7] w-full",
  rounded = "rounded-xl",
  compact = false,
}) {
  const { toast } = useToast();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [failed, setFailed] = useState(false);
  const [showUrl, setShowUrl] = useState(false);

  const handleFile = async (file) => {
    if (!file) return;
    if (!IMAGE_TYPES.includes(file.type)) {
      toast("Please choose a JPG, PNG, WEBP or GIF image", "error");
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast(`Image is too large. Maximum size is ${MAX_IMAGE_MB} MB`, "error");
      return;
    }
    setBusy(true);
    try {
      const data = await uploadImage(file);
      setFailed(false);
      onChange?.(data.url);
      toast("Image uploaded");
    } catch (err) {
      toast(getErrorMessage(err, "Image upload failed"), "error");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  };

  const remove = async () => {
    const filename = String(value).split("/uploads/")[1];
    onChange?.("");
    setFailed(false);
    if (filename) {
      // Best-effort cleanup of the orphaned upload; ignore failures.
      api.delete(`/uploads/${filename}`).catch(() => {});
    }
  };

  return (
    <div>
      {label && <Label>{label}</Label>}
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFile(e.dataTransfer.files?.[0]);
        }}
        className={cn(
          "relative flex items-center justify-center overflow-hidden border-2 border-dashed bg-slate-50 transition",
          rounded,
          previewClass,
          dragOver ? "border-indigo-500 bg-indigo-50" : "border-slate-300 hover:border-indigo-400"
        )}
      >
        {value && !failed ? (
          <>
            <img
              src={value}
              alt="Upload preview"
              className="absolute inset-0 h-full w-full object-cover"
              onError={() => setFailed(true)}
            />
            <div className="absolute inset-0 bg-slate-950/0 transition hover:bg-slate-950/40" />
            <div className="absolute right-2 top-2 flex gap-1.5">
              <Button
                size="xs"
                variant="outline"
                type="button"
                onClick={() => inputRef.current?.click()}
                loading={busy}
              >
                <ImagePlus size={13} /> Change
              </Button>
              <Button size="xs" variant="danger" type="button" onClick={remove}>
                <Trash2 size={13} />
              </Button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            disabled={busy}
            className="flex h-full w-full cursor-pointer flex-col items-center justify-center gap-2 px-4 py-6 text-center text-slate-500"
          >
            {busy ? (
              <Loader2 size={22} className="animate-spin text-indigo-600" />
            ) : compact ? (
              <span className="flex flex-col items-center gap-2">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                  <ImagePlus size={19} />
                </span>
                <span className="text-xs font-semibold text-slate-700">Click to upload</span>
              </span>
            ) : (
              <>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-indigo-600 shadow-sm">
                  <UploadCloud size={20} />
                </span>
                <span className="text-sm font-semibold text-slate-700">
                  {busy ? "Uploading…" : "Click to upload or drag & drop"}
                </span>
                <span className="text-[11px] text-slate-500">{hint}</span>
              </>
            )}
          </button>
        )}
        {busy && value && (
          <div className="absolute inset-0 flex items-center justify-center bg-white/70">
            <Loader2 size={22} className="animate-spin text-indigo-600" />
          </div>
        )}
      </div>

      <input
        ref={inputRef}
        type="file"
        accept={IMAGE_TYPES.join(",")}
        className="hidden"
        onChange={(e) => handleFile(e.target.files?.[0])}
      />

      <div className="mt-2 flex items-center justify-between gap-2">
        <p className="text-xs text-slate-500">{hint}</p>
        <button
          type="button"
          onClick={() => setShowUrl((s) => !s)}
          className="shrink-0 cursor-pointer text-xs font-medium text-indigo-600 hover:text-indigo-700"
        >
          {showUrl ? "Hide URL option" : "Use an image URL"}
        </button>
      </div>
      {showUrl && (
        <input
          type="url"
          value={value}
          onChange={(e) => {
            setFailed(false);
            onChange?.(e.target.value.trim());
          }}
          placeholder="https://…/cover.jpg"
          className="mt-2 w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs text-slate-700 shadow-sm focus:border-indigo-500 focus:outline-none focus:ring-2 focus:ring-indigo-500/20"
        />
      )}
    </div>
  );
}

/* -------------------------------------------------------------- Documents */
/**
 * Multi-file document upload (PDF/DOC/DOCX/TXT/images → server/uploads).
 * Value is an array of uploaded file URLs stored on the application.
 */
export function DocumentUpload({
  label = "Supporting documents (optional)",
  files = [],
  onChange,
  hint = "PDF, DOC, DOCX, TXT or images · up to 8 MB each · max 8 files",
}) {
  const { toast } = useToast();
  const inputRef = useRef(null);
  const [busy, setBusy] = useState([]); // names currently uploading
  const [dragOver, setDragOver] = useState(false);

  const remaining = Math.max(8 - files.length, 0);

  const handleFiles = async (fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    if (!remaining) {
      toast("You can attach up to 8 documents", "error");
      return;
    }
    const room = incoming.slice(0, remaining);
    if (incoming.length > remaining) {
      toast(`Only ${remaining} more document${remaining === 1 ? "" : "s"} can be added`, "info");
    }

    const uploaded = [];
    for (const file of room) {
      if (!DOC_TYPES.includes(file.type)) {
        toast(`"${file.name}" is not an allowed file type`, "error");
        continue;
      }
      if (file.size > MAX_DOC_MB * 1024 * 1024) {
        toast(`"${file.name}" is larger than ${MAX_DOC_MB} MB`, "error");
        continue;
      }
      setBusy((prev) => [...prev, file.name]);
      try {
        const data = await uploadDocument(file);
        uploaded.push(data.url);
      } catch (err) {
        toast(getErrorMessage(err, `Could not upload "${file.name}"`), "error");
      } finally {
        setBusy((prev) => prev.filter((n) => n !== file.name));
      }
    }
    if (uploaded.length) {
      onChange?.([...files, ...uploaded]);
      toast(`${uploaded.length} document${uploaded.length === 1 ? "" : "s"} uploaded`);
    }
    if (inputRef.current) inputRef.current.value = "";
  };

  const removeAt = (index) => {
    const url = files[index];
    onChange?.(files.filter((_, i) => i !== index));
    const filename = String(url).split("/uploads/")[1];
    if (filename) api.delete(`/uploads/${filename}`).catch(() => {});
  };

  return (
    <div>
      <Label>{label}</Label>
      <div
        onDragOver={(e) => {
          e.preventDefault();
          setDragOver(true);
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => {
          e.preventDefault();
          setDragOver(false);
          handleFiles(e.dataTransfer.files);
        }}
      >
        <button
          type="button"
          onClick={() => inputRef.current?.click()}
          disabled={!remaining}
          className={cn(
            "flex w-full cursor-pointer flex-col items-center justify-center gap-1.5 rounded-xl border-2 border-dashed px-4 py-5 text-center transition disabled:cursor-not-allowed disabled:opacity-60",
            dragOver
              ? "border-indigo-500 bg-indigo-50"
              : "border-slate-300 bg-slate-50 hover:border-indigo-400"
          )}
        >
          <span className="flex items-center gap-1.5 text-sm font-semibold text-slate-700">
            <Paperclip size={15} className="text-indigo-600" />
            {remaining ? "Attach files" : "Maximum 8 documents attached"}
          </span>
          <span className="text-[11px] text-slate-500">{hint}</span>
        </button>
      </div>
      <input
        ref={inputRef}
        type="file"
        multiple
        accept={DOC_TYPES.join(",")}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />

      {(files.length > 0 || busy.length > 0) && (
        <ul className="mt-3 space-y-2">
          {files.map((url, index) => (
            <li
              key={`${url}-${index}`}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-white px-3 py-2"
            >
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-50 text-indigo-600">
                <FileText size={15} />
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-medium text-slate-800">
                  {fileNameFromUrl(url)}
                </p>
                <a
                  href={url}
                  target="_blank"
                  rel="noreferrer"
                  className="truncate text-[11px] text-indigo-600 hover:underline"
                >
                  {url}
                </a>
              </div>
              <button
                type="button"
                onClick={() => removeAt(index)}
                className="cursor-pointer rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                aria-label="Remove document"
              >
                <X size={15} />
              </button>
            </li>
          ))}
          {busy.map((name) => (
            <li
              key={name}
              className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2"
            >
              <Loader2 size={15} className="animate-spin text-indigo-600" />
              <span className="truncate text-xs text-slate-600">Uploading {name}…</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
