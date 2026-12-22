"use client";

import { useState, useEffect, useMemo, useRef, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { fetchProducts, fetchCategories } from "@/lib/services/productService";
import SiteLink from "@/components/SiteLink";
import { useStorefront } from "@/contexts/StorefrontContext";
import ProductCard from "@/components/ProductCard";
import ProductCardSkeleton from "@/components/ProductCardSkeleton";
import type { Product } from "@/lib/data";

interface Category {
  id: string | number;
  name: string;
  slug: string;
  icon: string;
}

function MenuContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get("category") || "all";
  const [activeCategory, setActiveCategory] = useState(initialCategory);
  const [search, setSearch] = useState("");
  // null = no price limit. A fixed default would hide anything priced above it.
  const [priceRange, setPriceRange] = useState<number | null>(null);
  const [inStockOnly, setInStockOnly] = useState(true);
  const [productType, setProductType] = useState<string>("all");
  const [sort, setSort] = useState<"popular" | "price-asc" | "price-desc" | "newest">("popular");
  const [visibleCount, setVisibleCount] = useState(12);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const searchRef = useRef<HTMLInputElement>(null);
  const { menu } = useStorefront();
  const [products, setProducts] = useState<Product[] | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);

  useEffect(() => {
    fetchProducts().then(setProducts);
    fetchCategories().then(setCategories);
  }, []);

  // Follow the address (menu links, back button) without undoing the
  // customer's choice whenever another filter changes.
  useEffect(() => setActiveCategory(initialCategory), [initialCategory]);
  useEffect(() => setVisibleCount(12), [activeCategory, search, priceRange, inStockOnly, productType, sort]);

  const focusSearch = searchParams.get("focus") === "search";
  useEffect(() => {
    if (focusSearch) searchRef.current?.focus();
  }, [focusSearch]);

  const filtered = useMemo(() => {
    const result = (products ?? []).filter((p) => {
      const categoryObj = typeof p.category === "string" ? null : (p.category as { slug: string } | undefined);
      const categorySlug = typeof p.category === "string" ? p.category : categoryObj?.slug;
      if (activeCategory !== "all" && categorySlug !== activeCategory) return false;
      if (search && !`${p.name} ${p.description ?? ""}`.toLowerCase().includes(search.trim().toLowerCase())) return false;
      if (priceRange !== null && p.price > priceRange) return false;
      if (inStockOnly && !p.available) return false;
      if (productType !== "all") {
        if (productType === "ready" && (p.type === "marinated" || p.type === "frozen")) return false;
        if (productType === "raw" && p.type !== "frozen" && p.type !== "marinated") return false;
        if (productType === "marinated" && p.type !== "marinated") return false;
      }
      return true;
    });

    if (sort === "price-asc") result.sort((a, b) => a.price - b.price);
    if (sort === "price-desc") result.sort((a, b) => b.price - a.price);
    if (sort === "newest") result.sort((a, b) => Number(b.id) - Number(a.id));

    return result;
  }, [activeCategory, search, priceRange, inStockOnly, productType, sort, products]);

  const highestPrice = Math.ceil(Math.max(500, ...(products ?? []).map((p) => p.price)));
  const activeFilters = [priceRange !== null, !inStockOnly, productType !== "all"].filter(Boolean).length;
  // "All" always works, even if its category row is renamed or removed in the admin.
  const chips = [
    { id: "all", slug: "all", name: categories.find((c) => c.slug === "all")?.name ?? "All Dishes" },
    ...categories.filter((c) => c.slug !== "all"),
  ];
  const paginated = filtered.slice(0, visibleCount);
  const hasMore = filtered.length > visibleCount;

  return (
    <main className="max-w-[1440px] mx-auto px-container-mobile md:px-10 lg:px-container-desktop py-stack-md pb-32">
      <section className="mb-2 md:mb-stack-md">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 mb-5 md:mb-8">
          <h1 className="font-heading font-extrabold tracking-tight text-[32px] leading-tight md:text-headline-xl text-on-surface tracking-tight">
            {menu.title_start} <span className="text-primary">{menu.title_highlight}</span>
          </h1>
          <div className="relative w-full md:w-96">
            <input
              ref={searchRef}
              aria-label="Search the menu"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full h-14 bg-surface-variant/50 border-none rounded-2xl pl-14 pr-6 focus:ring-2 focus:ring-primary focus:bg-surface transition-all placeholder:text-on-surface-variant/60 font-body text-body-md"
              placeholder={menu.search_placeholder}
              type="search"
            />
            <span className="material-symbols-outlined absolute left-5 top-1/2 -translate-y-1/2 text-on-surface-variant">search</span>
          </div>
        </div>

        <div className="flex items-center gap-2 md:gap-3 overflow-x-auto hide-scrollbar pb-2 -mx-container-mobile px-container-mobile md:mx-0 md:px-0">
          {chips.map((cat) => (
            <button
              key={cat.id}
              onClick={() => setActiveCategory(cat.slug)}
              aria-pressed={activeCategory === cat.slug}
              className={`px-4 md:px-6 py-2.5 md:py-3 rounded-full font-label-bold text-label-bold whitespace-nowrap transition-all ${
                activeCategory === cat.slug
                  ? "bg-primary text-white shadow-md shadow-primary/20"
                  : "bg-surface-container-high text-on-surface-variant hover:bg-surface-container-highest"
              }`}
            >
              {cat.name}
            </button>
          ))}
        </div>

        <div className="flex items-center justify-between mt-4 mb-4">
          <p className="text-on-surface-variant text-body-md">{products ? `${filtered.length} ${filtered.length === 1 ? "item" : "items"}` : "Loading..."}</p>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              aria-controls="menu-filters"
              className="md:hidden flex items-center gap-1.5 bg-surface-container-high rounded-xl px-4 h-10 font-label-bold text-label-sm"
            >
              <span className="material-symbols-outlined text-[18px]">tune</span>
              Filters{activeFilters > 0 && ` (${activeFilters})`}
            </button>
            <select
              aria-label="Sort by"
              value={sort}
              onChange={(e) => setSort(e.target.value as typeof sort)}
              className="bg-surface-container-low text-on-surface rounded-xl pl-4 pr-2 h-10 font-label-bold text-label-sm border-none focus:ring-2 focus:ring-primary cursor-pointer"
            >
              <option value="popular">Popular</option>
              <option value="price-asc">Price: Low to High</option>
              <option value="price-desc">Price: High to Low</option>
              <option value="newest">Newest</option>
            </select>
          </div>
        </div>
      </section>

      <div className="flex flex-col md:flex-row gap-gutter">
        <aside className="contents md:block w-full md:w-60 lg:w-72 md:space-y-8 flex-shrink-0">
          <div id="menu-filters" className={`${filtersOpen ? "" : "hidden"} md:block bg-surface-container-low p-6 rounded-3xl`}>
            <div className="flex items-center justify-between mb-6">
              <h2 className="font-heading text-headline-md">Filters</h2>
              <button
                onClick={() => {
                  setPriceRange(null);
                  setInStockOnly(true);
                  setProductType("all");
                }}
                className="text-primary font-label-bold text-label-sm hover:underline"
              >
                Clear all
              </button>
            </div>

            <div className="mb-8">
              <p className="font-label-bold text-label-bold mb-4 uppercase tracking-widest text-on-surface-variant">Price Range</p>
              <input
                type="range"
                aria-label="Highest price"
                min={10}
                max={highestPrice}
                value={priceRange ?? highestPrice}
                onChange={(e) => {
                  const value = Number(e.target.value);
                  setPriceRange(value >= highestPrice ? null : value);
                }}
                className="w-full accent-primary h-2 bg-outline-variant rounded-lg appearance-none cursor-pointer"
              />
              <div className="flex justify-between text-on-surface-variant font-label-sm text-label-sm mt-2">
                <span>GH₵ 10</span>
                <span>{priceRange === null ? "Any price" : `Up to GH₵ ${priceRange}`}</span>
              </div>
            </div>

            <div className="mb-8">
              <p className="font-label-bold text-label-bold mb-4 uppercase tracking-widest text-on-surface-variant">Availability</p>
              <div className="space-y-3">
                <label className="flex items-center gap-3 cursor-pointer group">
                  <input
                    type="checkbox"
                    checked={inStockOnly}
                    onChange={(e) => setInStockOnly(e.target.checked)}
                    className="w-5 h-5 rounded border-outline-variant text-primary focus:ring-primary"
                  />
                  <span className="text-on-surface group-hover:text-primary transition-colors">In Stock</span>
                </label>
              </div>
            </div>

            <div>
              <p className="font-label-bold text-label-bold mb-4 uppercase tracking-widest text-on-surface-variant">Type</p>
              <div className="space-y-3">
                {[
                  { id: "all", label: "All" },
                  { id: "ready", label: "Ready to Eat" },
                  { id: "raw", label: "Raw / Frozen" },
                  { id: "marinated", label: "Spiced / Marinated" },
                ].map((t) => (
                  <label key={t.id} className="flex items-center gap-3 cursor-pointer group">
                    <input
                      type="radio"
                      name="type"
                      value={t.id}
                      checked={productType === t.id}
                      onChange={() => setProductType(t.id)}
                      className="w-5 h-5 border-outline-variant text-primary focus:ring-primary"
                    />
                    <span className="text-on-surface group-hover:text-primary transition-colors">{t.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </div>

          {menu.promo.show && (
            <div className="order-last md:order-none relative overflow-hidden rounded-3xl bg-secondary p-6 md:p-8 text-white">
              <div className="relative z-10">
                {menu.promo.eyebrow && <p className="font-label-bold text-label-bold mb-2">{menu.promo.eyebrow}</p>}
                <h2 className="font-heading text-headline-md mb-4 leading-tight">{menu.promo.headline}</h2>
                {menu.promo.button_label && (
                  <SiteLink href={menu.promo.button_url || "/menu"} className="inline-block bg-white text-secondary px-6 py-2.5 rounded-full font-label-bold text-label-bold">
                    {menu.promo.button_label}
                  </SiteLink>
                )}
              </div>
              <span className="material-symbols-outlined absolute -bottom-6 -right-6 text-9xl opacity-10 rotate-12">local_shipping</span>
            </div>
          )}
        </aside>

        <div className="flex-grow min-w-0">
          {!products ? (
            <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 md:gap-gutter">
              {Array.from({ length: 6 }, (_, i) => <ProductCardSkeleton key={i} />)}
            </div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-stack-lg">
              <span className="material-symbols-outlined text-6xl text-outline mb-4">search_off</span>
              <h3 className="font-heading text-headline-md mb-2">{menu.empty_title}</h3>
              <p className="text-on-surface-variant">{menu.empty_text}</p>
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 md:gap-gutter">
                {paginated.map((product) => (
                  <ProductCard key={product.id} product={product} />
                ))}
              </div>
              {hasMore && (
                <div className="mt-8 text-center">
                  <button
                    onClick={() => setVisibleCount((c) => c + 12)}
                    className="px-8 py-3 bg-surface-container-high text-on-surface rounded-full font-label-bold text-label-bold hover:bg-surface-container transition-colors"
                  >
                    Load More
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </main>
  );
}

function MenuSkeleton() {
  return (
    <main className="max-w-[1440px] mx-auto px-container-mobile md:px-10 lg:px-container-desktop py-stack-md pb-32">
      <div className="h-10 bg-surface-container-high rounded-xl w-1/3 mb-8 animate-pulse" />
      <div className="h-14 bg-surface-container-high rounded-2xl w-full md:w-96 mb-8 animate-pulse" />
      <div className="flex gap-3 overflow-hidden mb-8">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-12 w-32 bg-surface-container-high rounded-full shrink-0 animate-pulse" />
        ))}
      </div>
      <div className="grid grid-cols-2 xl:grid-cols-3 gap-3 md:gap-gutter">
        {Array.from({ length: 9 }).map((_, i) => (
          <ProductCardSkeleton key={i} />
        ))}
      </div>
    </main>
  );
}

export default function MenuClient() {
  return (
    <Suspense fallback={<MenuSkeleton />}>
      <MenuContent />
    </Suspense>
  );
}
