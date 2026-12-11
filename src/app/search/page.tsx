"use client";

import React, { useEffect, useState } from "react";
import { Search } from "lucide-react";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { PRODUCTS, formatINR } from "@/data/products";

interface ApiVariant {
  id: string;
  sku: string;
  title: string;
  availableOnline: number;
}

interface ApiProduct {
  id: string;
  slug: string;
  name: string;
  brand: string;
  series: string;
  category: string;
  pricePaise: number;
  compareAtPricePaise: number | null;
  images: string[];
  badges: string[];
  specs: {
    weight: string;
    balance: string;
    flex: string;
    level: string;
  };
  totalAvailable: number;
  inStock: boolean;
  variants: ApiVariant[];
}

interface Facets {
  categories: Record<string, number>;
  brands: Record<string, number>;
  levels: Record<string, number>;
  inStockCount: number;
  totalMatched: number;
}

export default function SearchPage() {
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("all");
  const [brand, setBrand] = useState("all");
  const [level, setLevel] = useState("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState("featured");

  const [products, setProducts] = useState<ApiProduct[]>([]);
  const [facets, setFacets] = useState<Facets | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const timer = window.setTimeout(async () => {
      setLoading(true);
      const params = new URLSearchParams();
      if (query.trim()) params.set("q", query.trim());
      if (category !== "all") params.set("category", category);
      if (brand !== "all") params.set("brand", brand);
      if (level !== "all") params.set("level", level);
      if (inStockOnly) params.set("inStock", "true");
      params.set("sort", sort);

      try {
        const res = await fetch(`/api/products?${params.toString()}`);
        if (res.ok) {
          const json = await res.json();
          setProducts(json.products ?? []);
          setFacets(json.facets ?? null);
        }
      } finally {
        setLoading(false);
      }
    }, 150);

    return () => window.clearTimeout(timer);
  }, [brand, category, inStockOnly, level, query, sort]);

  return (
    <div
      data-theme="light"
      className="min-h-screen bg-white text-black pt-[120px] pb-24"
    >
      <div className="site-container">
        {/* Header */}
        <div className="border-b border-black pb-8 mb-8">
          <span className="type-label block mb-3">
            LIVE CATALOGUE SEARCH · POSTGRESQL
          </span>
          <h1 className="type-display uppercase">SEARCH</h1>

          <div className="mt-8 relative max-w-2xl">
            <Search className="w-5 h-5 absolute left-4 top-1/2 -translate-y-1/2 text-black/50" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Astrox, Power Cushion, 4U, SKU, brand..."
              aria-label="Search badminton catalogue"
              className="w-full border border-black rounded-full pl-12 pr-5 py-3.5 text-base focus:outline-none focus:ring-2 focus:ring-black"
            />
          </div>
        </div>

        {/* Facet Filter Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 pb-6 mb-8 border-b border-black/15">
          <div className="flex flex-wrap items-center gap-3">
            <select
              aria-label="Filter category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="border border-black rounded-full px-4 py-2 type-label bg-white"
            >
              <option value="all">
                All Categories ({facets?.totalMatched ?? 0})
              </option>
              {Object.entries(facets?.categories ?? {}).map(([cat, count]) => (
                <option key={cat} value={cat}>
                  {cat} ({count})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter brand"
              value={brand}
              onChange={(e) => setBrand(e.target.value)}
              className="border border-black rounded-full px-4 py-2 type-label bg-white"
            >
              <option value="all">All Brands</option>
              {Object.entries(facets?.brands ?? {}).map(([b, count]) => (
                <option key={b} value={b}>
                  {b} ({count})
                </option>
              ))}
            </select>

            <select
              aria-label="Filter level"
              value={level}
              onChange={(e) => setLevel(e.target.value)}
              className="border border-black rounded-full px-4 py-2 type-label bg-white"
            >
              <option value="all">All Levels</option>
              {Object.entries(facets?.levels ?? {}).map(([lvl, count]) => (
                <option key={lvl} value={lvl}>
                  {lvl} ({count})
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
              In Stock ({facets?.inStockCount ?? 0})
            </label>
          </div>

          <div className="flex items-center gap-3">
            <span className="type-label text-black/60">
              {products.length} Results
            </span>
            <select
              aria-label="Sort results"
              value={sort}
              onChange={(e) => setSort(e.target.value)}
              className="border border-black rounded-full px-4 py-2 type-label bg-white"
            >
              <option value="featured">Featured</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="price_desc">Price: High to Low</option>
              <option value="name_asc">Name: A–Z</option>
            </select>
          </div>
        </div>

        {/* Results Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {Array.from({ length: 6 }).map((_, i) => (
              <div
                key={i}
                className="border border-black/15 rounded-[28px] h-[380px] animate-pulse bg-black/[0.02]"
              />
            ))}
          </div>
        ) : products.length === 0 ? (
          <div className="border border-black rounded-[28px] p-12 text-center space-y-4">
            <p className="type-heading text-[28px]">NO GEAR MATCHED</p>
            <p className="type-body text-black/70">
              Try clearing a filter or searching by model name (e.g. Astrox,
              Nanoflare, Aerus).
            </p>
            <button
              type="button"
              onClick={() => {
                setQuery("");
                setCategory("all");
                setBrand("all");
                setLevel("all");
                setInStockOnly(false);
              }}
              className="btn-solid-black px-7 py-3 type-label"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {products.map((product) => {
              const staticFallback = PRODUCTS.find(
                (p) => p.slug === product.slug
              );
              const priceInr = Math.round(product.pricePaise / 100);
              return (
                <TransitionLink
                  key={product.id}
                  href={`/products/${product.slug}`}
                  data-cursor="view"
                  className="group border border-black rounded-[28px] p-6 flex flex-col justify-between bg-white text-black hover:bg-black hover:text-white transition-colors duration-300"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="type-label">{product.series}</span>
                    <span className="type-label">{formatINR(priceInr)}</span>
                  </div>

                  <div className="h-[240px] my-6 flex items-center justify-center">
                    {staticFallback ? (
                      <AccessoryArtwork
                        product={staticFallback}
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
                      <span className="type-label opacity-50">
                        {product.brand}
                      </span>
                    )}
                  </div>

                  <div>
                    <div className="flex items-center justify-between gap-2 mb-1">
                      <span className="type-label">{product.brand}</span>
                      <span className="type-label">
                        {product.inStock
                          ? `${product.totalAvailable} IN STOCK`
                          : "OUT OF STOCK"}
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
    </div>
  );
}
