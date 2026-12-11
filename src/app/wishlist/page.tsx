"use client";

import React from "react";
import { Trash2 } from "lucide-react";
import { useMotionContext } from "@/providers/MotionProvider";
import { PRODUCTS, formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";

export default function WishlistPage() {
  const { wishlistSlugs, toggleWishlist, addToBag } = useMotionContext();
  const savedProducts = PRODUCTS.filter((p) => wishlistSlugs.includes(p.slug));

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <div className="site-container space-y-10">
        <div className="border-b border-black pb-6 flex flex-wrap items-end justify-between gap-4">
          <div>
            <span className="type-label block mb-2">
              SAVED GEAR · SPEC COMPARISON
            </span>
            <h1 className="type-display uppercase">WISHLIST</h1>
          </div>
          <TransitionLink href="/search" className="type-label link-underline">
            Browse Catalogue →
          </TransitionLink>
        </div>

        {savedProducts.length === 0 ? (
          <div className="border border-black rounded-[28px] p-12 text-center space-y-4">
            <p className="type-heading text-[28px]">NO SAVED ITEMS YET</p>
            <p className="type-body text-black/70">
              Tap &ldquo;Save&rdquo; on any product page to shortlist racquets,
              shoes, and bags for comparison.
            </p>
            <TransitionLink
              href="/collections/racquets"
              className="btn-solid-black px-7 py-3.5 type-label inline-flex"
            >
              Explore Racquets
            </TransitionLink>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {savedProducts.map((product) => (
              <div
                key={product.slug}
                className="border border-black rounded-[28px] p-6 flex flex-col justify-between bg-white"
              >
                <div className="flex items-center justify-between">
                  <span className="type-label">{product.series}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${product.name}`}
                    onClick={() => toggleWishlist(product.slug)}
                    className="p-2 rounded-full border border-black/25 hover:border-black"
                  >
                    <Trash2 size={14} />
                  </button>
                </div>

                <TransitionLink
                  href={`/products/${product.slug}`}
                  className="h-[220px] my-6 flex items-center justify-center"
                >
                  <AccessoryArtwork
                    product={product}
                    className="max-h-full max-w-full"
                  />
                </TransitionLink>

                <div className="space-y-4">
                  <div>
                    <span className="type-label text-black/60 block">
                      {product.brand} · {formatINR(product.price)}
                    </span>
                    <h2 className="type-heading text-[22px]">{product.name}</h2>
                  </div>

                  <div className="grid grid-cols-3 gap-2 border-t border-b border-black/15 py-3 text-xs font-mono">
                    <div>
                      <span className="block text-[10px] text-black/50">
                        WT
                      </span>
                      {product.specs.weight}
                    </div>
                    <div>
                      <span className="block text-[10px] text-black/50">
                        BAL
                      </span>
                      {product.specs.balance}
                    </div>
                    <div>
                      <span className="block text-[10px] text-black/50">
                        FLEX
                      </span>
                      {product.specs.flex}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() =>
                      addToBag({
                        slug: product.slug,
                        name: product.name,
                        brand: product.brand,
                        price: product.price,
                        image: product.front,
                        size:
                          product.sizes.find((s) => s.inStock)?.label ??
                          "Standard",
                        colour: product.colours[0]?.name ?? "Standard",
                        quantity: 1,
                      })
                    }
                    className="w-full btn-solid-black py-3 type-label"
                  >
                    Move to Bag
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
