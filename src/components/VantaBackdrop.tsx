"use client";

import React, { useEffect, useRef, useState } from "react";
import { useMotionContext } from "@/providers/MotionProvider";

export type VantaVariant = "fog-dark" | "fog-light" | "waves-light" | "net-dark";

interface VantaBackdropProps {
  variant: VantaVariant;
  className?: string;
  opacity?: number;
}

/**
 * Monochrome WebGL atmosphere driven by Vanta + Three.js.
 * Lazily mounts via IntersectionObserver so only visible sections consume GPU,
 * and tears down automatically when out of view or in reduced-motion / low-perf mode.
 */
export function VantaBackdrop({
  variant,
  className = "",
  opacity = 1,
}: VantaBackdropProps) {
  const hostRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion, lowPerf } = useMotionContext();
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || reducedMotion || lowPerf) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (entry) {
          setInView(entry.isIntersecting);
        }
      },
      { rootMargin: "260px 0px" }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [lowPerf, reducedMotion]);

  useEffect(() => {
    const el = hostRef.current;
    if (!el || !inView || reducedMotion || lowPerf) return;

    let cancelled = false;
    let effect: { destroy: () => void } | null = null;

    const mountVanta = async () => {
      try {
        const THREE = await import("three");
        if (cancelled || !hostRef.current) return;

        // Vanta reads window.THREE in some UMD builds as fallback
        (window as unknown as { THREE?: typeof THREE }).THREE = THREE;

        if (variant === "fog-dark" || variant === "fog-light") {
          const mod = await import("vanta/dist/vanta.fog.min");
          const VantaFog = mod.default;
          if (cancelled || !hostRef.current) return;

          const isDark = variant === "fog-dark";
          effect = VantaFog({
            el: hostRef.current,
            THREE,
            mouseControls: true,
            touchControls: false,
            gyroControls: false,
            minHeight: 200,
            minWidth: 200,
            highlightColor: isDark ? 0x3b3b3b : 0xffffff,
            midtoneColor: isDark ? 0x181818 : 0xe9e9e9,
            lowlightColor: isDark ? 0x050505 : 0xf4f4f4,
            baseColor: isDark ? 0x000000 : 0xffffff,
            blurFactor: isDark ? 0.72 : 0.65,
            speed: isDark ? 1.05 : 0.75,
            zoom: isDark ? 1.15 : 1.05,
          });
        } else if (variant === "waves-light") {
          const mod = await import("vanta/dist/vanta.waves.min");
          const VantaWaves = mod.default;
          if (cancelled || !hostRef.current) return;

          effect = VantaWaves({
            el: hostRef.current,
            THREE,
            mouseControls: true,
            touchControls: false,
            gyroControls: false,
            minHeight: 200,
            minWidth: 200,
            scale: 1.0,
            scaleMobile: 1.0,
            color: 0xe4e4e4,
            shininess: 14,
            waveHeight: 11,
            waveSpeed: 0.55,
            zoom: 0.85,
          });
        } else if (variant === "net-dark") {
          const mod = await import("vanta/dist/vanta.net.min");
          const VantaNet = mod.default;
          if (cancelled || !hostRef.current) return;

          effect = VantaNet({
            el: hostRef.current,
            THREE,
            mouseControls: true,
            touchControls: false,
            gyroControls: false,
            minHeight: 200,
            minWidth: 200,
            color: 0xffffff,
            backgroundColor: 0x000000,
            points: 8,
            maxDistance: 19,
            spacing: 20,
            showDots: true,
          });
        }
      } catch {
        // Fallback silently to CSS studio backdrop if WebGL context unavailable
      }
    };

    mountVanta();

    return () => {
      cancelled = true;
      try {
        effect?.destroy();
      } catch {
        // ignore cleanup error if already disposed
      }
    };
  }, [inView, lowPerf, reducedMotion, variant]);

  if (reducedMotion || lowPerf) return null;

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`absolute inset-0 pointer-events-none ${className}`}
      style={{ opacity }}
    />
  );
}
