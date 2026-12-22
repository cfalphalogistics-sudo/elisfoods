"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCart } from "@/contexts/CartContext";

const links = [
  { href: "/", icon: "home", label: "Home" },
  { href: "/menu", icon: "restaurant_menu", label: "Menu" },
  { href: "/cart", icon: "shopping_cart", label: "Cart" },
  { href: "/track", icon: "location_on", label: "Track" },
  { href: "/account", icon: "person", label: "Account" },
];

export default function MobileNav() {
  // Exported URLs end in a slash (/menu/), the links above don't.
  const pathname = usePathname().replace(/(.)\/$/, "$1");
  const { itemCount } = useCart();

  return (
    <nav aria-label="Main" className="fixed bottom-0 left-0 w-full z-40 flex justify-around items-center px-2 pt-2 pb-[max(0.5rem,env(safe-area-inset-bottom))] md:hidden bg-surface shadow-[0_-4px_20px_rgba(0,0,0,0.05)] rounded-t-xl border-t border-outline-variant/10">
      {links.map((link) => {
        const active = pathname === link.href;
        return (
          <Link
            key={link.label}
            href={link.href}
            aria-current={active ? "page" : undefined}
            className={`flex flex-col items-center justify-center min-w-14 px-3 py-1 rounded-2xl relative ${
              active ? "bg-secondary-container text-on-secondary-container" : "text-on-surface-variant"
            }`}
          >
            <span className="material-symbols-outlined">{link.icon}</span>
            <span className="font-label-sm text-label-sm">{link.label}</span>
            {link.href === "/cart" && itemCount > 0 && (
              <span className="absolute top-0 right-2 bg-primary text-white text-[10px] font-bold min-w-4 h-4 px-1 flex items-center justify-center rounded-full">
                {itemCount}
              </span>
            )}
          </Link>
        );
      })}
    </nav>
  );
}
