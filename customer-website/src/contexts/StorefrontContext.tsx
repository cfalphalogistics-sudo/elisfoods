"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { fetchStorefront, storefrontDefaults, type StorefrontContent } from "@/lib/storefront";

const StorefrontContext = createContext<StorefrontContent>(storefrontDefaults);

/**
 * `initial` is the content baked in when the shop was built. The latest edits
 * load right after, so the owner's changes show without a new release.
 */
export function StorefrontProvider({ initial, children }: { initial: StorefrontContent; children: React.ReactNode }) {
  const [content, setContent] = useState(initial);

  useEffect(() => {
    let cancelled = false;
    fetchStorefront().then((live) => {
      if (live && !cancelled) setContent(live);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    document.title = content.seo.title;
    document.querySelector('meta[name="description"]')?.setAttribute("content", content.seo.description);
  }, [content.seo]);

  return <StorefrontContext.Provider value={content}>{children}</StorefrontContext.Provider>;
}

export function useStorefront(): StorefrontContent {
  return useContext(StorefrontContext);
}
