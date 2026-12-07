"use client";

import React from "react";

/**
 * Tactile monochrome SVG film-grain texture overlay across the viewport.
 * Pure black/white noise via feTurbulence with difference blend so it adds
 * subtle print/studio surface depth on both #FFFFFF and #000000 sections.
 */
export function GrainOverlay() {
  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[85]"
      style={{
        opacity: 0.04,
        mixBlendMode: "difference",
      }}
    >
      <svg className="w-full h-full block" xmlns="http://www.w3.org/2000/svg">
        <filter id="feathers-grain">
          <feTurbulence
            type="fractalNoise"
            baseFrequency="0.82"
            numOctaves="3"
            stitchTiles="stitch"
          />
          <feColorMatrix type="saturate" values="0" />
        </filter>
        <rect width="100%" height="100%" filter="url(#feathers-grain)" />
      </svg>
    </div>
  );
}
