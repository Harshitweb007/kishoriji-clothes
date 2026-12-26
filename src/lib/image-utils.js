export const PRODUCT_IMAGE_FALLBACK = "/images/placeholder-product.svg";

export const CONFIGURED_IMAGE_HOSTS = new Set([
  "images.unsplash.com",
  "res.cloudinary.com",
  "drive.google.com",
  "drive.usercontent.google.com",
  "lh3.googleusercontent.com",
]);

/**
 * Extracts a Google Drive file ID from common sharing and direct URL formats.
 */
export function extractGoogleDriveFileId(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;

  let parsed;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return null;
  }

  const host = parsed.hostname.toLowerCase();
  const isDriveHost =
    host === "drive.google.com" ||
    host === "docs.google.com" ||
    host === "drive.usercontent.google.com" ||
    host === "lh3.googleusercontent.com";

  if (!isDriveHost) return null;

  // https://drive.google.com/file/d/<FILE_ID>/view?usp=sharing
  const fileMatch = parsed.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
  if (fileMatch?.[1]) return fileMatch[1];

  // https://lh3.googleusercontent.com/d/<FILE_ID>
  const lh3Match = parsed.pathname.match(/\/d\/([a-zA-Z0-9_-]+)/);
  if (lh3Match?.[1]) return lh3Match[1];

  // https://drive.google.com/open?id=<FILE_ID>
  // https://drive.google.com/uc?export=view&id=<FILE_ID>
  // https://drive.google.com/thumbnail?id=<FILE_ID>
  // https://drive.usercontent.google.com/download?id=<FILE_ID>&export=view
  const idParam = parsed.searchParams.get("id");
  if (idParam && /^[a-zA-Z0-9_-]+$/.test(idParam)) return idParam;

  return null;
}

/**
 * Normalizes a product image URL:
 * - Converts Google Drive sharing links to direct image URLs (lh3.googleusercontent.com)
 * - Allows safe relative paths (/images/..., /uploads/...)
 * - Allows valid http(s) URLs
 * - Returns null for empty or invalid URLs
 */
export function normalizeImageUrl(rawUrl) {
  if (!rawUrl || typeof rawUrl !== "string") return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;

  // Local path stored in /public
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) {
    return trimmed;
  }

  let parsed;
  try {
    parsed = new URL(trimmed);
  } catch {
    return null;
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return null;
  }

  const driveId = extractGoogleDriveFileId(trimmed);
  if (driveId) {
    return `https://lh3.googleusercontent.com/d/${driveId}`;
  }

  return parsed.toString();
}

export function isValidImageUrl(rawUrl) {
  return normalizeImageUrl(rawUrl) !== null;
}

/**
 * Returns true if the URL is safe for Next.js Image Optimization without
 * throwing an "unconfigured hostname" runtime error.
 */
export function isConfiguredImageSource(url) {
  if (!url || typeof url !== "string") return false;
  if (url.startsWith("/") && !url.startsWith("//")) {
    // Avoid sending SVG through Next image optimizer
    return !url.toLowerCase().endsWith(".svg");
  }
  try {
    const parsed = new URL(url);
    return (
      parsed.protocol === "https:" &&
      CONFIGURED_IMAGE_HOSTS.has(parsed.hostname.toLowerCase())
    );
  } catch {
    return false;
  }
}
