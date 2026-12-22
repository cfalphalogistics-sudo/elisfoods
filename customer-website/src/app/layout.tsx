import type { Metadata, Viewport } from "next";
import "./globals.css";
import { AuthProvider } from "@/contexts/AuthContext";
import { CartProvider } from "@/contexts/CartContext";
import { OrderProvider } from "@/contexts/OrderContext";
import { ToastProvider } from "@/contexts/ToastContext";
import { StoreSettingsProvider } from "@/contexts/StoreSettingsContext";
import { StorefrontProvider } from "@/contexts/StorefrontContext";
import { fetchStorefront, storefrontDefaults } from "@/lib/storefront";
import Header from "@/components/Header";
import MobileNav from "@/components/MobileNav";
import Footer from "@/components/Footer";
import WhatsAppButton from "@/components/WhatsAppButton";

// Bake the owner's current content into the exported HTML. The key changes
// every build so Next's on-disk fetch cache can't serve an older copy.
const buildContent = fetchStorefront(Date.now().toString()).then((content) => content ?? storefrontDefaults);

export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await buildContent;
  const images = seo.image ? [seo.image] : ["/logo.png"];
  return {
    metadataBase: new URL("https://elisfoodsgh.com"),
    title: seo.title,
    description: seo.description,
    keywords: seo.keywords,
    openGraph: { title: seo.title, description: seo.description, images, type: "website", siteName: "Eli's Food" },
  };
}

export const viewport: Viewport = {
  themeColor: "#b90027",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const content = await buildContent;
  return (
    <html lang="en">
      <body className="antialiased bg-background text-foreground font-body min-h-screen flex flex-col">
        <StorefrontProvider initial={content}>
          <StoreSettingsProvider>
            <ToastProvider>
              <AuthProvider>
                <OrderProvider>
                  <CartProvider>
                    <Header />
                    <div className="flex-1">{children}</div>
                    <Footer />
                    <MobileNav />
                    <WhatsAppButton />
                  </CartProvider>
                </OrderProvider>
              </AuthProvider>
            </ToastProvider>
          </StoreSettingsProvider>
        </StorefrontProvider>
      </body>
    </html>
  );
}
