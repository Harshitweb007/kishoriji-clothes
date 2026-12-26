"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import {
  PRODUCT_IMAGE_FALLBACK,
  isConfiguredImageSource,
  normalizeImageUrl,
} from "@/lib/image-utils";

/**
 * Safe wrapper around Next.js <Image> that:
 * - Converts Google Drive sharing links to direct image URLs
 * - Handles invalid or missing URLs cleanly
 * - Falls back once to a local placeholder SVG on load error (no loops)
 * - Uses unoptimized automatically for unconfigured external HTTPS hosts
 */
export default function ProductImage({
  src,
  alt = "Product image",
  className = "object-cover",
  ...props
}) {
  const normalized = normalizeImageUrl(src);
  const [failedSrc, setFailedSrc] = useState(null);

  useEffect(() => {
    setFailedSrc(null);
  }, [normalized]);

  const useFallback = !normalized || failedSrc === normalized;
  const resolvedSrc = useFallback ? PRODUCT_IMAGE_FALLBACK : normalized;
  const unoptimized = useFallback || !isConfiguredImageSource(resolvedSrc);

  return (
    <Image
      {...props}
      src={resolvedSrc}
      alt={alt}
      className={className}
      unoptimized={unoptimized}
      onError={() => {
        if (!useFallback) {
          setFailedSrc(normalized);
        }
      }}
    />
  );
}
