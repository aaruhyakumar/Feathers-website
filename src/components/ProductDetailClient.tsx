"use client";

import React, { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Heart, Minus, Plus, Truck } from "lucide-react";
import { Product, formatINR } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { TransitionLink } from "@/components/TransitionLink";

interface LiveVariant {
  id: string;
  sku: string;
  title: string;
  colourName: string;
  colourHex: string;
  sizeLabel: string;
  pricePaise: number;
  availableOnline: number;
  inStock: boolean;
}

export function ProductDetailClient({ product }: { product: Product }) {
  const router = useRouter();
  const { addToBag, wishlistSlugs, toggleWishlist } = useMotionContext();
  const isWishlisted = wishlistSlugs.includes(product.slug);

  const [liveVariants, setLiveVariants] = useState<LiveVariant[] | null>(null);
  const [selectedColour, setSelectedColour] = useState(
    product.colours[0]?.name ?? "Standard"
  );
  const [selectedSize, setSelectedSize] = useState(
    product.sizes.find((s) => s.inStock)?.label ??
      product.sizes[0]?.label ??
      "Standard"
  );
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  // PIN code serviceability check
  const [pincode, setPincode] = useState("");
  const [pinStatus, setPinStatus] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/products/${product.slug}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((json) => {
        if (active && json?.product?.variants) {
          setLiveVariants(json.product.variants);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [product.slug]);

  const activeVariant = useMemo(() => {
    if (!liveVariants || liveVariants.length === 0) return null;
    return (
      liveVariants.find(
        (v) =>
          v.colourName === selectedColour && v.sizeLabel === selectedSize
      ) ??
      liveVariants.find((v) => v.sizeLabel === selectedSize) ??
      liveVariants[0]
    );
  }, [liveVariants, selectedColour, selectedSize]);

  const activeColourObj =
    product.colours.find((c) => c.name === selectedColour) ?? product.colours[0];
  const activeImage = activeColourObj?.front ?? product.front;
  const priceInr = activeVariant
    ? Math.round(activeVariant.pricePaise / 100)
    : product.price;
  const availableStock = activeVariant ? activeVariant.availableOnline : null;
  const canPurchase =
    availableStock === null ? product.inStock : availableStock > 0;

  const handleAdd = (goToCart = false) => {
    if (!canPurchase) return;
    addToBag({
      slug: product.slug,
      sku: activeVariant?.sku,
      name: product.name,
      brand: product.brand,
      price: priceInr,
      image: activeImage || "",
      size: selectedSize,
      colour: selectedColour,
      quantity,
    });
    if (goToCart) {
      router.push("/cart");
      return;
    }
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  };

  const handlePinCheck = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!/^\d{6}$/.test(pincode.trim())) {
      setPinStatus("Enter a valid 6-digit PIN code.");
      return;
    }
    const res = await fetch(
      `/api/checkout/options?pincode=${encodeURIComponent(pincode.trim())}`
    );
    if (res.ok) {
      const json = await res.json();
      setPinStatus(
        `Deliverable in ${json.estimatedDays} business days · ${
          json.codEligibleForPincode
            ? `COD eligible (up to ${formatINR(
                Math.round(json.codMaxOrderPaise / 100)
              )})`
            : "Prepaid UPI / Net Banking only"
        }`
      );
    }
  };

  return (
    <div className="site-container grid grid-cols-12 gap-8 lg:gap-12 items-start">
      {/* Left Studio Visual */}
      <div className="col-span-12 lg:col-span-7 border border-black rounded-[28px] p-8 sm:p-12 flex flex-col justify-between min-h-[460px] lg:min-h-[560px] bg-white">
        <div className="flex items-center justify-between">
          <span className="type-label">
            {product.brand} · {product.series}
          </span>
          {activeVariant && (
            <span className="type-label opacity-65">SKU {activeVariant.sku}</span>
          )}
        </div>
        <div className="my-8 flex items-center justify-center flex-1">
          <AccessoryArtwork
            product={product}
            activeFront={activeImage}
            className="max-h-[420px] max-w-full"
          />
        </div>
        <div className="flex flex-wrap gap-2">
          {product.badges.map((b) => (
            <span
              key={b}
              className="type-label border border-black px-3 py-1 rounded-full"
            >
              {b}
            </span>
          ))}
        </div>
      </div>

      {/* Right Purchase Column */}
      <div className="col-span-12 lg:col-span-5 flex flex-col gap-6">
        <div>
          <span className="type-label block mb-2">
            {product.category} · {product.specs.level}
          </span>
          <h1 className="type-heading">{product.name}</h1>
          <div className="flex items-baseline gap-3 mt-3">
            <p className="font-semibold text-[28px] tracking-[-0.02em]">
              {formatINR(priceInr)}
            </p>
            {product.compareAtPrice && (
              <span className="text-base line-through opacity-50">
                {formatINR(product.compareAtPrice)}
              </span>
            )}
            <span className="type-label opacity-65">INCL. GST</span>
          </div>
        </div>

        {/* Colour Selector */}
        {product.colours.length > 0 && (
          <div className="flex flex-col gap-2">
            <span className="type-label">Colour — {selectedColour}</span>
            <div className="flex items-center gap-2.5">
              {product.colours.map((c) => (
                <button
                  key={c.name}
                  type="button"
                  aria-label={`Select colour ${c.name}`}
                  onClick={() => setSelectedColour(c.name)}
                  className={`w-8 h-8 rounded-full border-2 transition-transform ${
                    c.name === selectedColour
                      ? "border-black scale-110"
                      : "border-white"
                  }`}
                  style={{
                    outline: "1px solid #000000",
                    backgroundColor: c.hex,
                  }}
                />
              ))}
            </div>
          </div>
        )}

        {/* Size / Spec Selector */}
        {product.sizes.length > 0 && (
          <div className="flex flex-col gap-2">
            <div className="flex items-center justify-between">
              <span className="type-label">Specification / Size</span>
              {availableStock !== null && (
                <span className="type-label">
                  {availableStock > 0
                    ? `${availableStock} AVAILABLE ONLINE`
                    : "OUT OF STOCK"}
                </span>
              )}
            </div>
            <div className="flex flex-wrap gap-2">
              {product.sizes.map((s) => {
                const matchedVar = liveVariants?.find(
                  (v) =>
                    v.colourName === selectedColour && v.sizeLabel === s.label
                );
                const inStock = matchedVar
                  ? matchedVar.availableOnline > 0
                  : s.inStock;
                return (
                  <button
                    key={s.label}
                    type="button"
                    disabled={!inStock}
                    onClick={() => setSelectedSize(s.label)}
                    className={`px-4 py-2 rounded-full border type-label transition-colors ${
                      !inStock
                        ? "border-black/25 text-black/40 line-through cursor-not-allowed"
                        : selectedSize === s.label
                        ? "bg-black text-white border-black"
                        : "bg-white text-black border-black hover:bg-black hover:text-white"
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Quantity + Add to Bag + Buy Now */}
        <div className="flex flex-col gap-3 pt-2">
          <div className="flex items-center gap-3">
            <div className="flex items-center border border-black rounded-full px-3.5 py-2.5 gap-4">
              <button
                type="button"
                aria-label="Decrease quantity"
                onClick={() => setQuantity((q) => Math.max(1, q - 1))}
              >
                <Minus size={14} strokeWidth={1.75} />
              </button>
              <span className="type-label tabular-nums w-5 text-center">
                {quantity}
              </span>
              <button
                type="button"
                aria-label="Increase quantity"
                onClick={() =>
                  setQuantity((q) =>
                    availableStock ? Math.min(availableStock, q + 1) : q + 1
                  )
                }
              >
                <Plus size={14} strokeWidth={1.75} />
              </button>
            </div>

            <button
              type="button"
              disabled={!canPurchase}
              onClick={() => handleAdd(false)}
              className="btn-solid-black flex-1 py-3.5 px-6 type-label disabled:opacity-40"
            >
              {!canPurchase
                ? "Out of Stock"
                : added
                ? "Added to Bag"
                : "Add to Bag"}
            </button>
          </div>

          <div className="flex gap-3">
            <button
              type="button"
              disabled={!canPurchase}
              onClick={() => handleAdd(true)}
              className="flex-1 py-3.5 px-6 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors disabled:opacity-40"
            >
              Buy Now — Proceed to Checkout
            </button>
            <button
              type="button"
              aria-label={isWishlisted ? "Remove from Wishlist" : "Save to Wishlist"}
              onClick={() => toggleWishlist(product.slug)}
              className={`px-5 py-3.5 rounded-full border border-black inline-flex items-center gap-2 type-label transition-colors ${
                isWishlisted
                  ? "bg-black text-white"
                  : "bg-white text-black hover:bg-black hover:text-white"
              }`}
            >
              <Heart size={14} fill={isWishlisted ? "currentColor" : "none"} />
              {isWishlisted ? "Saved" : "Save"}
            </button>
          </div>
        </div>

        {/* Technical Specs */}
        <div className="grid grid-cols-3 gap-4 border-t border-b border-black py-4">
          <div>
            <span className="type-label block text-black/60">Weight</span>
            <span className="text-sm font-medium">{product.specs.weight}</span>
          </div>
          <div>
            <span className="type-label block text-black/60">Profile</span>
            <span className="text-sm font-medium">{product.specs.balance}</span>
          </div>
          <div>
            <span className="type-label block text-black/60">Spec</span>
            <span className="text-sm font-medium">{product.specs.flex}</span>
          </div>
        </div>

        {/* PIN-code Serviceability Check */}
        <form onSubmit={handlePinCheck} className="space-y-2">
          <label className="type-label flex items-center gap-2">
            <Truck size={14} />
            Check Delivery &amp; COD by PIN Code
          </label>
          <div className="flex gap-2">
            <input
              type="text"
              maxLength={6}
              value={pincode}
              onChange={(e) => setPincode(e.target.value)}
              placeholder="e.g. 560038"
              className="flex-1 border border-black rounded-full px-4 py-2 text-sm font-mono focus:outline-none"
            />
            <button
              type="submit"
              className="px-5 py-2 rounded-full border border-black type-label hover:bg-black hover:text-white transition-colors"
            >
              Check
            </button>
          </div>
          {pinStatus && (
            <p className="text-xs font-mono text-black/75 pt-1">{pinStatus}</p>
          )}
        </form>

        <div className="pt-2 flex flex-wrap gap-3">
          <TransitionLink
            href={`/collections/${product.category}`}
            className="type-label link-underline"
          >
            ← Back to {product.category}
          </TransitionLink>
          <TransitionLink href="/cart" className="type-label link-underline">
            View Bag →
          </TransitionLink>
        </div>
      </div>
    </div>
  );
}
