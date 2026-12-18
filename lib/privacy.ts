export type FileCategory = "photos" | "video" | "docs" | "other";

export type PreviewVariant = "doc" | "sheet" | "slide" | "media" | "code";

export type FileBadgeInfo = {
  code: string;
  bgClass: string;
  textClass: string;
  category: FileCategory;
  preview: PreviewVariant;
  extension: string;
};

const PHOTO_EXTS = new Set(["jpg", "jpeg", "png", "gif", "webp", "svg", "bmp", "ico", "avif", "heic"]);
const VIDEO_EXTS = new Set(["mp4", "webm", "mov", "mkv", "avi", "m4v", "mp3", "wav", "ogg", "flac", "aac"]);
const DOC_EXTS = new Set(["doc", "docx", "rtf", "odt", "txt", "md", "pdf"]);
const SHEET_EXTS = new Set(["xls", "xlsx", "csv", "ods", "tsv"]);
const SLIDE_EXTS = new Set(["ppt", "pptx", "key", "odp"]);
const CODE_EXTS = new Set(["js", "ts", "tsx", "jsx", "json", "py", "rs", "go", "html", "css", "sh", "yml", "yaml", "toml", "sql"]);

export function getFileExtension(fileName: string): string {
  const idx = fileName.lastIndexOf(".");
  if (idx <= 0 || idx === fileName.length - 1) return "";
  return fileName.slice(idx + 1).toLowerCase();
}

export function categorizeFile(fileName: string, mime = ""): FileCategory {
  const ext = getFileExtension(fileName);
  const lowerMime = mime.toLowerCase();

  if (lowerMime.startsWith("image/") || PHOTO_EXTS.has(ext)) return "photos";
  if (lowerMime.startsWith("video/") || lowerMime.startsWith("audio/") || VIDEO_EXTS.has(ext)) return "video";
  if (
    lowerMime.includes("pdf") ||
    lowerMime.includes("word") ||
    lowerMime.includes("sheet") ||
    lowerMime.includes("excel") ||
    lowerMime.includes("presentation") ||
    lowerMime.startsWith("text/") ||
    DOC_EXTS.has(ext) ||
    SHEET_EXTS.has(ext) ||
    SLIDE_EXTS.has(ext)
  ) {
    return "docs";
  }
  return "other";
}

export function getFileBadgeInfo(fileName: string, mime = ""): FileBadgeInfo {
  const ext = getFileExtension(fileName);
  const category = categorizeFile(fileName, mime);

  if (ext === "doc" || ext === "docx" || ext === "rtf" || ext === "odt") {
    return {
      code: "W",
      bgClass: "bg-blue-500/90",
      textClass: "text-white",
      category: "docs",
      preview: "doc",
      extension: ext ? `.${ext}` : "",
    };
  }
  if (SHEET_EXTS.has(ext)) {
    return {
      code: "X",
      bgClass: "bg-emerald-600/90",
      textClass: "text-white",
      category: "docs",
      preview: "sheet",
      extension: ext ? `.${ext}` : "",
    };
  }
  if (SLIDE_EXTS.has(ext)) {
    return {
      code: "P",
      bgClass: "bg-orange-500/90",
      textClass: "text-white",
      category: "docs",
      preview: "slide",
      extension: ext ? `.${ext}` : "",
    };
  }
  if (ext === "pdf") {
    return {
      code: "PDF",
      bgClass: "bg-rose-500/90",
      textClass: "text-white",
      category: "docs",
      preview: "doc",
      extension: ".pdf",
    };
  }
  if (ext === "txt" || ext === "md") {
    return {
      code: "TXT",
      bgClass: "bg-rose-400/90",
      textClass: "text-zinc-950",
      category: "docs",
      preview: "doc",
      extension: `.${ext}`,
    };
  }
  if (category === "photos") {
    return {
      code: "IMG",
      bgClass: "bg-violet-500/90",
      textClass: "text-white",
      category: "photos",
      preview: "media",
      extension: ext ? `.${ext}` : "",
    };
  }
  if (category === "video") {
    return {
      code: mime.startsWith("audio/") ? "AUD" : "VID",
      bgClass: "bg-amber-400/95",
      textClass: "text-zinc-950",
      category: "video",
      preview: "media",
      extension: ext ? `.${ext}` : "",
    };
  }
  if (CODE_EXTS.has(ext)) {
    return {
      code: ext.slice(0, 3).toUpperCase(),
      bgClass: "bg-teal-500/90",
      textClass: "text-zinc-950",
      category: "other",
      preview: "code",
      extension: `.${ext}`,
    };
  }

  return {
    code: ext ? ext.slice(0, 3).toUpperCase() : "BIN",
    bgClass: "bg-emerald-500/85",
    textClass: "text-zinc-950",
    category: "other",
    preview: "code",
    extension: ext ? `.${ext}` : "",
  };
}

export const CATEGORY_META: Record<
  FileCategory,
  { label: string; accentColor: string; dotClass: string; tabClass: string; ringClass: string }
> = {
  photos: {
    label: "Photos",
    accentColor: "#8b5cf6",
    dotClass: "bg-violet-500",
    tabClass: "bg-violet-500",
    ringClass: "border-violet-500/40",
  },
  video: {
    label: "Video",
    accentColor: "#f59e0b",
    dotClass: "bg-amber-400",
    tabClass: "bg-amber-400",
    ringClass: "border-amber-400/40",
  },
  docs: {
    label: "Docs",
    accentColor: "#f43f5e",
    dotClass: "bg-rose-500",
    tabClass: "bg-rose-500",
    ringClass: "border-rose-500/40",
  },
  other: {
    label: "Other",
    accentColor: "#10b981",
    dotClass: "bg-emerald-500",
    tabClass: "bg-emerald-500",
    ringClass: "border-emerald-500/40",
  },
};

const STRIPPABLE_IMAGE_MIMES = new Set(["image/jpeg", "image/png", "image/webp"]);

/**
 * Strips EXIF, GPS, camera serial, and embedded thumbnail metadata from raster images
 * by re-rendering pixel data onto an offscreen canvas in browser memory.
 */
export async function stripImageMetadata(
  file: File,
): Promise<{ file: File; stripped: boolean }> {
  const mime = file.type.toLowerCase();
  if (!STRIPPABLE_IMAGE_MIMES.has(mime) || typeof document === "undefined") {
    return { file, stripped: false };
  }

  try {
    const bitmap = await createImageBitmap(file);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = bitmap.width;
      canvas.height = bitmap.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        return { file, stripped: false };
      }
      ctx.drawImage(bitmap, 0, 0);

      const blob = await new Promise<Blob | null>((resolve) => {
        canvas.toBlob(
          (result) => resolve(result),
          mime,
          mime === "image/png" ? undefined : 0.92,
        );
      });

      if (!blob) {
        return { file, stripped: false };
      }

      const cleanFile = new File([blob], file.name, {
        type: mime,
        lastModified: 0, // Zero out lastModified timestamp for extra privacy
      });
      return { file: cleanFile, stripped: true };
    } finally {
      bitmap.close();
    }
  } catch {
    return { file, stripped: false };
  }
}

/**
 * Generates an anonymized filename preserving only the original extension.
 */
export function anonymizeFilename(originalName: string): string {
  const ext = getFileExtension(originalName);
  const randBytes = crypto.getRandomValues(new Uint8Array(3));
  const suffix = Array.from(randBytes)
    .map((b) => b.toString(16).padStart(2, "0"))
    .join("");
  return ext ? `peerbox-${suffix}.${ext}` : `peerbox-${suffix}`;
}

export type StorageAuditSnapshot = {
  localStorageKeys: number;
  sessionStorageKeys: number;
  cookiesCount: number;
  secureContext: boolean;
  webCryptoAvailable: boolean;
  webRtcAvailable: boolean;
};

/**
 * Audits browser storage and security primitives so users can verify zero persistence.
 */
export function auditBrowserStorage(): StorageAuditSnapshot {
  if (typeof window === "undefined") {
    return {
      localStorageKeys: 0,
      sessionStorageKeys: 0,
      cookiesCount: 0,
      secureContext: false,
      webCryptoAvailable: false,
      webRtcAvailable: false,
    };
  }

  let localKeys = 0;
  let sessionKeys = 0;
  let cookiesCount = 0;

  try {
    localKeys = window.localStorage.length;
  } catch {}
  try {
    sessionKeys = window.sessionStorage.length;
  } catch {}
  try {
    const raw = document.cookie.trim();
    cookiesCount = raw ? raw.split(";").filter(Boolean).length : 0;
  } catch {}

  return {
    localStorageKeys: localKeys,
    sessionStorageKeys: sessionKeys,
    cookiesCount,
    secureContext: Boolean(window.isSecureContext),
    webCryptoAvailable: Boolean(window.crypto?.subtle),
    webRtcAvailable: Boolean(window.RTCPeerConnection),
  };
}
