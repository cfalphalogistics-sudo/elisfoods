"use client";

import { useCallback, useEffect, useState } from "react";
import Image, { type ImageProps } from "next/image";

const FALLBACK_SRC = "/logo.png";

/**
 * next/image that swaps to the store logo when the photo fails to load
 * (e.g. a deleted stock photo or a missing upload), instead of showing a
 * broken-image icon with alt text.
 */
export default function FallbackImage({ src, alt, className, ...props }: ImageProps) {
  const [failed, setFailed] = useState(false);

  // A new src (e.g. after the API responds) gets a fresh chance to load.
  useEffect(() => setFailed(false), [src]);

  // The page is statically exported, so a photo can fail before React hydrates
  // and attaches onError. Catch that case when the element mounts.
  const checkAlreadyFailed = useCallback((img: HTMLImageElement | null) => {
    if (img && img.complete && img.naturalWidth === 0 && img.getAttribute("src") !== FALLBACK_SRC) {
      setFailed(true);
    }
  }, []);

  const useFallback = failed || !src;

  return (
    <Image
      {...props}
      ref={checkAlreadyFailed}
      alt={alt}
      src={useFallback ? FALLBACK_SRC : src}
      className={useFallback ? `${className ?? ""} !object-contain bg-surface-container-low p-6` : className}
      onError={() => setFailed(true)}
    />
  );
}
