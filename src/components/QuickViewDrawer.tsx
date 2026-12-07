"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowRight, Minus, Plus, X } from "lucide-react";
import { MOTION } from "@/config/site";
import { Product, formatINR } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";

interface QuickViewDrawerProps {
  product: Product | null;
  onClose: () => void;
}

export function QuickViewDrawer({ product, onClose }: QuickViewDrawerProps) {
  const { reducedMotion, addToBag } = useMotionContext();
  const [colourIdx, setColourIdx] = useState(0);
  const [selectedSize, setSelectedSize] = useState("");
  const [quantity, setQuantity] = useState(1);
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!product) return;
    const raf = requestAnimationFrame(() => {
      setColourIdx(0);
      setQuantity(1);
      setAdded(false);
      const firstInStock =
        product.sizes.find((s) => s.inStock) ?? product.sizes[0];
      setSelectedSize(firstInStock?.label ?? "Standard");
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [onClose, product]);

  const activeColour = product?.colours[colourIdx];
  const activeFront = activeColour?.front ?? product?.front;

  const handleAdd = () => {
    if (!product) return;
    addToBag({
      slug: product.slug,
      name: product.name,
      brand: product.brand,
      price: product.price,
      image: activeFront || "",
      size: selectedSize || product.sizes[0]?.label || "Standard",
      colour: activeColour?.name ?? "Default",
      quantity,
    });
    setAdded(true);
    window.setTimeout(() => setAdded(false), 1800);
  };

  return (
    <AnimatePresence>
      {product && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={`${product.name} quick view`}
          className="fixed inset-0 z-[90] flex justify-end"
        >
          {/* Solid dark backdrop with click-to-close (no blur/grey glassmorphism) */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 0.72 }}
            exit={{ opacity: 0 }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.micro,
              ease: MOTION.easeMotion,
            }}
            onClick={onClose}
            className="fixed inset-0 bg-black"
          />

          {/* Slide-in white drawer */}
          <motion.aside
            initial={reducedMotion ? { opacity: 0 } : { x: "100%" }}
            animate={reducedMotion ? { opacity: 1 } : { x: "0%" }}
            exit={reducedMotion ? { opacity: 0 } : { x: "100%" }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.cartDrawer,
              ease: MOTION.easeMotion,
            }}
            className="relative z-10 w-full max-w-[460px] h-full bg-white text-black border-l border-black p-8 lg:p-10 flex flex-col justify-between overflow-y-auto"
          >
            <div className="flex flex-col gap-6">
              {/* Top Row */}
              <div className="flex items-center justify-between border-b border-black pb-4">
                <span className="type-label">
                  {product.brand} · {product.series}
                </span>
                <button
                  type="button"
                  aria-label="Close quick view"
                  onClick={onClose}
                  className="w-9 h-9 rounded-full border border-black flex items-center justify-center hover:bg-black hover:text-white transition-colors duration-200"
                >
                  <X size={16} strokeWidth={1.75} />
                </button>
              </div>

              {/* Product Preview */}
              <div className="w-full h-[240px] border border-black rounded-[28px] p-6 flex items-center justify-center bg-white text-black">
                <AccessoryArtwork
                  product={product}
                  activeFront={activeFront}
                  className="max-h-full max-w-full"
                />
              </div>

              {/* Title & Price */}
              <div>
                <h3 className="type-heading text-[28px] leading-tight">
                  {product.name}
                </h3>
                <p className="font-semibold text-[22px] mt-2 tracking-[-0.02em]">
                  {formatINR(product.price)}
                </p>
              </div>

              {/* Colour Switcher */}
              {product.colours.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="type-label">
                    Variant — {activeColour?.name}
                  </span>
                  <div className="flex items-center gap-2.5">
                    {product.colours.map((c, idx) => (
                      <button
                        key={c.name}
                        type="button"
                        aria-label={`Select ${c.name}`}
                        onClick={() => setColourIdx(idx)}
                        className={`w-7 h-7 rounded-full border-2 ${
                          idx === colourIdx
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

              {/* Sizes / Spec */}
              {product.sizes.length > 0 && (
                <div className="flex flex-col gap-2">
                  <span className="type-label">Specification</span>
                  <div className="flex flex-wrap gap-2">
                    {product.sizes.map((s) =>
                      s.inStock ? (
                        <button
                          key={s.label}
                          type="button"
                          onClick={() => setSelectedSize(s.label)}
                          className={`px-4 py-2 rounded-full border type-label ${
                            selectedSize === s.label
                              ? "bg-black text-white border-black"
                              : "bg-white text-black border-black"
                          }`}
                        >
                          {s.label}
                        </button>
                      ) : (
                        <span
                          key={s.label}
                          className="px-4 py-2 rounded-full border border-black type-label line-through"
                        >
                          {s.label} · Sold out
                        </span>
                      )
                    )}
                  </div>
                </div>
              )}

              {/* Quick Specs */}
              <div className="grid grid-cols-2 gap-3 border-t border-b border-black py-4">
                <div>
                  <span className="type-label block">Spec</span>
                  <span className="text-[15px] font-medium">
                    {product.specs.weight}
                  </span>
                </div>
                <div>
                  <span className="type-label block">Performance</span>
                  <span className="text-[15px] font-medium">
                    {product.specs.balance}
                  </span>
                </div>
              </div>
            </div>

            {/* Bottom Actions */}
            <div className="flex flex-col gap-3 pt-6">
              <div className="flex items-center gap-3">
                <div className="flex items-center border border-black rounded-full px-3 py-2 gap-4">
                  <button
                    type="button"
                    aria-label="Decrease quantity"
                    onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  >
                    <Minus size={14} strokeWidth={1.75} />
                  </button>
                  <span className="type-label tabular-nums w-4 text-center">
                    {quantity}
                  </span>
                  <button
                    type="button"
                    aria-label="Increase quantity"
                    onClick={() => setQuantity((q) => q + 1)}
                  >
                    <Plus size={14} strokeWidth={1.75} />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAdd}
                  className="btn-solid-black flex-1 py-3.5 px-6 type-label"
                >
                  {added ? "Added to Bag" : "Add to Bag"}
                </button>
              </div>

              <TransitionLink
                href={`/products/${product.slug}`}
                onClick={onClose}
                className="type-label py-2 inline-flex items-center justify-between border-b border-black"
              >
                <span>Open Product Page</span>
                <ArrowRight size={14} strokeWidth={1.75} />
              </TransitionLink>
            </div>
          </motion.aside>
        </div>
      )}
    </AnimatePresence>
  );
}
