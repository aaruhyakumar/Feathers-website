"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { MOTION } from "@/config/site";
import { PRODUCTS } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";

const PRELOAD_ASSETS = Array.from(
  new Set(PRODUCTS.slice(0, 12).map((p) => p.front))
);

export function Preloader() {
  const { preloaderDone, setPreloaderDone, reducedMotion } = useMotionContext();
  const [progress, setProgress] = useState(0);

  const rootRef = useRef<HTMLDivElement | null>(null);
  const wipeRef = useRef<HTMLDivElement | null>(null);
  const wordmarkRef = useRef<SVGTextElement | null>(null);

  const formattedCount = useMemo(
    () => String(Math.min(100, Math.max(0, Math.round(progress)))).padStart(3, "0"),
    [progress]
  );

  useEffect(() => {
    if (preloaderDone) {
      return;
    }

    let cancelled = false;
    const startTime = performance.now();
    const minDurationMs = reducedMotion ? 150 : MOTION.durations.preloaderMin * 1000;

    // SVG stroke draw animation for Feathers wordmark (900ms)
    if (wordmarkRef.current && !reducedMotion) {
      gsap.fromTo(
        wordmarkRef.current,
        { strokeDasharray: 1200, strokeDashoffset: 1200, fillOpacity: 0 },
        {
          strokeDashoffset: 0,
          duration: MOTION.durations.preloaderStroke,
          ease: MOTION.gsap.easeInOut,
          onComplete: () => {
            if (wordmarkRef.current) {
              gsap.to(wordmarkRef.current, {
                fillOpacity: 1,
                duration: 0.35,
                ease: MOTION.gsap.easeOut,
              });
            }
          },
        }
      );
    }

    // Track real asset loading: fonts + key product images
    let loadedAssets = 0;
    const totalAssets = PRELOAD_ASSETS.length + 1; // +1 for document.fonts.ready
    let targetProgress = 0;

    const markLoaded = () => {
      loadedAssets += 1;
      targetProgress = Math.min(100, Math.round((loadedAssets / totalAssets) * 100));
    };

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(markLoaded).catch(markLoaded);
    } else {
      markLoaded();
    }

    PRELOAD_ASSETS.forEach((src) => {
      const img = new window.Image();
      img.onload = markLoaded;
      img.onerror = markLoaded;
      img.src = src;
    });

    // Safety ceiling if a network request stalls
    const safetyTimer = window.setTimeout(() => {
      targetProgress = 100;
    }, 3000);

    let rafId = 0;
    let displayVal = 0;
    let wiping = false;

    const tick = () => {
      if (cancelled) return;
      const elapsed = performance.now() - startTime;
      const timeProgress = Math.min(100, (elapsed / minDurationMs) * 100);
      const effectiveTarget = Math.min(targetProgress, timeProgress);
      displayVal += (effectiveTarget - displayVal) * (reducedMotion ? 1 : 0.18);
      if (Math.abs(effectiveTarget - displayVal) < 0.5) {
        displayVal = effectiveTarget;
      }
      setProgress(displayVal);

      if (targetProgress >= 100 && elapsed >= minDurationMs && displayVal >= 99.5 && !wiping) {
        wiping = true;
        setProgress(100);

        if (reducedMotion) {
          setPreloaderDone(true);
          return;
        }

        // Black panel wipes up via clip-path over 900ms
        const tl = gsap.timeline({
          onComplete: () => {
            if (!cancelled) {
              setPreloaderDone(true);
            }
          },
        });

        if (wipeRef.current && rootRef.current) {
          tl.fromTo(
            wipeRef.current,
            { clipPath: "inset(100% 0% 0% 0%)" },
            {
              clipPath: "inset(0% 0% 0% 0%)",
              duration: MOTION.durations.preloaderWipe * 0.55,
              ease: MOTION.gsap.easeInOut,
            }
          ).to(rootRef.current, {
            clipPath: "inset(0% 0% 100% 0%)",
            duration: MOTION.durations.preloaderWipe * 0.55,
            ease: MOTION.gsap.easeInOut,
          });
        }
        return;
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);

    return () => {
      cancelled = true;
      window.clearTimeout(safetyTimer);
      cancelAnimationFrame(rafId);
    };
  }, [preloaderDone, reducedMotion, setPreloaderDone]);

  if (preloaderDone) return null;

  return (
    <div
      ref={rootRef}
      role="status"
      aria-label="Loading Feathers Badminton"
      className="fixed inset-0 z-[100] bg-white text-black flex flex-col justify-between p-[4vw]"
      style={{ clipPath: "inset(0% 0% 0% 0%)" }}
    >
      {/* Top mono mark */}
      <div className="flex items-center justify-between">
        <span className="type-label text-black">FEATHERS BADMINTON</span>
        <span className="type-label text-black">EST. COURT PRECISION</span>
      </div>

      {/* Center stroke-animated Feathers wordmark */}
      <div className="flex items-center justify-center my-auto">
        <svg
          viewBox="0 0 900 180"
          className="w-full max-w-[780px] h-auto overflow-visible"
          aria-hidden="true"
        >
          <text
            ref={wordmarkRef}
            x="50%"
            y="54%"
            dominantBaseline="middle"
            textAnchor="middle"
            fill="#000000"
            fillOpacity={reducedMotion ? 1 : 0}
            stroke="#000000"
            strokeWidth="2"
            style={{
              fontFamily: "var(--font-inter-tight), Inter Tight, sans-serif",
              fontWeight: 700,
              fontSize: "136px",
              letterSpacing: "-0.04em",
            }}
          >
            FEATHERS
          </text>
        </svg>
      </div>

      {/* Bottom-left mono counter 000–100 */}
      <div className="flex items-end justify-between">
        <div className="flex items-baseline gap-4">
          <span
            className="font-mono font-medium text-black tabular-nums"
            style={{ fontSize: "clamp(28px, 3vw, 48px)", letterSpacing: "-0.02em" }}
          >
            {formattedCount}
          </span>
          <span className="type-label text-black">/ 100 ASSETS</span>
        </div>
        <span className="type-label text-black">PREPARING COURT</span>
      </div>

      {/* Black wipe panel */}
      <div
        ref={wipeRef}
        aria-hidden="true"
        className="fixed inset-0 bg-black pointer-events-none"
        style={{ clipPath: "inset(100% 0% 0% 0%)" }}
      />
    </div>
  );
}
