import type { CartItem, CustomerInfo } from "@/contexts/CartContext";
import { formatPrice } from "@/lib/data";
import type { StorefrontContent } from "@/lib/storefront";

/** What the confirmation page shows. Kept for this tab so a refresh doesn't lose it. */
export interface LastOrder {
  reference: string;
  total: number;
  method: string;
  fulfilment: "delivery" | "pickup";
  phone: string;
  whatsappUrl: string | null;
  items: { name: string; quantity: number; addOns: string[]; total: number }[];
}

const KEY = "elis-last-order";

export function saveLastOrder(order: LastOrder) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(order));
  } catch {
    // Private browsing with storage off: the order is placed all the same.
  }
}

export function loadLastOrder(): LastOrder | null {
  try {
    return JSON.parse(sessionStorage.getItem(KEY) ?? "null") as LastOrder | null;
  } catch {
    return null;
  }
}

export function buildWhatsAppUrl(
  phone: string,
  text: StorefrontContent["whatsapp"],
  order: { reference: string; items: CartItem[]; customer: CustomerInfo; area?: string; total: number }
): string {
  const { customer } = order;
  const delivery = customer.method === "delivery";
  const lines = [
    text.order_intro,
    `Order Reference: ${order.reference}`,
    `Customer: ${customer.name}`,
    `Phone: ${customer.phone}`,
    `Order Type: ${delivery ? "Delivery" : "Pickup"}`,
    "Items",
    ...order.items.map((i) => {
      const name = [i.name, i.size && `(${i.size})`, i.spiceLevel, i.variation?.label].filter(Boolean).join(" ");
      const addOns = i.addOns.length ? ` + ${i.addOns.map((a) => a.name).join(", ")}` : "";
      const note = i.instructions ? ` [${i.instructions}]` : "";
      return `• ${name} × ${i.quantity}${addOns}${note}`;
    }),
    delivery && `Delivery Area: ${order.area ?? ""}`,
    delivery && `Address: ${customer.address}`,
    delivery && customer.ghanaPostGps && `GhanaPost GPS: ${customer.ghanaPostGps}`,
    delivery && customer.landmark && `Landmark: ${customer.landmark}`,
    customer.deliveryInstructions && `Special Instruction: ${customer.deliveryInstructions}`,
    `Preferred Time: ${customer.preferredTime}`,
    `Total: ${formatPrice(order.total)}`,
    text.order_outro,
  ];
  return `https://wa.me/${phone}?text=${encodeURIComponent(lines.filter(Boolean).join("\n"))}`;
}
