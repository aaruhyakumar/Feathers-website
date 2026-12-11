"use client";

import React from "react";
import { useMotionContext } from "@/providers/MotionProvider";

const GRAIN_TILE_URI = `url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='180' height='180' viewBox='0 0 180 180'%3E%3Cfilter id='g'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.85' numOctaves='2' stitchTiles='stitch'/%3E%3CfeColorMatrix type='saturate' values='0'/%3E%3C/filter%3E%3Crect width='180' height='180' filter='url(%23g)'/%3E%3C/svg%3E")`;

/**
 * Lightweight repeating 180x180 CSS tile grain overlay (computed once by browser,
 * near-zero runtime GPU cost; disabled automatically in lowPerf / reducedMotion).
 */
export function GrainOverlay() {
  const { lowPerf, reducedMotion } = useMotionContext();

  if (lowPerf || reducedMotion) return null;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[85]"
      style={{
        opacity: 0.035,
        backgroundImage: GRAIN_TILE_URI,
        backgroundRepeat: "repeat",
        backgroundSize: "180px 180px",
      }}
    />
  );
}
