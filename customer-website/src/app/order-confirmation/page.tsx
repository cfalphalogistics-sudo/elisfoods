"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { formatPrice } from "@/lib/data";
import { loadLastOrder, type LastOrder } from "@/lib/lastOrder";
import { useStorefront } from "@/contexts/StorefrontContext";

export default function OrderConfirmationPage() {
  const { checkout } = useStorefront();
  // undefined until the browser's storage has been read.
  const [order, setOrder] = useState<LastOrder | null | undefined>(undefined);

  useEffect(() => setOrder(loadLastOrder()), []);

  if (order === undefined) return <main className="min-h-[60vh]" />;

  if (!order) {
    return (
      <main className="max-w-[1440px] mx-auto px-container-mobile md:px-container-desktop py-stack-lg text-center pb-32">
        <h1 className="font-heading text-headline-lg mb-2">No recent order here</h1>
        <p className="text-on-surface-variant mb-6">If you placed one, you can follow it with your order number.</p>
        <Link href="/track" className="px-8 py-4 bg-primary text-white rounded-full font-label-bold text-label-bold inline-block">Track Order</Link>
      </main>
    );
  }

  return (
    <main className="max-w-[1440px] mx-auto px-container-mobile md:px-container-desktop py-stack-lg text-center pb-32">
      <div className="inline-flex items-center justify-center w-20 h-20 bg-tertiary/10 rounded-full mb-6">
        <span className="material-symbols-outlined text-5xl text-tertiary" style={{ fontVariationSettings: "'FILL' 1" }}>check_circle</span>
      </div>
      <h1 className="font-heading font-extrabold tracking-tight text-[32px] leading-tight md:text-headline-xl mb-2">{checkout.confirm_title}</h1>
      <p className="text-on-surface-variant text-body-lg max-w-md mx-auto mb-8">
        {order.whatsappUrl ? checkout.confirm_whatsapp_text : checkout.confirm_text}
      </p>

      {order.whatsappUrl && (
        <a href={order.whatsappUrl} target="_blank" rel="noopener noreferrer" className="mb-8 px-8 py-4 bg-[#25D366] text-white rounded-full font-label-bold text-label-bold shadow-lg inline-flex items-center justify-center gap-2">
          <span className="material-symbols-outlined">chat</span> Open WhatsApp
        </a>
      )}

      <div className="bg-surface rounded-3xl p-6 shadow-card max-w-lg mx-auto text-left mb-8 space-y-6">
        <div className="grid grid-cols-2 gap-y-3 text-body-md">
          <span className="text-on-surface-variant">Order Number</span>
          <span className="font-label-bold text-right">{order.reference}</span>
          <span className="text-on-surface-variant">Total</span>
          <span className="font-label-bold text-right text-secondary">{formatPrice(order.total)}</span>
          <span className="text-on-surface-variant">Payment</span>
          <span className="font-label-bold text-right capitalize">{order.method === "whatsapp" ? "WhatsApp" : order.method}</span>
          <span className="text-on-surface-variant">Method</span>
          <span className="font-label-bold text-right capitalize">{order.fulfilment}</span>
          <span className="text-on-surface-variant">Phone</span>
          <span className="font-label-bold text-right">{order.phone}</span>
        </div>

        <div className="border-t border-outline-variant pt-4">
          <h2 className="font-label-bold text-label-bold uppercase tracking-wider text-on-surface-variant mb-3">Items Ordered</h2>
          <ul className="space-y-3">
            {order.items.map((item, i) => (
              <li key={i} className="flex justify-between items-start gap-4 text-body-md">
                <div>
                  <p className="font-label-bold text-label-bold">{item.name} × {item.quantity}</p>
                  {item.addOns.length > 0 && <p className="text-label-sm text-on-surface-variant">+ {item.addOns.join(", ")}</p>}
                </div>
                <span className="font-label-bold shrink-0">{formatPrice(item.total)}</span>
              </li>
            ))}
          </ul>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row gap-4 justify-center">
        <Link href={`/track?ref=${encodeURIComponent(order.reference)}`} className="px-8 py-4 bg-primary text-white rounded-full font-label-bold text-label-bold shadow-lg hover:bg-primary/90 transition-all inline-flex items-center justify-center gap-2">
          <span className="material-symbols-outlined">location_on</span> Track Order
        </Link>
        <Link href="/menu" className="px-8 py-4 border-2 border-primary text-primary rounded-full font-label-bold text-label-bold hover:bg-primary/5 transition-all inline-flex items-center justify-center gap-2">
          <span className="material-symbols-outlined">shopping_bag</span> Continue Shopping
        </Link>
      </div>

      {checkout.ready_time_text && <p className="text-label-sm text-on-surface-variant mt-8">{checkout.ready_time_text}</p>}
    </main>
  );
}
