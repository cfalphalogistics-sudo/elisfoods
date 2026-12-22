"use client";

import { useEffect, useState } from "react";
import { useStorefront } from "@/contexts/StorefrontContext";
import { fetchDeliveryAreas, sendContactMessage } from "@/lib/services/storeService";
import { formatTime } from "@/lib/data";
import { useStoreSettings } from "@/contexts/StoreSettingsContext";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/components/SocialIcons";

export default function ContactPage() {
  const storeSettings = useStoreSettings();
  const { contact, whatsapp } = useStorefront();
  const [areas, setAreas] = useState<string[]>([]);
  const [status, setStatus] = useState<"idle" | "sending" | "sent" | "error">("idle");

  useEffect(() => {
    fetchDeliveryAreas().then((list) => setAreas(list.map((a) => a.name)));
  }, []);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = new FormData(e.currentTarget);
    setStatus("sending");
    const sent = await sendContactMessage({
      name: String(form.get("name")),
      contact: String(form.get("contact")),
      message: String(form.get("message")),
    });
    setStatus(sent ? "sent" : "error");
  };

  return (
    <main className="max-w-[1440px] mx-auto px-container-mobile md:px-10 lg:px-container-desktop py-stack-md pb-32">
      <h1 className="font-heading text-headline-xl mb-stack-md text-center">{contact.title}</h1>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter mb-stack-lg">
        <a href={`tel:${storeSettings.phone}`} className="bg-surface rounded-3xl p-8 shadow-card flex flex-col items-center text-center hover:shadow-md transition-shadow">
          <span className="material-symbols-outlined text-5xl text-primary mb-4">phone</span>
          <h3 className="font-heading text-headline-md mb-2">{contact.call_title}</h3>
          <p className="text-on-surface-variant text-body-md">{storeSettings.phone}</p>
        </a>
        <a href={`https://wa.me/${storeSettings.whatsapp}?text=${encodeURIComponent(whatsapp.chat_message)}`} target="_blank" rel="noopener noreferrer" className="bg-[#25D366] text-white rounded-3xl p-8 shadow-card flex flex-col items-center text-center hover:shadow-md transition-shadow">
          <span className="material-symbols-outlined text-5xl mb-4">chat</span>
          <h3 className="font-heading text-headline-md mb-2">{contact.whatsapp_title}</h3>
          <p className="text-white/90 text-body-md">{contact.whatsapp_text}</p>
        </a>
      </div>

      {contact.faqs.length > 0 && <section className="bg-surface rounded-3xl p-6 md:p-10 shadow-card mb-stack-lg">
        <h2 className="font-heading text-headline-md mb-6">{contact.faq_title}</h2>
        <div className="space-y-4">
          {contact.faqs.map((faq, idx) => (
            <details key={idx} className="group bg-surface-container-low rounded-2xl p-4 cursor-pointer">
              <summary className="font-label-bold text-label-bold flex items-center justify-between list-none">
                {faq.question}
                <span className="material-symbols-outlined transition-transform group-open:rotate-180">expand_more</span>
              </summary>
              <p className="text-on-surface-variant text-body-md mt-3 whitespace-pre-line">{faq.answer}</p>
            </details>
          ))}
        </div>
      </section>}

      <section className="bg-surface-container-low rounded-3xl p-6 md:p-10 mb-stack-lg">
        <h2 className="font-heading text-headline-md mb-6">{contact.hours_title}</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-gutter text-body-md">
          <div>
            <p className="font-label-bold text-label-bold mb-2 uppercase tracking-wider text-on-surface-variant">Opening Hours</p>
            <p className="mb-1">{contact.days_text}</p>
            <p className="text-on-surface-variant">{formatTime(storeSettings.hoursOpen)} – {formatTime(storeSettings.hoursClose)}</p>
          </div>
          <div>
            <p className="font-label-bold text-label-bold mb-2 uppercase tracking-wider text-on-surface-variant">Delivery Areas</p>
            <p className="text-on-surface-variant">{areas.join(", ")}</p>
          </div>
        </div>
        <div className="mt-8 flex gap-4 justify-center md:justify-start">
          <a href={storeSettings.social.facebook} target="_blank" rel="noopener noreferrer" aria-label="Eli's Food on Facebook" className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center hover:bg-primary/90">
            <FacebookIcon className="w-6 h-6" />
          </a>
          <a href={storeSettings.social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Eli's Food on Instagram" className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center hover:bg-primary/90">
            <InstagramIcon className="w-6 h-6" />
          </a>
          <a href={storeSettings.social.tiktok} target="_blank" rel="noopener noreferrer" aria-label="Eli's Food on TikTok" className="w-12 h-12 rounded-full bg-primary text-white flex items-center justify-center hover:bg-primary/90">
            <TikTokIcon className="w-6 h-6" />
          </a>
        </div>
      </section>

      {contact.form_show && (
        <section className="max-w-2xl mx-auto bg-surface rounded-3xl p-6 md:p-10 shadow-card">
          <h2 className="font-heading text-headline-md mb-6 text-center">{contact.form_title}</h2>
          {status === "sent" ? (
            <p role="status" className="text-center text-tertiary font-label-bold py-6">{contact.form_success}</p>
          ) : (
            <form className="space-y-4" onSubmit={handleSubmit}>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <input name="name" required maxLength={100} autoComplete="name" aria-label="Your name" className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="Your name" type="text" />
                <input name="contact" required maxLength={150} aria-label="Phone or email" className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" placeholder="Phone or email" type="text" />
              </div>
              <textarea name="message" required maxLength={3000} aria-label="How can we help?" className="w-full bg-surface-container-low rounded-xl p-3 border-none focus:ring-2 focus:ring-primary font-body-md" rows={4} placeholder="How can we help?" />
              {status === "error" && (
                <p role="alert" className="text-error text-label-sm">We couldn&apos;t send your message. Please try again, or reach us on WhatsApp.</p>
              )}
              <button type="submit" disabled={status === "sending"} className="w-full py-4 bg-primary text-white rounded-full font-label-bold text-label-bold shadow-lg hover:bg-primary/90 transition-all disabled:opacity-60">
                {status === "sending" ? "Sending..." : "Send Message"}
              </button>
            </form>
          )}
        </section>
      )}
    </main>
  );
}
