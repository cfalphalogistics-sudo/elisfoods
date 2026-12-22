"use client";

import { useState, useEffect } from "react";
import Link from "next/link";
import Image from "next/image";
import { fetchProducts, fetchCategories } from "@/lib/services/productService";
import ProductCard from "@/components/ProductCard";
import ProductCardSkeleton from "@/components/ProductCardSkeleton";
import FallbackImage from "@/components/FallbackImage";
import SiteLink from "@/components/SiteLink";
import type { Product } from "@/lib/data";
import { storefrontDefaults } from "@/lib/storefront";
import { useStoreSettings } from "@/contexts/StoreSettingsContext";
import { useStorefront } from "@/contexts/StorefrontContext";

const SECTION = "max-w-[1440px] mx-auto py-8 md:py-stack-lg px-container-mobile md:px-10 lg:px-container-desktop";

function StoreBanner() {
  // isOpen is the admin's manual switch in Store Settings, not a clock check,
  // so a holiday closure or early close shows here.
  const { isOpen, whatsapp: phone } = useStoreSettings();
  const { home, whatsapp } = useStorefront();
  const text = isOpen ? home.open_text : home.closed_text;
  if (!text) return null;

  return (
    <div className={`${isOpen ? "bg-tertiary" : "bg-error"} text-white py-2 md:py-3 px-container-mobile`}>
      <div className="flex flex-col md:flex-row items-center justify-center gap-x-3 gap-y-1 text-center">
        <p className="font-label-bold text-label-bold flex items-center justify-center gap-2">
          <span className="material-symbols-outlined text-[18px]">{isOpen ? "verified" : "schedule"}</span>
          {text}
        </p>
        {!isOpen && (
          <a
            href={`https://wa.me/${phone}?text=${encodeURIComponent(whatsapp.preorder_message)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 underline underline-offset-2 font-label-bold text-label-sm hover:text-white/80"
          >
            Order on WhatsApp <span className="material-symbols-outlined text-[16px]">open_in_new</span>
          </a>
        )}
      </div>
    </div>
  );
}

function Hero() {
  const { hero } = useStorefront().home;
  // A photo that won't load falls back to the standard one.
  const [failedImage, setFailedImage] = useState<string | null>(null);
  const image = failedImage === hero.image ? storefrontDefaults.home.hero.image : hero.image;
  const photo = (
    <Image
      src={image}
      alt=""
      fill
      priority
      sizes="100vw"
      className="object-cover saturate-[1.15]"
      onError={() => setFailedImage(hero.image)}
    />
  );

  return (
    <section className="relative overflow-hidden">
      {/* Computers: the photo fills the section and fades out behind the words. */}
      <div className="absolute inset-0 hidden md:block">
        {photo}
        <div className="absolute inset-0 bg-[linear-gradient(to_right,#fcf9f8_0%,rgba(252,249,248,0.96)_44%,rgba(252,249,248,0.7)_56%,rgba(252,249,248,0)_78%)]" />
      </div>
      <div className="relative max-w-[1440px] mx-auto md:min-h-[600px] flex items-center px-container-mobile md:px-10 lg:px-container-desktop pt-4 pb-6 md:py-stack-lg">
        <div className="w-full md:w-[56%] space-y-4 md:space-y-stack-md">
          {/* Phones: the photo gets its own card, short enough to keep the button on screen. */}
          <div className="md:hidden relative h-40 rounded-3xl overflow-hidden shadow-card">{photo}</div>
          {hero.eyebrow && (
            <span className="inline-block px-4 py-1 bg-primary text-on-primary rounded-full font-label-bold text-label-sm md:text-label-bold">
              {hero.eyebrow}
            </span>
          )}
          <h1 className="font-heading font-extrabold tracking-tight text-[34px] leading-[1.12] md:text-[40px] lg:text-headline-xl text-on-background">
            {hero.headline_start}
            {hero.headline_highlight && <span className="block text-primary">{hero.headline_highlight}</span>}
            {hero.headline_end && <span className="block">{hero.headline_end}</span>}
          </h1>
          {hero.body && <p className="text-body-md md:text-body-lg text-on-surface-variant max-w-lg">{hero.body}</p>}
          <div className="flex gap-3 md:gap-4 md:pt-2">
            {hero.primary_label && hero.primary_url && (
              <SiteLink href={hero.primary_url} className="flex-1 md:flex-none px-6 md:px-8 py-3.5 md:py-4 bg-primary text-on-primary rounded-full font-label-bold text-label-bold shadow-lg hover:bg-primary/90 transition-all flex items-center justify-center gap-2">
                {hero.primary_label} <span className="material-symbols-outlined">arrow_forward</span>
              </SiteLink>
            )}
            {hero.secondary_label && hero.secondary_url && (
              <SiteLink href={hero.secondary_url} className="flex-1 md:flex-none px-6 md:px-8 py-3.5 md:py-4 bg-surface border-2 border-primary text-primary rounded-full font-label-bold text-label-bold hover:bg-primary-fixed transition-all flex items-center justify-center">
                {hero.secondary_label}
              </SiteLink>
            )}
          </div>
          {hero.links.length > 0 && (
            <div className="flex md:flex-wrap gap-2 md:gap-3 overflow-x-auto hide-scrollbar -mx-container-mobile px-container-mobile md:mx-0 md:px-0">
              {hero.links.map((link, i) => (
                <SiteLink
                  key={i}
                  href={link.url}
                  className="shrink-0 px-4 py-2.5 bg-white border border-outline-variant rounded-full text-label-bold font-label-bold text-on-surface hover:border-primary transition-all"
                >
                  {link.label}
                </SiteLink>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}

interface Category {
  id: string | number;
  name: string;
  slug: string;
  icon: string;
  image?: string | null;
}

export default function HomePage() {
  const { home } = useStorefront();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [failedPromoImage, setFailedPromoImage] = useState<string | null>(null);

  useEffect(() => {
    fetchProducts().then(setProducts);
    fetchCategories().then(setCategories);
  }, []);

  // The API returns products marked "Featured" in the admin first, then by rating.
  const popular = products?.slice(0, 8);
  const combos = products?.filter((p) => p.type === "combo") ?? [];
  // Empty categories lead nowhere, so leave them out once products have loaded.
  const shownCategories = categories.filter(
    (cat) => cat.slug !== "all" && (!products || products.some((p) => p.category === cat.slug))
  );
  const { freezer } = home;

  return (
    <main>
      <StoreBanner />
      <Hero />

      {home.categories.show && (
        <section className={SECTION}>
          <div className="flex items-center justify-between mb-4 md:mb-stack-md">
            <h2 className="font-heading text-headline-md md:text-headline-lg">{home.categories.title}</h2>
            <Link href="/menu" className="text-primary font-label-bold text-label-bold flex items-center gap-1 py-2">View All <span className="material-symbols-outlined">chevron_right</span></Link>
          </div>
          <div className="flex gap-4 md:gap-gutter overflow-x-auto hide-scrollbar -mx-container-mobile px-container-mobile scroll-px-5 md:mx-0 md:px-0 md:scroll-px-0 py-1 snap-x">
            {shownCategories.map((cat) => {
              const photo = cat.image || products?.find((p) => p.category === cat.slug && p.image)?.image;
              return (
                <Link key={cat.id} href={`/menu?category=${cat.slug}`} className="snap-start shrink-0 w-20 md:w-28 flex flex-col items-center gap-2 group">
                  <span className="relative w-20 h-20 md:w-28 md:h-28 rounded-full overflow-hidden bg-surface-container-high flex items-center justify-center shadow-sm ring-2 ring-transparent group-hover:ring-primary transition-all">
                    {photo ? (
                      <FallbackImage src={photo} alt="" fill sizes="112px" className="object-cover group-hover:scale-105 transition-transform duration-300" />
                    ) : (
                      <span className="material-symbols-outlined text-[32px] text-primary">{cat.icon}</span>
                    )}
                  </span>
                  <span className="font-label-bold text-label-sm md:text-label-bold text-center">{cat.name}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {home.popular.show && (
        <div className="bg-surface-container-low">
          <section className={SECTION}>
            <div className="mb-4 md:mb-stack-md">
              <h2 className="font-heading text-headline-md md:text-headline-lg">{home.popular.title}</h2>
              {home.popular.subtitle && <p className="text-on-surface-variant text-body-md">{home.popular.subtitle}</p>}
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-gutter">
              {popular
                ? popular.map((product) => <ProductCard key={product.id} product={product} />)
                : Array.from({ length: 4 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          </section>
        </div>
      )}

      {freezer.show && (
        <section className={SECTION}>
          <div className="bg-secondary-container rounded-3xl md:rounded-4xl overflow-hidden flex flex-col-reverse lg:flex-row items-stretch">
            <div className="flex-1 p-6 md:p-stack-lg space-y-4 md:space-y-stack-md flex flex-col justify-center">
              {freezer.eyebrow && (
                <span className="font-label-bold text-label-sm md:text-label-bold text-on-secondary-container uppercase tracking-widest">{freezer.eyebrow}</span>
              )}
              <h2 className="font-heading font-extrabold text-[30px] leading-tight md:text-headline-xl text-on-secondary-container">{freezer.headline}</h2>
              {freezer.body && <p className="text-body-md md:text-body-lg text-on-secondary-container">{freezer.body}</p>}
              <div className="flex gap-3 md:gap-4 pt-2 flex-wrap">
                {freezer.primary_label && freezer.primary_url && (
                  <SiteLink href={freezer.primary_url} className="px-6 md:px-8 py-3.5 md:py-4 bg-primary text-on-primary rounded-full font-label-bold text-label-bold shadow-lg hover:bg-primary/90 transition-colors">
                    {freezer.primary_label}
                  </SiteLink>
                )}
                {freezer.secondary_label && freezer.secondary_url && (
                  <SiteLink href={freezer.secondary_url} className="px-6 md:px-8 py-3.5 md:py-4 bg-on-secondary-container text-on-secondary rounded-full font-label-bold text-label-bold hover:bg-on-secondary-container/90 transition-colors">
                    {freezer.secondary_label}
                  </SiteLink>
                )}
              </div>
            </div>
            {freezer.image && failedPromoImage !== freezer.image && (
              <div className="flex-1 min-h-48 md:min-h-[400px] relative">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={freezer.image}
                  alt=""
                  loading="lazy"
                  // A dead photo hides the panel so the text card fills the row.
                  onError={() => setFailedPromoImage(freezer.image)}
                  ref={(img) => {
                    // Static export: the photo may fail before hydration, so onError never fires.
                    if (img && img.complete && img.naturalWidth === 0 && img.currentSrc) setFailedPromoImage(freezer.image);
                  }}
                  className="absolute inset-0 w-full h-full object-cover"
                />
              </div>
            )}
          </div>
        </section>
      )}

      {home.combos.show && combos.length > 0 && (
        <section className={SECTION}>
          <div className="flex items-center justify-between mb-4 md:mb-stack-md">
            <h2 className="font-heading text-headline-md md:text-headline-lg">{home.combos.title}</h2>
            <Link href="/menu?category=combos" className="text-primary font-label-bold text-label-bold flex items-center gap-1 py-2">View All <span className="material-symbols-outlined">chevron_right</span></Link>
          </div>
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 md:gap-gutter">
            {combos.slice(0, 8).map((product) => <ProductCard key={product.id} product={product} />)}
          </div>
        </section>
      )}

      {home.steps.show && home.steps.items.length > 0 && (
        <div className="bg-surface-container-low">
          <section className={SECTION}>
            <h2 className="font-heading text-headline-md md:text-headline-lg mb-6 md:mb-stack-lg md:text-center">{home.steps.title}</h2>
            <ol className="grid grid-cols-1 md:grid-cols-[repeat(auto-fit,minmax(180px,1fr))] gap-5 md:gap-gutter">
              {home.steps.items.map((step, i) => (
                <li key={i} className="flex md:flex-col items-start md:items-center gap-4 md:text-center">
                  <span className="w-12 h-12 md:w-16 md:h-16 shrink-0 bg-primary/10 text-primary rounded-2xl flex items-center justify-center">
                    <span className="material-symbols-outlined text-[26px] md:text-[32px]">{step.icon}</span>
                  </span>
                  <div>
                    <h3 className="font-heading font-bold text-[18px] leading-6 mb-1">{step.title}</h3>
                    <p className="text-on-surface-variant text-body-md">{step.text}</p>
                  </div>
                </li>
              ))}
            </ol>
          </section>
        </div>
      )}
    </main>
  );
}
