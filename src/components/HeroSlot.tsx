"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { HERO_CONFIG } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";

/**
 * Reserved Hero Slot (Milestone 1 contract).
 * Replace this single component when the 3D/canvas hero assets are ready
 * without modifying any downstream sections.
 */
export function HeroSlot() {
  const outerRef = useRef<HTMLElement | null>(null);
  const pinRef = useRef<HTMLDivElement | null>(null);
  const titleRef = useRef<HTMLHeadingElement | null>(null);
  const lineRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionContext();

  useEffect(() => {
    const outer = outerRef.current;
    const pinEl = pinRef.current;
    if (!outer || !pinEl || reducedMotion) return;

    const ctx = gsap.context(() => {
      ScrollTrigger.create({
        trigger: pinEl,
        start: "top top",
        end: () =>
          `+=${Math.round(window.innerHeight * (HERO_CONFIG.pinLengthVh / 100))}`,
        pin: pinEl,
        pinSpacing: true,
        anticipatePin: 1,
        scrub: true,
        onUpdate: (self) => {
          const p = self.progress;
          if (titleRef.current) {
            gsap.set(titleRef.current, {
              scale: 1 + p * 0.08,
              letterSpacing: `${-0.04 + p * 0.025}em`,
            });
          }
          if (lineRef.current) {
            gsap.set(lineRef.current, { scaleY: Math.max(0.18, p) });
          }
        },
      });
    }, outer);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      id={HERO_CONFIG.id}
      ref={outerRef}
      data-theme="light"
      aria-label="Feathers Badminton Hero Slot"
      className="relative w-full bg-white text-black"
    >
      <div
        ref={pinRef}
        className="relative w-full h-screen bg-white text-black studio-grid-light flex flex-col justify-between overflow-hidden"
      >
        {/* Top spacer below fixed 72px header + architectural corner ticks */}
        <div className="site-container pt-[92px] flex items-center justify-between pointer-events-none select-none">
          <span aria-hidden="true" className="text-[14px] leading-none font-mono">+</span>
          <span aria-hidden="true" className="text-[14px] leading-none font-mono">+</span>
        </div>

        {/* Placeholder canvas slot — displays only FEATHERS */}
        <div className="site-container flex-1 flex items-center justify-center relative">
          <h1
            ref={titleRef}
            className="type-display text-black text-center select-none will-change-transform"
          >
            FEATHERS
          </h1>
        </div>

        {/* Bottom Scroll label + architectural plumb line */}
        <div className="site-container pb-10 flex items-end justify-between">
          <span aria-hidden="true" className="text-[14px] leading-none font-mono select-none">+</span>

          <div className="flex flex-col items-center gap-3">
            <div className="w-[1px] h-10 overflow-hidden relative">
              <div
                ref={lineRef}
                className="w-full h-full bg-black origin-top"
                style={{ transform: "scaleY(0.22)" }}
              />
            </div>
            <span className="type-label text-black">Scroll</span>
          </div>

          <span aria-hidden="true" className="text-[14px] leading-none font-mono select-none">+</span>
        </div>
      </div>
    </section>
  );
}
