"use client";

import React, { useEffect, useState } from "react";
import { PRODUCTS, formatINR } from "@/data/products";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";

interface ApiCollectionProduct {
  id: string;
  slug: string;
  name: string;
  brand: string;
  series: string;
  category: string;
  pricePaise: number;
  images: string[];
  specs: { level: string };
  totalAvailable: number;
  inStock: boolean;
}

export function CollectionClient({ slug }: { slug: string }) {
  const [brand, setBrand] = useState("all");
  const [level, setLevel] = useState("all");
  const [sort, setSort] = useState("featured");
  const [inStockOnly, setInStockOnly] = useState(false);

  const [products, setProducts] = useState<ApiCollectionProduct[]>([]);
  const [brands, setBrands] = useState<Record<string, number>>({});
  const [levels, setLevels] = useState<Record<string, number>>({});
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams();
    params.set("category", slug.toLowerCase());
    if (brand !== "all") params.set("brand", brand);
    if (level !== "all") params.set("level", level);
    if (inStockOnly) params.set("inStock", "true");
    params.set("sort", sort);

    fetch(`/api/products?${params.toString()}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (!active || !json) return;
        setProducts(json.products ?? []);
        setBrands(json.facets?.brands ?? {});
        setLevels(json.facets?.levels ?? {});
        setLoading(false);
      })
      .catch(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [brand, inStockOnly, level, slug, sort]);

  return (
    <div className="site-container">
      <div className="border-b border-black pb-8 mb-8 flex flex-wrap items-end justify-between gap-6">
        <div>
          <span className="type-label block mb-4">
            LIVE COLLECTION · POSTGRESQL INVENTORY
          </span>
          <h1 className="type-display uppercase">{slug}</h1>
        </div>
        <TransitionLink
          href="/search"
          className="btn-solid-black px-7 py-3.5 type-label"
        >
          Search All Gear
        </TransitionLink>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-black/15">
        <div className="flex flex-wrap items-center gap-3">
          <select
            aria-label="Filter by brand"
            value={brand}
            onChange={(e) => setBrand(e.target.value)}
            className="border border-black rounded-full px-4 py-2 type-label bg-white"
          >
            <option value="all">All Brands</option>
            {Object.entries(brands).map(([b, c]) => (
              <option key={b} value={b}>
                {b} ({c})
              </option>
            ))}
          </select>

          <select
            aria-label="Filter by level"
            value={level}
            onChange={(e) => setLevel(e.target.value)}
            className="border border-black rounded-full px-4 py-2 type-label bg-white"
          >
            <option value="all">All Levels</option>
            {Object.entries(levels).map(([l, c]) => (
              <option key={l} value={l}>
                {l} ({c})
              </option>
            ))}
          </select>

          <label className="inline-flex items-center gap-2 border border-black rounded-full px-4 py-2 type-label cursor-pointer">
            <input
              type="checkbox"
              checked={inStockOnly}
              onChange={(e) => setInStockOnly(e.target.checked)}
              className="accent-black"
            />
            In Stock Only
          </label>
        </div>

        <select
          aria-label="Sort collection"
          value={sort}
          onChange={(e) => setSort(e.target.value)}
          className="border border-black rounded-full px-4 py-2 type-label bg-white"
        >
          <option value="featured">Featured</option>
          <option value="price_asc">Price: Low to High</option>
          <option value="price_desc">Price: High to Low</option>
        </select>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <div
              key={i}
              className="border border-black/15 rounded-[28px] h-[360px] animate-pulse bg-black/[0.02]"
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {products.map((product) => {
            const fallback = PRODUCTS.find((p) => p.slug === product.slug);
            return (
              <TransitionLink
                key={product.id}
                href={`/products/${product.slug}`}
                data-cursor="view"
                className="group border border-black rounded-[28px] p-6 flex flex-col justify-between bg-white text-black hover:bg-black hover:text-white transition-colors duration-300"
              >
                <div className="flex items-center justify-between">
                  <span className="type-label">{product.series}</span>
                  <span className="type-label">
                    {formatINR(Math.round(product.pricePaise / 100))}
                  </span>
                </div>
                <div className="h-[260px] my-6 flex items-center justify-center">
                  {fallback ? (
                    <AccessoryArtwork
                      product={fallback}
                      className="max-h-full max-w-full"
                    />
                  ) : product.images[0] ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={product.images[0]}
                      alt={product.name}
                      className="max-h-full max-w-full object-contain"
                    />
                  ) : (
                    <span className="type-label opacity-50">{product.brand}</span>
                  )}
                </div>
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <span className="type-label">{product.brand}</span>
                    <span className="type-label">
                      {product.inStock
                        ? `${product.totalAvailable} IN STOCK`
                        : "SOLD OUT"}
                    </span>
                  </div>
                  <h2 className="type-heading text-[24px]">{product.name}</h2>
                </div>
              </TransitionLink>
            );
          })}
        </div>
      )}
    </div>
  );
}
