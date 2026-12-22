import { storeSettings as staticSettings, deliveryAreas as staticAreas } from "@/lib/data";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://localhost:8000";

function asArray<T>(data: unknown): T[] {
  if (Array.isArray(data)) return data as T[];
  const obj = data as { data?: unknown } | undefined;
  return Array.isArray(obj?.data) ? (obj.data as T[]) : [];
}

function normalizePrice(amount: number | undefined): number {
  return typeof amount === "number" ? amount / 100 : 0;
}

interface ApiStoreSettings {
  phone: string;
  whatsapp: string;
  email: string;
  social: { facebook: string; instagram: string; tiktok: string };
  hours: { open: string; close: string };
  packagingFee: number;
  isOpen: boolean;
  paymentMethods?: unknown;
  pickupLocation?: string;
}

function normalizeStoreSettings(s: ApiStoreSettings) {
  const methods = asArray<string>(s.paymentMethods);

  return {
    phone: s.phone,
    whatsapp: s.whatsapp,
    email: s.email,
    social: {
      facebook: s.social?.facebook || staticSettings.social.facebook,
      instagram: s.social?.instagram || staticSettings.social.instagram,
      tiktok: s.social?.tiktok || staticSettings.social.tiktok,
    },
    hours_open: s.hours.open,
    hours_close: s.hours.close,
    is_open: s.isOpen,
    payment_methods: methods.length ? methods : ["hubtel", "cash", "whatsapp"],
    pickup_location: s.pickupLocation ?? "Eli's Food Kitchen, Accra",
  };
}

const fallbackStoreSettings = {
  phone: staticSettings.phone,
  whatsapp: staticSettings.whatsapp,
  email: staticSettings.email,
  social: staticSettings.social,
  hours_open: staticSettings.hours.open,
  hours_close: staticSettings.hours.close,
  is_open: staticSettings.isOpen,
  payment_methods: asArray<string>(staticSettings.paymentMethods),
  pickup_location: staticSettings.pickupLocation ?? "Eli's Food Kitchen, Accra",
};

export async function fetchStoreSettings() {
  try {
    const res = await fetch(`${API_BASE}/api/store-settings`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    if (!data || typeof data !== "object") return fallbackStoreSettings;
    return normalizeStoreSettings(data as ApiStoreSettings);
  } catch (error) {
    console.error("Failed to fetch store settings from API, using static data:", error);
    return fallbackStoreSettings;
  }
}

interface ApiDeliveryArea {
  id?: number;
  name: string;
  slug: string;
  fee: number;
  min_order: number;
}

function normalizeDeliveryArea(area: ApiDeliveryArea) {
  return {
    id: area.slug,
    name: area.name,
    fee: normalizePrice(area.fee),
    minOrder: normalizePrice(area.min_order),
  };
}

export async function fetchDeliveryAreas() {
  try {
    const res = await fetch(`${API_BASE}/api/delivery-areas`, {
      headers: { Accept: "application/json" },
    });
    if (!res.ok) throw new Error(`API error: ${res.status}`);
    const data = await res.json();
    return asArray<ApiDeliveryArea>(data).map(normalizeDeliveryArea);
  } catch (error) {
    console.error("Failed to fetch delivery areas from API, using static data:", error);
    return staticAreas;
  }
}

export async function sendContactMessage(message: { name: string; contact: string; message: string }): Promise<boolean> {
  try {
    const res = await fetch(`${API_BASE}/api/contact`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(message),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export interface CartQuoteRequest {
  items: {
    product_id: string;
    name: string;
    quantity: number;
    size?: string;
    variation_label?: string;
    add_ons: { id: string; name: string }[];
  }[];
  method: "delivery" | "pickup";
  area: string | null;
  coupon_code: string | null;
}

/** What the order costs, worked out by the server. Amounts are in pesewas. */
export interface CartQuote {
  items: { index: number; price: number; add_ons: { name: string; price: number }[] }[];
  subtotal: number;
  add_ons_total: number;
  packaging_fee: number;
  /** null until a delivery area is chosen */
  delivery_fee: number | null;
  discount: number;
  total: number;
  free_delivery_min: number;
  coupon: string | null;
  coupon_message: string | null;
  problems: { type: "item" | "area" | "min_order"; index?: number; message: string }[];
}

export async function fetchCartQuote(request: CartQuoteRequest): Promise<CartQuote | null> {
  try {
    const res = await fetch(`${API_BASE}/api/cart/quote`, {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(request),
    });
    return res.ok ? ((await res.json()) as CartQuote) : null;
  } catch {
    return null;
  }
}
