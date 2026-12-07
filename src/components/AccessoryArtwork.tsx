import React from "react";
import { Product } from "@/data/products";

export function AccessoryArtwork({
  product,
  activeFront,
  className = "w-full h-full",
}: {
  product: Product;
  activeFront?: string;
  className?: string;
}) {
  const src = activeFront || product.front;
  if (src) {
    return (
      <img
        src={src}
        alt={product.name}
        draggable={false}
        className={`${className} object-contain pointer-events-none`}
      />
    );
  }

  // Crisp studio vector illustrations (#000000 / #FFFFFF) for accessories pending shoot
  const group = product.specs.accessoryGroup;

  if (group === "Shuttles") {
    return (
      <svg
        viewBox="0 0 180 220"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-label={product.name}
      >
        <rect x="60" y="22" width="60" height="176" rx="10" />
        <line x1="60" y1="46" x2="120" y2="46" />
        <line x1="60" y1="176" x2="120" y2="176" />
        <path d="M74 96 L90 70 L106 96 Z" />
        <circle cx="90" cy="112" r="8" />
        <line x1="72" y1="142" x2="108" y2="142" />
        <line x1="78" y1="154" x2="102" y2="154" />
      </svg>
    );
  }

  if (group === "Strings") {
    return (
      <svg
        viewBox="0 0 180 220"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-label={product.name}
      >
        <rect x="34" y="34" width="112" height="152" rx="12" />
        <circle cx="90" cy="116" r="38" />
        <circle cx="90" cy="116" r="26" />
        <circle cx="90" cy="116" r="14" />
        <line x1="76" y1="52" x2="104" y2="52" />
      </svg>
    );
  }

  if (product.slug.includes("towel")) {
    return (
      <svg
        viewBox="0 0 180 220"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-label={product.name}
      >
        <rect x="44" y="30" width="92" height="156" rx="6" />
        <line x1="44" y1="56" x2="136" y2="56" />
        <line x1="44" y1="156" x2="136" y2="156" />
        <line x1="44" y1="166" x2="136" y2="166" />
        <path d="M74 106 L90 92 L106 106" />
      </svg>
    );
  }

  if (group === "Bands") {
    return (
      <svg
        viewBox="0 0 180 220"
        className={className}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        aria-label={product.name}
      >
        <rect x="48" y="44" width="84" height="120" rx="16" />
        <line x1="48" y1="74" x2="132" y2="74" />
        <line x1="48" y1="134" x2="132" y2="134" />
        <line x1="70" y1="98" x2="110" y2="98" />
        <line x1="70" y1="110" x2="110" y2="110" />
      </svg>
    );
  }

  // Bottles
  return (
    <svg
      viewBox="0 0 180 220"
      className={className}
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-label={product.name}
    >
      <rect x="74" y="24" width="32" height="22" rx="4" />
      <path d="M68 46 L112 46 L118 66 L118 184 C118 192 112 196 104 196 L76 196 C68 196 62 192 62 184 L62 66 Z" />
      <line x1="62" y1="90" x2="118" y2="90" />
      <line x1="62" y1="158" x2="118" y2="158" />
    </svg>
  );
}
