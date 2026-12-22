"use client";

import Image from "next/image";
import { useStoreSettings } from "@/contexts/StoreSettingsContext";
import { useStorefront } from "@/contexts/StorefrontContext";
import SiteLink from "@/components/SiteLink";
import { FacebookIcon, InstagramIcon, TikTokIcon } from "@/components/SocialIcons";

export default function Footer() {
  const storeSettings = useStoreSettings();
  const { layout } = useStorefront();

  return (
    <footer className="w-full py-stack-lg px-container-mobile md:px-10 lg:px-container-desktop grid grid-cols-1 md:grid-cols-4 gap-gutter bg-surface-container-highest border-t border-outline-variant mb-20 md:mb-0">
      <div className="space-y-4">
        <Image src={layout.logo} alt="Eli's Food" width={56} height={56} className="h-14 w-14 object-contain" />
        <p className="text-on-surface-variant text-body-md">{layout.footer_text}</p>
        <div className="flex gap-4">
          <a href={storeSettings.social.facebook} target="_blank" rel="noopener noreferrer" aria-label="Eli's Food on Facebook" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center hover:bg-primary hover:text-white transition-colors">
            <FacebookIcon className="w-5 h-5" />
          </a>
          <a href={storeSettings.social.instagram} target="_blank" rel="noopener noreferrer" aria-label="Eli's Food on Instagram" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center hover:bg-primary hover:text-white transition-colors">
            <InstagramIcon className="w-5 h-5" />
          </a>
          <a href={storeSettings.social.tiktok} target="_blank" rel="noopener noreferrer" aria-label="Eli's Food on TikTok" className="w-10 h-10 rounded-full bg-surface-container flex items-center justify-center hover:bg-primary hover:text-white transition-colors">
            <TikTokIcon className="w-5 h-5" />
          </a>
        </div>
      </div>
      {layout.footer_columns.map((column, i) => (
        <div key={i}>
          <h4 className="font-label-bold text-label-bold mb-4 uppercase tracking-wider">{column.title}</h4>
          <ul className="space-y-3">
            {column.links.map((link, j) => (
              <li key={j}>
                <SiteLink href={link.url} className="text-on-surface-variant hover:text-primary transition-all">{link.label}</SiteLink>
              </li>
            ))}
          </ul>
        </div>
      ))}
      <div>
        <h4 className="font-label-bold text-label-bold mb-4 uppercase tracking-wider">Contact</h4>
        <ul className="space-y-3 text-on-surface-variant">
          <li className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">phone</span>
            <a href={`tel:${storeSettings.phone}`} className="hover:text-primary">{storeSettings.phone}</a>
          </li>
          <li className="flex items-center gap-2">
            <span className="material-symbols-outlined text-primary">mail</span>
            <a href={`mailto:${storeSettings.email}`} className="hover:text-primary break-all">{storeSettings.email}</a>
          </li>
          {layout.footer_location && (
            <li className="flex items-center gap-2">
              <span className="material-symbols-outlined text-primary">location_on</span>
              {layout.footer_location}
            </li>
          )}
        </ul>
      </div>
      <div className="col-span-1 md:col-span-4 pt-stack-md border-t border-outline-variant flex flex-col md:flex-row justify-between items-center gap-4">
        {/* The page may have been built last year. */}
        <p suppressHydrationWarning className="text-on-surface-variant text-label-sm">© {new Date().getFullYear()} {layout.copyright}</p>
        <div className="flex gap-4 text-on-surface-variant">
          <span className="material-symbols-outlined">payments</span>
          <span className="material-symbols-outlined">account_balance_wallet</span>
        </div>
      </div>
    </footer>
  );
}
