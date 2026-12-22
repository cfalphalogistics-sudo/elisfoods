"use client";

import Link from "next/link";
import FallbackImage from "@/components/FallbackImage";
import { formatPrice, type Product } from "@/lib/data";
import { useAuth } from "@/contexts/AuthContext";
import { useCart } from "@/contexts/CartContext";
import { useToast } from "@/contexts/ToastContext";

interface ProductCardProps {
  product: Product;
}

export default function ProductCard({ product }: ProductCardProps) {
  const href = `/product?slug=${product.slug}`;
  const { isLoggedIn, isFav, toggleFav } = useAuth();
  const { showToast } = useToast();
  const { addItem } = useCart();

  const isFavourite = isFav(product.id);

  const needsChoices = Boolean(
    product.options?.sizes?.length || product.options?.spiceLevels?.length || product.variations?.length || product.addOns?.length
  );

  const handleQuickAdd = () => {
    addItem({ productId: product.id, name: product.name, image: product.image, price: product.price, quantity: 1, addOns: [], instructions: "" });
    showToast(`${product.name} added to cart`, "success");
  };

  const handleToggleFav = async () => {
    if (!isLoggedIn) {
      showToast("Please sign in to save favourites.", "info");
      return;
    }

    try {
      const active = await toggleFav(product.id);
      showToast(active ? "Added to favourites" : "Removed from favourites", "success");
    } catch {
      showToast("Failed to update favourite", "error");
    }
  };

  const action = "shrink-0 px-4 py-2.5 rounded-xl font-label-bold text-label-bold text-center transition-colors";

  return (
    <article className="group bg-white rounded-2xl overflow-hidden shadow-card flex flex-col h-full relative">
      <Link href={href} className="relative block aspect-square md:aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden="true">
        <FallbackImage
          src={product.image}
          alt=""
          fill
          className="object-cover group-hover:scale-105 transition-transform duration-500"
          sizes="(max-width: 1024px) 50vw, 25vw"
        />
        {!product.available && (
          <span className="absolute inset-0 bg-surface/70 flex items-center justify-center">
            <span className="bg-error text-white px-4 py-2 rounded-full font-label-bold text-label-bold">Sold Out</span>
          </span>
        )}
      </Link>

      {product.badge && (
        <span className="absolute top-2 left-2 md:top-3 md:left-3 px-2.5 py-1 rounded-full font-label-bold text-[11px] leading-4 md:text-label-sm bg-primary text-white pointer-events-none">
          {product.badge}
        </span>
      )}

      <button
        onClick={handleToggleFav}
        aria-pressed={isFavourite}
        aria-label={isFavourite ? `Remove ${product.name} from favourites` : `Add ${product.name} to favourites`}
        className={`absolute top-1.5 right-1.5 md:top-3 md:right-3 w-10 h-10 flex items-center justify-center rounded-full bg-surface/90 shadow-md transition-colors ${
          isFavourite ? "text-primary" : "text-on-surface-variant hover:text-primary"
        }`}
      >
        <span className="material-symbols-outlined text-[20px]" style={{ fontVariationSettings: isFavourite ? "'FILL' 1" : "'FILL' 0" }}>
          favorite
        </span>
      </button>

      <div className="p-3 md:p-5 flex flex-col flex-grow">
        <h3 className="font-heading font-bold text-[15px] leading-5 md:text-[18px] md:leading-6 text-on-surface line-clamp-2 break-words">
          <Link href={href} className="hover:text-primary transition-colors">{product.name}</Link>
        </h3>
        {(product.reviewsCount ?? 0) > 0 && (
          <p className="flex items-center gap-1 mt-1 text-label-sm text-on-surface-variant">
            <span className="material-symbols-outlined text-[16px] text-secondary-container" style={{ fontVariationSettings: "'FILL' 1" }}>star</span>
            <span className="font-label-bold text-on-surface">{product.rating}</span> ({product.reviewsCount})
          </p>
        )}
        {product.description && <p className="hidden md:block text-label-bold !font-normal text-on-surface-variant line-clamp-2 mt-1">{product.description}</p>}

        <div className="mt-auto pt-3 flex flex-col xl:flex-row xl:items-center justify-between gap-2.5">
          <p className="flex flex-wrap items-baseline gap-x-2">
            <span className="text-secondary font-bold text-[16px] md:text-lg whitespace-nowrap">{formatPrice(product.price)}</span>
            {product.comparePrice && product.comparePrice > product.price && (
              <span className="text-on-surface-variant line-through text-[12px] md:text-sm whitespace-nowrap">{formatPrice(product.comparePrice)}</span>
            )}
          </p>
          {needsChoices || !product.available ? (
            <Link href={href} aria-label={`Choose options for ${product.name}`} className={`${action} bg-primary/10 text-primary hover:bg-primary hover:text-white`}>
              {product.available ? "Choose" : "View"}
            </Link>
          ) : (
            <button onClick={handleQuickAdd} aria-label={`Add ${product.name} to cart`} className={`${action} bg-primary text-white hover:bg-primary/90`}>
              Add
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
