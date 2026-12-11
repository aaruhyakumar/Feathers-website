"use client";

import React, { Suspense } from "react";
import { usePathname } from "next/navigation";
import { TransitionLink } from "@/components/TransitionLink";

function FooterInner() {
  const pathname = usePathname();
  if (pathname?.startsWith("/admin")) {
    return null;
  }

  return (
    <footer
      data-theme="dark"
      className="bg-black text-white border-t border-white/20 py-16"
    >
      <div className="site-container grid grid-cols-1 md:grid-cols-12 gap-10">
        <div className="md:col-span-5 space-y-3">
          <span className="type-label block text-white/60">
            FEATHERS BADMINTON
          </span>
          <p className="type-heading text-[28px]">
            Tournament-spec racquets, footwear &amp; court essentials.
          </p>
          <p className="text-xs font-mono text-white/55">
            GSTIN 29AAACF1234K1Z9 · Indiranagar, Bengaluru 560038
          </p>
        </div>

        <div className="md:col-span-3 space-y-2.5 text-xs font-mono">
          <span className="block text-white/50 uppercase mb-3">Catalogue</span>
          <div>
            <TransitionLink href="/collections/racquets" className="link-underline">
              Racquets
            </TransitionLink>
          </div>
          <div>
            <TransitionLink href="/collections/shoes" className="link-underline">
              Court Shoes
            </TransitionLink>
          </div>
          <div>
            <TransitionLink href="/search" className="link-underline">
              Live Search
            </TransitionLink>
          </div>
          <div>
            <TransitionLink href="/tournaments" className="link-underline">
              Tournaments
            </TransitionLink>
          </div>
        </div>

        <div className="md:col-span-4 space-y-2.5 text-xs font-mono">
          <span className="block text-white/50 uppercase mb-3">
            Orders &amp; Policies
          </span>
          <div className="grid grid-cols-2 gap-y-2.5">
            <TransitionLink href="/account" className="link-underline">
              Track Order / Returns
            </TransitionLink>
            <TransitionLink href="/policies/shipping" className="link-underline">
              Shipping Policy
            </TransitionLink>
            <TransitionLink href="/policies/returns" className="link-underline">
              Returns &amp; Refunds
            </TransitionLink>
            <TransitionLink href="/policies/privacy" className="link-underline">
              Privacy Policy
            </TransitionLink>
            <TransitionLink href="/policies/terms" className="link-underline">
              Terms of Service
            </TransitionLink>
            <TransitionLink href="/policies/contact" className="link-underline">
              Contact Pro Shop
            </TransitionLink>
          </div>
        </div>
      </div>
    </footer>
  );
}

export function StorefrontFooter() {
  return (
    <Suspense fallback={null}>
      <FooterInner />
    </Suspense>
  );
}
