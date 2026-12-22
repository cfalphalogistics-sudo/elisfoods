"use client";

import { Suspense } from "react";
import Link from "next/link";
import Image from "next/image";
import { usePathname, useSearchParams } from "next/navigation";
import { useCart } from "@/contexts/CartContext";
import { useStorefront } from "@/contexts/StorefrontContext";
import SiteLink from "@/components/SiteLink";

function DesktopLinks({ current }: { current?: string }) {
  const { nav_links } = useStorefront().layout;
  return (
    <nav className="hidden md:flex items-center gap-5 lg:gap-8">
      {nav_links.map((link, i) => {
        const active = current === link.url;
        return (
          <SiteLink
            key={i}
            href={link.url}
            aria-current={active ? "page" : undefined}
            className={`font-label-bold text-label-bold transition-colors border-b-2 py-1 ${
              active ? "text-primary border-primary" : "text-on-surface-variant border-transparent hover:text-primary"
            }`}
          >
            {link.label}
          </SiteLink>
        );
      })}
    </nav>
  );
}

function ActiveDesktopLinks() {
  // Exported URLs end in a slash; the owner's links don't.
  const path = usePathname().replace(/(.)\/$/, "$1");
  const params = useSearchParams();
  const category = path === "/menu" ? params.get("category") : null;
  const page = path === "/info" ? params.get("page") : null;
  const query = category ? `?category=${category}` : page ? `?page=${page}` : "";
  return <DesktopLinks current={path + query} />;
}

export default function Header() {
  const { itemCount } = useCart();
  const { logo, phone_links } = useStorefront().layout;
  const badge = itemCount > 0 && (
    <span className="absolute -top-0.5 -right-0.5 bg-primary text-white font-body text-[10px] font-bold min-w-5 h-5 px-1 flex items-center justify-center rounded-full ring-2 ring-surface">
      {itemCount}
    </span>
  );
  const iconLink = "relative w-11 h-11 flex items-center justify-center rounded-full text-on-surface-variant hover:text-primary hover:bg-surface-container-low transition-colors";

  return (
    <header className="sticky top-0 z-40 w-full bg-surface/90 backdrop-blur-md shadow-sm">
      <div className="max-w-[1440px] mx-auto flex items-center justify-between px-container-mobile md:px-10 lg:px-container-desktop py-2 md:py-4">
        <Link href="/" className="flex items-center shrink-0" aria-label="Eli's Food home">
          <Image src={logo} alt="Eli's Food" width={44} height={44} priority className="h-11 w-11 object-contain" />
        </Link>

        <Suspense fallback={<DesktopLinks />}>
          <ActiveDesktopLinks />
        </Suspense>

        <div className="flex items-center gap-1">
          <Link href="/menu?focus=search" aria-label="Search the menu" className={iconLink}>
            <span className="material-symbols-outlined">search</span>
          </Link>
          <Link href="/cart" aria-label={`Cart, ${itemCount} item${itemCount === 1 ? "" : "s"}`} className={iconLink}>
            <span className="material-symbols-outlined">shopping_cart</span>
            {badge}
          </Link>
          <Link href="/account" aria-label="Your account" className={`${iconLink} !hidden md:!flex`}>
            <span className="material-symbols-outlined">account_circle</span>
          </Link>
        </div>
      </div>

      {phone_links.length > 0 && (
        <nav aria-label="Shortcuts" className="flex md:hidden items-center gap-2 overflow-x-auto hide-scrollbar px-container-mobile pb-2">
          {phone_links.map((link, i) => (
            <SiteLink
              key={i}
              href={link.url}
              className="shrink-0 px-4 py-2 rounded-full bg-surface-container-high text-on-surface-variant font-label-bold text-label-sm whitespace-nowrap hover:bg-surface-container-highest transition-colors"
            >
              {link.label}
            </SiteLink>
          ))}
        </nav>
      )}
    </header>
  );
}
