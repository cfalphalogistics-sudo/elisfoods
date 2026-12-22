import defaults from "./storefront-defaults.json";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

/** Everything the owner can edit in Admin → Storefront Content. */
export type StorefrontContent = typeof defaults;

export const storefrontDefaults: StorefrontContent = defaults;

/** Returns null when the API can't be reached, so callers keep what they have. */
export async function fetchStorefront(cacheKey = ""): Promise<StorefrontContent | null> {
  try {
    const res = await fetch(`${API_BASE}/api/storefront${cacheKey && `?v=${cacheKey}`}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(10_000),
    });
    if (!res.ok) return null;
    return { ...defaults, ...((await res.json()) as Partial<StorefrontContent>) };
  } catch {
    return null;
  }
}
