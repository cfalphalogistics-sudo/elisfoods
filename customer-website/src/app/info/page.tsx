"use client";

import { Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useStorefront } from "@/contexts/StorefrontContext";

function InfoContent() {
  const slug = useSearchParams().get("page");
  const page = useStorefront().pages.items.find((p) => p.slug === slug);

  if (!page) {
    return (
      <div className="text-center">
        <h1 className="font-heading text-headline-lg mb-4">Page not found</h1>
        <Link href="/" className="text-primary font-label-bold">Back to home</Link>
      </div>
    );
  }

  return (
    <article>
      <h1 className="font-heading font-extrabold tracking-tight text-[32px] leading-tight md:text-headline-xl mb-stack-md">{page.title}</h1>
      {/* Written in the admin and cleaned by the API before it gets here. */}
      <div className="rich-text text-body-md md:text-body-lg text-on-surface-variant" dangerouslySetInnerHTML={{ __html: page.body }} />
    </article>
  );
}

export default function InfoPage() {
  return (
    <main className="max-w-3xl mx-auto px-container-mobile py-stack-md md:py-stack-lg pb-32 min-h-[50vh]">
      <Suspense fallback={null}>
        <InfoContent />
      </Suspense>
    </main>
  );
}
