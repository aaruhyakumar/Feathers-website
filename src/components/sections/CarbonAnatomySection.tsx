"use client";

import React, { useState } from "react";
import { TransitionLink } from "@/components/TransitionLink";

const ANATOMY_ZONES = [
  {
    id: "head",
    code: "01",
    name: "Isometric Aero Head",
    spec: "NAMD-2G + Box-Aero Cross Section",
    detail:
      "7% larger sweet spot geometry engineered for steep smash angles and high-tension string beds up to 30 lbs.",
    metric: "30 LBS MAX TENSION",
  },
  {
    id: "tjoint",
    code: "02",
    name: "Built-in Carbon T-Joint",
    spec: "Zero-Torque Resin Infusion",
    detail:
      "High-modulus graphite T-joint eliminates frame twist during off-center defensive blocks at the net.",
    metric: "0.02° TORSION LOCK",
  },
  {
    id: "shaft",
    code: "03",
    name: "Ultra-Slim 6.3mm Shaft",
    spec: "Extra-Stiff High Elasticity Carbon",
    detail:
      "Whip-fast snapback acceleration cuts air resistance by 11.8% across continuous flat drives.",
    metric: "6.3MM SUPER SLIM",
  },
  {
    id: "grip",
    code: "04",
    name: "Energy Boost Cap & Balance Grip",
    spec: "4U (83g) · G5 Precision Handle",
    detail:
      "Vibration-damped octagonal bevel geometry locks thumb rotation between forehand clears and backhand flicks.",
    metric: "83G · G5 TOUR",
  },
] as const;

export function CarbonAnatomySection() {
  const [activeId, setActiveId] = useState<(typeof ANATOMY_ZONES)[number]["id"]>(
    "head"
  );
  const active =
    ANATOMY_ZONES.find((z) => z.id === activeId) ?? ANATOMY_ZONES[0];

  return (
    <section
      id="anatomy-slot"
      data-theme="dark"
      className="w-full bg-black text-white section-y border-t border-white"
    >
      <div className="site-container grid grid-cols-12 gap-8 lg:gap-12 items-center">
        {/* Left: Technical Diagram + Exploded Selector */}
        <div className="col-span-12 lg:col-span-6 border border-white/25 rounded-[28px] p-8 sm:p-10 relative overflow-hidden studio-grid-dark">
          <div className="flex items-center justify-between mb-6">
            <span className="type-label text-white/70">
              S3 · STRUCTURAL BREAKDOWN
            </span>
            <span className="type-label text-white">{active.metric}</span>
          </div>

          <div className="flex items-center justify-center py-4">
            <svg
              viewBox="0 0 220 420"
              className="w-full max-w-[230px] h-auto"
              role="img"
              aria-label="Carbon badminton racquet structural schematic"
            >
              {/* Isometric Head */}
              <g
                onClick={() => setActiveId("head")}
                className="cursor-pointer"
              >
                <ellipse
                  cx="110"
                  cy="108"
                  rx="76"
                  ry="94"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth={activeId === "head" ? 5 : 2}
                  opacity={activeId === "head" ? 1 : 0.45}
                />
                <ellipse
                  cx="110"
                  cy="108"
                  rx="64"
                  ry="82"
                  fill="none"
                  stroke="#ffffff"
                  strokeWidth="0.75"
                  strokeDasharray="3 5"
                  opacity="0.35"
                />
              </g>

              {/* T-Joint */}
              <g
                onClick={() => setActiveId("tjoint")}
                className="cursor-pointer"
              >
                <circle
                  cx="110"
                  cy="205"
                  r={activeId === "tjoint" ? 15 : 10}
                  fill={activeId === "tjoint" ? "#ffffff" : "transparent"}
                  stroke="#ffffff"
                  strokeWidth="2"
                />
              </g>

              {/* Carbon Shaft */}
              <g
                onClick={() => setActiveId("shaft")}
                className="cursor-pointer"
              >
                <line
                  x1="110"
                  y1="215"
                  x2="110"
                  y2="320"
                  stroke="#ffffff"
                  strokeWidth={activeId === "shaft" ? 6 : 3}
                  opacity={activeId === "shaft" ? 1 : 0.55}
                />
              </g>

              {/* Grip */}
              <g
                onClick={() => setActiveId("grip")}
                className="cursor-pointer"
              >
                <rect
                  x="98"
                  y="320"
                  width="24"
                  height="86"
                  rx="6"
                  fill={activeId === "grip" ? "#ffffff" : "transparent"}
                  stroke="#ffffff"
                  strokeWidth="2"
                  opacity={activeId === "grip" ? 1 : 0.6}
                />
              </g>
            </svg>
          </div>

          <div className="mt-6 pt-4 border-t border-white/20 flex items-center justify-between">
            <span className="type-label text-white/60">
              SELECT ZONE TO INSPECT
            </span>
            <span className="type-label text-white">
              {active.code} / 04
            </span>
          </div>
        </div>

        {/* Right: Interactive Zone Specs */}
        <div className="col-span-12 lg:col-span-6 space-y-6">
          <div>
            <span className="type-label block mb-3 text-white/70">
              CARBON ENGINEERING
            </span>
            <h2 className="type-display text-white">CARBON ANATOMY</h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {ANATOMY_ZONES.map((z) => {
              const isSelected = z.id === activeId;
              return (
                <button
                  key={z.id}
                  type="button"
                  onClick={() => setActiveId(z.id)}
                  className={`text-left p-4 rounded-2xl border transition-colors ${
                    isSelected
                      ? "bg-white text-black border-white"
                      : "bg-black text-white border-white/25 hover:border-white"
                  }`}
                >
                  <span className="type-label block opacity-65">
                    {z.code} · {z.metric}
                  </span>
                  <div className="font-semibold text-base mt-1">{z.name}</div>
                </button>
              );
            })}
          </div>

          <div className="border border-white/25 rounded-2xl p-6 space-y-2">
            <span className="type-label text-white/70 block">
              {active.spec}
            </span>
            <p className="type-body text-white/90">{active.detail}</p>
          </div>

          <TransitionLink
            href="/collections/racquets"
            className="btn-solid-white px-7 py-3.5 type-label inline-flex"
          >
            Explore Carbon Racquets
          </TransitionLink>
        </div>
      </div>
    </section>
  );
}
