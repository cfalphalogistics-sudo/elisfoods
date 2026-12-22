"use client";

import React, { createContext, useContext, useState, useCallback, useEffect } from "react";
import { fetchCartQuote, type CartQuote } from "@/lib/services/storeService";
import type { AddOn, ProductVariation } from "@/lib/data";

const CART_STORAGE_KEY = "elis-cart";

export interface CartItem {
  id: string;
  productId: string;
  name: string;
  image: string;
  price: number;
  quantity: number;
  size?: string;
  spiceLevel?: string;
  variation?: ProductVariation;
  addOns: AddOn[];
  instructions: string;
}

interface CartContextType {
  items: CartItem[];
  // False until the real cart has been loaded from localStorage (see
  // CartProvider). Pages that branch on `items` being empty at mount —
  // treating it as "cart is empty" or gating a one-time effect — must wait
  // for this to be true first, or they'll act on the pre-hydration [] state.
  isHydrated: boolean;
  addItem: (item: Omit<CartItem, "id">) => void;
  removeItem: (id: string) => void;
  updateQuantity: (id: string, quantity: number) => void;
  updateItem: (id: string, updates: Partial<Omit<CartItem, "id">>) => void;
  clearCart: () => void;
  subtotal: number;
  addOnsTotal: number;
  packagingFee: number;
  /** null until the customer picks a delivery area */
  deliveryFee: number | null;
  discount: number;
  total: number;
  /** Server-confirmed total in pesewas; null while prices are being checked. */
  quotedTotal: number | null;
  /** The last price check failed (e.g. no connection). */
  quoteFailed: boolean;
  retryQuote: () => void;
  /** Reasons the order can't be placed yet, ready to show to the customer. */
  problems: string[];
  /** How much more to spend for free delivery, or 0 if there's no such offer. */
  freeDeliveryGap: number;
  itemCount: number;
  deliveryArea: string;
  setDeliveryArea: (area: string) => void;
  couponCode: string;
  setCouponCode: (code: string) => void;
  appliedCoupon: string | null;
  couponMessage: string | null;
  applyCoupon: () => void;
  customer: CustomerInfo;
  setCustomer: (info: Partial<CustomerInfo>) => void;
}

export interface CustomerInfo {
  name: string;
  phone: string;
  altPhone: string;
  email: string;
  address: string;
  area: string;
  ghanaPostGps: string;
  landmark: string;
  deliveryInstructions: string;
  method: "delivery" | "pickup";
  preferredTime: string;
}

const defaultCustomer: CustomerInfo = {
  name: "",
  phone: "",
  altPhone: "",
  email: "",
  address: "",
  area: "",
  ghanaPostGps: "",
  landmark: "",
  deliveryInstructions: "",
  method: "delivery",
  preferredTime: "As soon as possible",
};

const CartContext = createContext<CartContextType | undefined>(undefined);

function loadStoredCart(): CartItem[] {
  if (typeof window === "undefined") return [];
  try {
    const stored = localStorage.getItem(CART_STORAGE_KEY);
    return stored ? (JSON.parse(stored) as CartItem[]) : [];
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  // Start empty on both the prerendered HTML and the client's first hydration
  // pass, then load real localStorage data after mount. Reading localStorage
  // directly in the initializer would make the first client render diverge
  // from the static HTML (this site is statically exported) and trigger a
  // React hydration mismatch (error #418).
  const [items, setItems] = useState<CartItem[]>([]);
  const [hydrated, setHydrated] = useState(false);
  const [deliveryArea, setDeliveryArea] = useState("");
  const [couponCode, setCouponCode] = useState("");
  const [requestedCoupon, setRequestedCoupon] = useState("");
  const [customer, setCustomerState] = useState<CustomerInfo>(defaultCustomer);
  // `key` records which cart the quote is for, so a stale one is never used to order.
  const [quote, setQuote] = useState<{ key: string; data: CartQuote | null } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setItems(loadStoredCart());
    setHydrated(true);
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
  }, [items, hydrated]);

  const addItem = useCallback((item: Omit<CartItem, "id">) => {
    setItems((prev) => [
      ...prev,
      { ...item, id: `${item.productId}-${Date.now().toString(36)}` },
    ]);
  }, []);

  const removeItem = useCallback((id: string) => {
    setItems((prev) => prev.filter((i) => i.id !== id));
  }, []);

  const updateQuantity = useCallback((id: string, quantity: number) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, quantity: Math.max(1, quantity) } : i))
    );
  }, []);

  const updateItem = useCallback((id: string, updates: Partial<Omit<CartItem, "id">>) => {
    setItems((prev) =>
      prev.map((i) => (i.id === id ? { ...i, ...updates } : i))
    );
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    setCouponCode("");
    setRequestedCoupon("");
  }, []);

  const addOnsTotal = items.reduce(
    (sum, item) => sum + item.addOns.reduce((a, b) => a + b.price, 0) * item.quantity,
    0
  );
  const subtotal = items.reduce((sum, item) => sum + item.price * item.quantity, 0);
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);

  // Fees, coupons and the total come from the server, which reads the admin's
  // settings and uses the same calculation when the order is placed.
  const quoteKey = JSON.stringify({
    items: items.map((i) => ({
      product_id: i.productId,
      name: i.name,
      quantity: i.quantity,
      size: i.size,
      variation_label: i.variation?.label,
      add_ons: i.addOns.map((a) => ({ id: a.id, name: a.name })),
    })),
    method: customer.method,
    area: customer.method === "delivery" ? deliveryArea || null : null,
    coupon_code: requestedCoupon || null,
  });
  const hasItems = items.length > 0;

  useEffect(() => {
    if (!hydrated || !hasItems) {
      setQuote(null);
      return;
    }
    let cancelled = false;
    const timer = setTimeout(async () => {
      const data = await fetchCartQuote(JSON.parse(quoteKey));
      if (cancelled) return;
      setQuote({ key: quoteKey, data });
      if (!data) return;
      // Carts can sit in the browser for weeks: show today's prices.
      setItems((prev) => {
        let changed = false;
        const next = prev.map((item, index) => {
          const line = data.items.find((l) => l.index === index);
          if (!line) return item;
          const price = line.price / 100;
          const addOns = item.addOns.map((a, i) => ({ ...a, price: (line.add_ons[i]?.price ?? a.price * 100) / 100 }));
          if (price === item.price && addOns.every((a, i) => a.price === item.addOns[i].price)) return item;
          changed = true;
          return { ...item, price, addOns };
        });
        return changed ? next : prev;
      });
    }, 250);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [quoteKey, hydrated, hasItems, attempt]);

  // While a new quote loads, keep showing the last fees rather than flickering to zero.
  const data = quote?.data ?? null;
  const isCurrent = quote?.key === quoteKey;
  const packagingFee = (data?.packaging_fee ?? 0) / 100;
  const deliveryFee =
    customer.method === "pickup" ? 0 : !deliveryArea || !data || data.delivery_fee === null ? null : data.delivery_fee / 100;
  const discount = (data?.discount ?? 0) / 100;
  const total =
    isCurrent && data ? data.total / 100 : Math.max(0, subtotal + addOnsTotal + packagingFee + (deliveryFee ?? 0) - discount);
  const freeDeliveryMin = (data?.free_delivery_min ?? 0) / 100;
  const freeDeliveryGap = customer.method === "delivery" ? Math.max(0, freeDeliveryMin - subtotal - addOnsTotal) : 0;

  const applyCoupon = useCallback(() => setRequestedCoupon(couponCode.trim().toUpperCase()), [couponCode]);
  const retryQuote = useCallback(() => setAttempt((n) => n + 1), []);

  const setCustomer = useCallback((info: Partial<CustomerInfo>) => {
    setCustomerState((prev) => ({ ...prev, ...info }));
  }, []);

  return (
    <CartContext.Provider
      value={{
        items,
        isHydrated: hydrated,
        addItem,
        removeItem,
        updateQuantity,
        updateItem,
        clearCart,
        subtotal,
        addOnsTotal,
        packagingFee,
        deliveryFee,
        discount,
        total,
        quotedTotal: isCurrent && data ? data.total : null,
        quoteFailed: isCurrent && !data,
        retryQuote,
        problems: isCurrent && data ? data.problems.map((p) => p.message) : [],
        freeDeliveryGap,
        itemCount,
        deliveryArea,
        setDeliveryArea,
        couponCode,
        setCouponCode,
        appliedCoupon: data?.coupon ?? null,
        couponMessage: isCurrent ? data?.coupon_message ?? null : null,
        applyCoupon,
        customer,
        setCustomer,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) throw new Error("useCart must be used within CartProvider");
  return context;
}
