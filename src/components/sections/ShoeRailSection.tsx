"use client";

import React, { useMemo } from "react";
import { getProductsByCategory, Product } from "@/data/products";
import { HangingRail, RailFilterChip } from "@/components/rail/HangingRail";

const SHOE_FILTERS: RailFilterChip[] = [
  { label: "All", value: "all" },
  { label: "Speed", value: "Featherweight" },
  { label: "All-Round", value: "All-Round" },
  { label: "Cushion & Stability", value: "Stability" },
];

function filterShoe(product: Product, activeFilter: string): boolean {
  if (activeFilter === "all") return true;
  if (activeFilter === "Stability") {
    return (
      product.specs.balance.includes("Stability") ||
      product.specs.balance.includes("Cushion") ||
      product.specs.balance.includes("BOA")
    );
  }
  return product.specs.balance.includes(activeFilter);
}

export function ShoeRailSection() {
  const shoes = useMemo(() => getProductsByCategory("shoes"), []);

  return (
    <HangingRail
      id="shoe-rail"
      baseTheme="light"
      watermarkWord="SHOES"
      eyebrow="S4 · COURT FOOTWEAR"
      products={shoes}
      filterChips={SHOE_FILTERS}
      filterPredicate={filterShoe}
      aspectClass="aspect-[3/2]"
      cardWidthClass="w-[320px] lg:w-[375px]"
      instructionLabel="DRAG TO EXPLORE — HOVER TO TURN — CLICK TO SIZE & BUY"
      showSizeGuide={true}
    />
  );
}
