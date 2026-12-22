"use client";

import { useState, useEffect, Suspense, useCallback } from "react";
import { useOrders } from "@/contexts/OrderContext";
import { useStorefront } from "@/contexts/StorefrontContext";
import { OrderError } from "@/lib/services/orderService";
import { buildWhatsAppUrl, saveLastOrder } from "@/lib/lastOrder";
import { useSearchParams, useRouter } from "next/navigation";
import { useCart } from "@/contexts/CartContext";
import { useAuth } from "@/contexts/AuthContext";
import { formatPrice, formatTime } from "@/lib/data";
import { fetchDeliveryAreas, fetchStoreSettings } from "@/lib/services/storeService";
import type { UserAddress } from "@/lib/services/authService";
import FallbackImage from "@/components/FallbackImage";
import Link from "next/link";

interface DeliveryArea {
  id: string;
  name: string;
  fee: number;
  minOrder: number;
}

interface StoreSetting {
  phone: string;
  whatsapp: string;
  email: string;
  hours_open: string;
  hours_close: string;
  is_open: boolean;
  payment_methods: string[];
  pickup_location: string;
}

function CheckoutContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const whatsappMode = searchParams.get("whatsapp") === "1";
  const { items, subtotal, addOnsTotal, packagingFee, deliveryFee, discount, total, customer, setCustomer, deliveryArea, setDeliveryArea, isHydrated, quotedTotal, quoteFailed, retryQuote, problems, freeDeliveryGap, appliedCoupon, clearCart } = useCart();
  const { addOrder } = useOrders();
  const { checkout, whatsapp } = useStorefront();
  const { user, addresses, isLoggedIn } = useAuth();

  const [paymentMethod, setPaymentMethod] = useState<string>("hubtel");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);
  const [orderError, setOrderError] = useState<string | null>(null);
  const [deliveryAreas, setDeliveryAreas] = useState<DeliveryArea[]>([]);
  const [storeSettings, setStoreSettings] = useState<StoreSetting | null>(null);
  const [mounted, setMounted] = useState(false);
  const [selectedAddressId, setSelectedAddressId] = useState<number | null>(null);

  useEffect(() => {
    const loadData = async () => {
      const [areasData, settingsData] = await Promise.all([
        fetchDeliveryAreas(),
        fetchStoreSettings(),
      ]);
      setDeliveryAreas(areasData);
      setStoreSettings(settingsData);
    };
    loadData();
  }, []);

  useEffect(() => {
    setMounted(true);
  }, []);

  useEffect(() => {
    if (!storeSettings?.payment_methods?.length) return;
    const methods = storeSettings.payment_methods;
    if (whatsappMode && methods.includes("whatsapp") && paymentMethod !== "whatsapp") {
      setPaymentMethod("whatsapp");
      return;
    }
    if (!methods.includes(paymentMethod)) {
      setPaymentMethod(methods[0]);
    }
  }, [storeSettings, whatsappMode, paymentMethod]);

  const applySavedAddress = useCallback(
    (addr: UserAddress) => {
      setSelectedAddressId(addr.id);
      setCustomer({
        address: addr.address,
        ghanaPostGps: addr.ghana_post_gps || "",
        landmark: addr.landmark || "",
        deliveryInstructions: addr.delivery_instructions || "",
      });
    },
    [setCustomer]
  );

  // Pre-fill user info if logged in
  useEffect(() => {
    if (isLoggedIn && user) {
      setCustomer({
        name: customer.name || user.name || "",
        phone: customer.phone || user.phone || "",
        email: customer.email || user.email || "",
      });

      const defaultAddr = addresses.find((a) => a.is_default) || addresses[0];
      if (defaultAddr && !customer.address) {
        applySavedAddress(defaultAddr);
      }
    }
  }, [isLoggedIn, user, addresses, customer.name, customer.phone, customer.email, customer.address, setCustomer, applySavedAddress]);

  if (!mounted || !isHydrated) {
    return (
      <main className="max-w-[1440px] mx-auto px-container-mobile md:px-10 lg:px-container-desktop py-stack-lg text-center pb-32">
        <h1 className="font-heading text-headline-lg mb-2">Loading checkout...</h1>
      </main>
    );
  }

  const validate = () => {
    const newErrors: Record<string, string> = {};
    if (!customer.name.trim()) newErrors.name = "Required";
    if (!customer.phone.trim()) newErrors.phone = "Required";
    if (customer.method === "delivery" && !customer.address.trim()) newErrors.address = "Required";
    if (customer.method === "delivery" && !deliveryArea) newErrors.area = "Please choose your area";
    if (customer.ghanaPostGps && !/^\w{2}-\d{3}-\d{4}$/i.test(customer.ghanaPostGps.trim())) {
      newErrors.ghanaPostGps = "Format: GT-000-0000";
    }
    setErrors(newErrors);
    return Object.keys(newErrors).length === 0;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || quotedTotal === null || problems.length > 0) return;
    if (!validate()) {
      // The button sits below the form on phones, so take them to what's missing.
      setTimeout(() => document.querySelector("[data-error]")?.scrollIntoView({ block: "center" }));
      return;
    }
    setLoading(true);
    setOrderError(null);

    // Browsers only allow a new tab straight from the tap, so open it now and
    // point it at WhatsApp once the order has a number.
    const tab = paymentMethod === "whatsapp" ? window.open("", "_blank") : null;

    try {
      const order = await addOrder({
        items,
        customer,
        paymentMethod: paymentMethod as "hubtel" | "cash" | "whatsapp",
        deliveryArea: customer.method === "delivery" ? deliveryArea : null,
        couponCode: appliedCoupon,
        expectedTotal: quotedTotal,
      });
      const whatsappUrl =
        paymentMethod === "whatsapp" && storeSettings
          ? buildWhatsAppUrl(storeSettings.whatsapp, whatsapp, {
              reference: order.reference,
              items,
              customer,
              area: deliveryAreas.find((a) => a.id === deliveryArea)?.name,
              total: order.total,
            })
          : null;

      saveLastOrder({
        reference: order.reference,
        total: order.total,
        method: paymentMethod,
        fulfilment: customer.method,
        phone: customer.phone,
        whatsappUrl,
        items: items.map((i) => ({
          name: i.name,
          quantity: i.quantity,
          addOns: i.addOns.map((a) => a.name),
          total: (i.price + i.addOns.reduce((sum, a) => sum + a.price, 0)) * i.quantity,
        })),
      });
      clearCart();
      if (tab && whatsappUrl) {
        tab.location.href = whatsappUrl;
      } else if (whatsappUrl) {
        // The new tab was blocked. The order must still reach WhatsApp, so go there from this one.
        window.location.href = whatsappUrl;
        return;
      }
      router.push("/order-confirmation");
    } catch (error) {
      tab?.close();
      setOrderError(
        error instanceof OrderError
          ? error.message
          : "We couldn't place your order. Please check your connection and try again, or contact us directly."
      );
      retryQuote();
      setLoading(false);
    }
  };

  // Still true while the confirmation page opens after clearCart().
  if (loading && items.length === 0) {
    return <main className="min-h-[50vh] py-stack-lg text-center text-on-surface-variant">Order placed. One moment...</main>;
  }

  if (items.length === 0) {
    return (
      <main className="max-w-[1440px] mx-auto px-container-mobile md:px-10 lg:px-container-desktop py-stack-lg text-center pb-32">
        <h1 className="font-heading text-headline-lg mb-2">{checkout.cart_empty_title}</h1>
        <Link href="/menu" className="text-primary font-label-bold">Browse menu</Link>
      </main>
    );
  }

  return (
    <main className="max-w-[1440px] mx-auto px-container-mobile md:px-10 lg:px-container-desktop py-stack-md pb-32">
      <h1 className="font-heading font-extrabold tracking-tight text-[32px] leading-tight md:text-headline-xl mb-stack-md">{whatsappMode ? "Order on WhatsApp" : "Checkout"}</h1>
      <div className="flex flex-col lg:flex-row gap-gutter items-start">
        <form onSubmit={handleSubmit} className="flex-1 space-y-stack-md w-full">
          <section className="bg-surface rounded-3xl p-6 shadow-card">
            <h2 className="font-heading text-headline-md mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">person</span> Customer Information
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Full Name *</label>
                <input value={customer.name} onChange={(e) => setCustomer({ name: e.target.value })} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="e.g. Ama Serwaa" autoComplete="name" aria-label="Full name" />
                {errors.name && <p data-error role="alert" className="text-error text-label-sm mt-1">{errors.name}</p>}
              </div>
              <div>
                <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Phone Number *</label>
                <input value={customer.phone} onChange={(e) => setCustomer({ phone: e.target.value })} type="tel" autoComplete="tel" aria-label="Phone number" className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="024 987 5848" />
                {errors.phone && <p data-error role="alert" className="text-error text-label-sm mt-1">{errors.phone}</p>}
              </div>
              <div>
                <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Alternative Phone</label>
                <input value={customer.altPhone} onChange={(e) => setCustomer({ altPhone: e.target.value })} type="tel" aria-label="Alternative phone" className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="Optional" />
              </div>
              <div>
                <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Email</label>
                <input type="email" autoComplete="email" aria-label="Email" value={customer.email} onChange={(e) => setCustomer({ email: e.target.value })} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="Optional" />
              </div>
            </div>
          </section>

          <section className="bg-surface rounded-3xl p-6 shadow-card">
            <h2 className="font-heading text-headline-md mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">local_shipping</span> Fulfilment Method
            </h2>
            <div className="flex gap-2 mb-4">
              {(["delivery", "pickup"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCustomer({ method: m })}
                  className={`flex-1 py-3 rounded-xl font-label-bold text-label-bold border capitalize transition-all ${
                    customer.method === m ? "bg-primary text-white border-primary" : "bg-surface-container-low text-on-surface border-outline-variant hover:border-primary"
                  }`}
                >
                  {m}
                </button>
              ))}
            </div>

            {customer.method === "delivery" && (
              <div className="space-y-4">
                {isLoggedIn && addresses.length > 0 && (
                  <div className="p-4 bg-surface-container-low rounded-2xl border border-outline-variant/40">
                    <label className="block text-xs font-bold text-on-surface-variant mb-2 flex items-center gap-1">
                      <span className="material-symbols-outlined text-sm text-primary">bookmark</span>
                      Use Saved Address:
                    </label>
                    <div className="flex flex-wrap gap-2">
                      {addresses.map((addr) => (
                        <button
                          key={addr.id}
                          type="button"
                          onClick={() => applySavedAddress(addr)}
                          className={`px-3 py-1.5 rounded-xl text-xs font-bold border transition-all flex items-center gap-1 ${
                            selectedAddressId === addr.id
                              ? "bg-primary text-white border-primary shadow-sm"
                              : "bg-surface text-on-surface border-outline-variant hover:border-primary"
                          }`}
                        >
                          <span>{addr.label}</span>
                          {addr.is_default && <span className="text-[10px] opacity-80">(Default)</span>}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Delivery Area *</label>
                  <select aria-label="Delivery area" value={deliveryArea} onChange={(e) => setDeliveryArea(e.target.value)} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md">
                    <option value="">Choose your area</option>
                    {deliveryAreas.map((a) => (
                      <option key={a.id} value={a.id}>{a.name} — {formatPrice(a.fee)}</option>
                    ))}
                  </select>
                  {errors.area && <p data-error role="alert" className="text-error text-label-sm mt-1">{errors.area}</p>}
                </div>
                <div>
                  <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Full Address *</label>
                  <textarea value={customer.address} onChange={(e) => setCustomer({ address: e.target.value })} rows={2} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="House number, street, area..." />
                  {errors.address && <p data-error role="alert" className="text-error text-label-sm mt-1">{errors.address}</p>}
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">GhanaPost GPS</label>
                    <input value={customer.ghanaPostGps} onChange={(e) => setCustomer({ ghanaPostGps: e.target.value })} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="GT-000-0000" />
                    {errors.ghanaPostGps && <p data-error role="alert" className="text-error text-label-sm mt-1">{errors.ghanaPostGps}</p>}
                  </div>
                  <div>
                    <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Landmark</label>
                    <input value={customer.landmark} onChange={(e) => setCustomer({ landmark: e.target.value })} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="e.g. Near Shell filling station" />
                  </div>
                </div>
              </div>
            )}
            {customer.method === "pickup" && (
              <div className="p-4 bg-tertiary/10 text-tertiary rounded-2xl">
                <p className="font-label-bold">Pickup Location</p>
                <p className="text-body-md">{storeSettings?.pickup_location ?? "Eli's Food Kitchen, Lashibi, Accra"}</p>
                {storeSettings && <p className="text-label-sm">Opening hours: {formatTime(storeSettings.hours_open)} – {formatTime(storeSettings.hours_close)}</p>}
              </div>
            )}
            <div className="mt-4">
              <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Preferred Time</label>
              <select value={customer.preferredTime} onChange={(e) => setCustomer({ preferredTime: e.target.value })} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md">
                <option>As soon as possible</option>
                <option>Schedule for later</option>
              </select>
            </div>
            <div className="mt-4">
              <label className="block text-label-sm font-label-bold text-on-surface-variant mb-1">Delivery Instructions</label>
              <textarea value={customer.deliveryInstructions} onChange={(e) => setCustomer({ deliveryInstructions: e.target.value })} rows={2} className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="Any instructions for the rider..." />
            </div>
          </section>

          <section className="bg-surface rounded-3xl p-6 shadow-card">
            <h2 className="font-heading text-headline-md mb-4 flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">payments</span> Payment Method
            </h2>
            <div className="space-y-3">
              {(storeSettings?.payment_methods ?? ["hubtel", "cash", "whatsapp"]).map((method) => {
                const label = {
                  hubtel: { title: checkout.payment.hubtel_title, description: checkout.payment.hubtel_text },
                  cash: { title: checkout.payment.cash_title, description: checkout.payment.cash_text },
                  whatsapp: { title: checkout.payment.whatsapp_title, description: checkout.payment.whatsapp_text },
                }[method] ?? { title: method, description: "" };

                return (
                  <label key={method} className={`flex items-start gap-3 p-4 rounded-2xl border cursor-pointer transition-all ${paymentMethod === method ? "border-primary bg-primary/5" : "border-outline-variant"}`}>
                    <input type="radio" name="payment" value={method} checked={paymentMethod === method} onChange={() => setPaymentMethod(method)} className="mt-1" />
                    <div>
                      <p className="font-label-bold text-label-bold">{label.title}</p>
                      <p className="text-on-surface-variant text-body-md">{label.description}</p>
                    </div>
                  </label>
                );
              })}
            </div>
          </section>
        </form>

        <aside className="w-full lg:w-[420px] bg-surface rounded-3xl p-6 shadow-card lg:sticky lg:top-24">
          <h2 className="font-heading text-headline-md mb-4">Order Summary</h2>
          <div className="space-y-4 max-h-[320px] overflow-y-auto hide-scrollbar pr-1">
            {items.map((item) => (
              <div key={item.id} className="flex gap-3">
                <div className="relative w-16 h-16 rounded-xl overflow-hidden shrink-0">
                  <FallbackImage src={item.image} alt={item.name} fill className="object-cover" />
                </div>
                <div className="flex-1 min-w-0">
                  <p className="font-label-bold text-label-bold truncate">{item.name}</p>
                  <p className="text-on-surface-variant text-label-sm">Qty: {item.quantity}</p>
                </div>
                <span className="text-secondary font-label-bold">{formatPrice(item.price * item.quantity)}</span>
              </div>
            ))}
          </div>
          <div className="mt-6 pt-4 border-t border-outline-variant space-y-2 text-body-md">
            <div className="flex justify-between"><span className="text-on-surface-variant">Subtotal</span><span className="font-label-bold">{formatPrice(subtotal)}</span></div>
            {addOnsTotal > 0 && <div className="flex justify-between"><span className="text-on-surface-variant">Add-ons</span><span className="font-label-bold">{formatPrice(addOnsTotal)}</span></div>}
            {packagingFee > 0 && <div className="flex justify-between"><span className="text-on-surface-variant">Packaging</span><span className="font-label-bold">{formatPrice(packagingFee)}</span></div>}
            <div className="flex justify-between">
              <span className="text-on-surface-variant">Delivery {customer.method === "delivery" && deliveryAreas.find((a) => a.id === deliveryArea)?.name}</span>
              <span className="font-label-bold">{customer.method === "pickup" || deliveryFee === 0 ? "Free" : deliveryFee === null ? "Choose your area" : formatPrice(deliveryFee)}</span>
            </div>
            {discount > 0 && <div className="flex justify-between text-tertiary"><span className="font-label-bold">Discount</span><span className="font-label-bold">-{formatPrice(discount)}</span></div>}
          </div>
          <div className="mt-6 pt-4 border-t border-outline-variant flex justify-between items-center">
            <span className="font-heading text-headline-md">Total</span>
            <span className="font-heading text-headline-md text-secondary">{formatPrice(total)}</span>
          </div>
          {freeDeliveryGap > 0 && (
            <p className="mt-4 p-3 rounded-xl bg-tertiary/10 text-tertiary text-label-sm">Add {formatPrice(freeDeliveryGap)} more for free delivery.</p>
          )}
          {[...problems, ...(orderError ? [orderError] : [])].map((message) => (
            <p key={message} role="alert" className="mt-4 p-3 rounded-xl bg-error-container text-on-error-container text-label-sm">{message}</p>
          ))}
          {quoteFailed ? (
            <button type="button" onClick={retryQuote} className="w-full mt-6 py-4 border-2 border-primary text-primary rounded-full font-label-bold text-label-bold">
              Couldn&apos;t check prices. Try again
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={loading || quotedTotal === null || problems.length > 0} className="w-full mt-6 py-4 bg-primary text-white rounded-full font-label-bold text-label-bold shadow-lg hover:bg-primary/90 transition-all disabled:opacity-60">
              {loading ? "Placing your order..." : quotedTotal === null ? "Checking prices..." : paymentMethod === "whatsapp" ? "Send Order to WhatsApp" : paymentMethod === "cash" ? "Confirm Order" : "Place Order and Pay"}
            </button>
          )}
        </aside>
      </div>
    </main>
  );
}

export default function CheckoutPage() {
  return (
    <Suspense fallback={<div className="py-stack-lg text-center text-on-surface-variant">Loading checkout...</div>}>
      <CheckoutContent />
    </Suspense>
  );
}
