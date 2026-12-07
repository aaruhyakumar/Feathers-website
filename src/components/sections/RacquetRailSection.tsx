"use client";

import React, { useMemo } from "react";
import { getProductsByCategory, Product } from "@/data/products";
import { HangingRail, RailFilterChip } from "@/components/rail/HangingRail";

const RACQUET_FILTERS: RailFilterChip[] = [
  { label: "All", value: "all" },
  { label: "Attacking", value: "Attacking" },
  { label: "Speed", value: "Speed" },
  { label: "Balanced", value: "Balanced" },
];

function filterRacquet(product: Product, activeFilter: string): boolean {
  if (activeFilter === "all") return true;
  return product.specs.playStyle === activeFilter;
}

export function RacquetRailSection() {
  const racquets = useMemo(() => getProductsByCategory("racquets"), []);

  return (
    <HangingRail
      id="racquet-rail"
      baseTheme="dark"
      watermarkWord="RACQUETS"
      eyebrow="S2 · PERFORMANCE RACQUETS"
      products={racquets}
      filterChips={RACQUET_FILTERS}
      filterPredicate={filterRacquet}
      aspectClass="aspect-[1/2]"
      cardWidthClass="w-[210px] lg:w-[240px]"
      instructionLabel="DRAG TO EXPLORE — HOVER TO TURN — CLICK TO DISCOVER"
      showSizeGuide={false}
    />
  );
}
