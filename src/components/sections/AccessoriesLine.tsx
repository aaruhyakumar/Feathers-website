"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { MOTION } from "@/config/site";
import { Product, formatINR, getProductsByCategory } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { AccessoryArtwork } from "@/components/AccessoryArtwork";
import { QuickViewDrawer } from "@/components/QuickViewDrawer";
import { VantaBackdrop } from "@/components/VantaBackdrop";
import { SplitBlurText } from "@/components/reactbits/SplitBlurText";
import { DecryptedText } from "@/components/reactbits/DecryptedText";

const ACCESSORY_CATEGORIES = [
  "Shuttles",
  "Grips",
  "Strings",
  "Bands",
  "Bottles",
] as const;

function SmallHangerSvg() {
  return (
    <svg
      viewBox="0 0 40 36"
      className="w-[34px] h-[30px] block mx-auto pointer-events-none select-none -mt-[2px]"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M20 1 C23 1, 25 3.5, 23.5 6 C22.2 8.2, 20 8.5, 20 12 L20 22"
        stroke="#000000"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
      <rect
        x="15"
        y="22"
        width="10"
        height="8"
        stroke="#000000"
        strokeWidth="1.25"
        fill="#FFFFFF"
      />
      <line x1="20" y1="30" x2="20" y2="36" stroke="#000000" strokeWidth="1.25" />
    </svg>
  );
}

export function AccessoriesLine() {
  const { reducedMotion, lowPerf } = useMotionContext();
  const accessories = useMemo(() => getProductsByCategory("accessories"), []);

  const outerRef = useRef<HTMLElement | null>(null);
  const pinRef = useRef<HTMLDivElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const swayTweensRef = useRef<Map<string, gsap.core.Tween>>(new Map());
  const cachedItemsRef = useRef<Array<{ el: HTMLElement; centerX: number }>>([]);
  const viewportWidthRef = useRef<number>(1440);
  const lastCategoryIdxRef = useRef<number>(0);

  const [activeCategoryIndex, setActiveCategoryIndex] = useState(0);
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  const measureItemCenters = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    viewportWidthRef.current = window.innerWidth || 1440;
    const nodes = Array.from(
      track.querySelectorAll<HTMLElement>("[data-acc-sag]")
    );
    cachedItemsRef.current = nodes.map((el) => ({
      el,
      centerX: el.offsetLeft + el.offsetWidth / 2,
    }));
  }, []);

  // Zero-DOM-read sag calculation from cached offsets + current trackX
  const applySagFromTrackX = useCallback((trackX: number) => {
    const vw = viewportWidthRef.current || 1440;
    const sagDepth = MOTION.distances.accessoriesLineSagPx;
    const items = cachedItemsRef.current;
    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const u = Math.max(0, Math.min(1, (item.centerX + trackX) / vw));
      const sagY = sagDepth * 4 * u * (1 - u);
      item.el.style.transform = `translate3d(0, ${sagY.toFixed(2)}px, 0)`;
    }
  }, []);

  useEffect(() => {
    const outer = outerRef.current;
    const pinEl = pinRef.current;
    const track = trackRef.current;
    if (!outer || !pinEl || !track) return;

    const swayMap = swayTweensRef.current;
    swayMap.forEach((t) => t.kill());
    swayMap.clear();

    measureItemCenters();
    applySagFromTrackX(0);

    const ctx = gsap.context(() => {
      if (!reducedMotion && !lowPerf) {
        const swayNodes = track.querySelectorAll<HTMLElement>("[data-acc-sway]");
        swayNodes.forEach((node, idx) => {
          const slug = node.dataset.accSway || String(idx);
          const phase = (idx * 0.7) % MOTION.sway.accessoriesPeriodSec;
          const tween = gsap.fromTo(
            node,
            { rotation: -MOTION.sway.accessoriesIdleDeg },
            {
              rotation: MOTION.sway.accessoriesIdleDeg,
              duration: MOTION.sway.accessoriesPeriodSec / 2,
              ease: "sine.inOut",
              repeat: -1,
              yoyo: true,
              paused: true,
            }
          );
          tween.seek(phase);
          swayMap.set(slug, tween);
        });
      }

      if (!reducedMotion) {
        ScrollTrigger.create({
          trigger: pinEl,
          start: "top top",
          end: () => `+=${Math.round(window.innerWidth * 3)}`,
          pin: pinEl,
          pinSpacing: true,
          scrub: MOTION.scrollTrigger.accessoriesScrub,
          anticipatePin: 1,
          onUpdate: (self) => {
            const p = self.progress;
            const nextCat = Math.min(
              ACCESSORY_CATEGORIES.length - 1,
              Math.floor(p * ACCESSORY_CATEGORIES.length)
            );
            if (nextCat !== lastCategoryIdxRef.current) {
              lastCategoryIdxRef.current = nextCat;
              setActiveCategoryIndex(nextCat);
            }

            const maxTravel = Math.max(
              0,
              track.scrollWidth - window.innerWidth + window.innerWidth * 0.08
            );
            const trackX = -maxTravel * p;
            track.style.transform = `translate3d(${trackX.toFixed(2)}px, 0, 0)`;

            if (progressBarRef.current) {
              progressBarRef.current.style.transform = `scaleX(${p})`;
            }
            applySagFromTrackX(trackX);
          },
        });
      }

      ScrollTrigger.refresh();
    }, outer);

    // Pause idle sway tweens whenever section is off-screen
    const io = new IntersectionObserver(
      (entries) => {
        const visible = Boolean(entries[0]?.isIntersecting);
        swayMap.forEach((tween) => {
          if (visible) tween.resume();
          else tween.pause();
        });
      },
      { rootMargin: "160px 0px" }
    );
    io.observe(outer);

    const onResize = () => {
      measureItemCenters();
      applySagFromTrackX(0);
      ScrollTrigger.refresh();
    };
    window.addEventListener("resize", onResize);

    return () => {
      io.disconnect();
      window.removeEventListener("resize", onResize);
      swayMap.forEach((t) => t.kill());
      swayMap.clear();
      ctx.revert();
    };
  }, [applySagFromTrackX, lowPerf, measureItemCenters, reducedMotion]);

  const handleItemEnter = (slug: string, el: HTMLElement) => {
    if (reducedMotion || lowPerf) return;
    const liftNode = el.querySelector<HTMLElement>("[data-acc-lift]");
    const swayNode = el.querySelector<HTMLElement>("[data-acc-sway]");
    if (liftNode) {
      gsap.to(liftNode, {
        y: MOTION.distances.accessoryHoverLiftY,
        duration: 0.35,
        ease: MOTION.gsap.easeOut,
      });
    }
    if (swayNode) {
      swayTweensRef.current.get(slug)?.kill();
      const boosted = gsap.to(swayNode, {
        rotation: MOTION.sway.accessoriesHoverDeg,
        duration: MOTION.sway.accessoriesPeriodSec / 2.6,
        ease: "sine.inOut",
        yoyo: true,
        repeat: -1,
        startAt: { rotation: -MOTION.sway.accessoriesHoverDeg },
      });
      swayTweensRef.current.set(slug, boosted);
    }
  };

  const handleItemLeave = (slug: string, el: HTMLElement) => {
    if (reducedMotion || lowPerf) return;
    const liftNode = el.querySelector<HTMLElement>("[data-acc-lift]");
    const swayNode = el.querySelector<HTMLElement>("[data-acc-sway]");
    if (liftNode) {
      gsap.to(liftNode, {
        y: 0,
        duration: 0.4,
        ease: MOTION.gsap.easeOut,
      });
    }
    if (swayNode) {
      swayTweensRef.current.get(slug)?.kill();
      const idle = gsap.to(swayNode, {
        rotation: MOTION.sway.accessoriesIdleDeg,
        duration: MOTION.sway.accessoriesPeriodSec / 2,
        ease: "sine.inOut",
        repeat: -1,
        yoyo: true,
      });
      swayTweensRef.current.set(slug, idle);
    }
  };

  return (
    <section
      id="accessories-line"
      ref={outerRef}
      data-theme="light"
      className="relative w-full bg-white text-black border-t border-black"
    >
      <div
        ref={pinRef}
        className="relative w-full h-screen bg-white text-black overflow-hidden flex flex-col justify-between"
      >
        <VantaBackdrop variant="fog-light" opacity={0.78} className="z-0" />
        <div
          aria-hidden="true"
          className="absolute inset-0 studio-grid-light pointer-events-none z-[1]"
        />

        {/* Top Header above 28% wire */}
        <div className="site-container pt-20 lg:pt-24 flex flex-wrap items-end justify-between gap-4 z-20">
          <div>
            <DecryptedText
              text="S6 · COURT ACCESSORIES LINE"
              animateOn="view"
              className="type-label block mb-2"
            />
            <SplitBlurText
              text="ESSENTIALS ON THE LINE"
              as="h2"
              className="type-heading text-black"
              style={{ fontSize: "clamp(26px, 3vw, 52px)" }}
            />
          </div>
          <DecryptedText
            text="SCROLL TO TRAVERSE · CLICK FOR QUICK VIEW"
            animateOn="view"
            className="type-label text-black"
          />
        </div>

        {/* Sagging SVG Wire across section at 28% height (quadratic curve, 24px deep) */}
        <div
          aria-hidden="true"
          className="absolute left-0 right-0 top-[28%] h-[72px] pointer-events-none z-10"
        >
          <svg
            viewBox="0 0 1440 80"
            preserveAspectRatio="none"
            className="w-full h-full block"
          >
            <path
              d="M 0 2 Q 720 50 1440 2"
              stroke="#000000"
              strokeWidth="1.25"
              fill="none"
            />
          </svg>
        </div>

        {/* Frameless Museum Objects Hanging Directly from the Wire */}
        <div className="absolute inset-0 pointer-events-none z-20">
          <div
            ref={trackRef}
            className={`absolute left-0 top-[28%] flex items-start gap-12 lg:gap-16 pl-[8vw] pr-[14vw] pointer-events-auto will-change-transform ${
              reducedMotion ? "overflow-x-auto max-w-full" : ""
            }`}
          >
            {accessories.map((item, idx) => (
              <div
                key={item.slug}
                data-acc-sag
                onMouseEnter={(e) =>
                  handleItemEnter(item.slug, e.currentTarget)
                }
                onMouseLeave={(e) =>
                  handleItemLeave(item.slug, e.currentTarget)
                }
                className="shrink-0 w-[165px] md:w-[195px] xl:w-[225px] will-change-transform"
              >
                <div data-acc-lift>
                  <div
                    data-acc-sway={item.slug}
                    style={{ transformOrigin: "50% 0%" }}
                    className="flex flex-col items-center"
                  >
                    <SmallHangerSvg />

                    <button
                      type="button"
                      data-cursor="view"
                      onClick={() => setSelectedProduct(item)}
                      className="group w-full text-center flex flex-col items-center cursor-pointer bg-transparent text-black"
                    >
                      <span className="type-label px-3 py-1 border border-black bg-white text-black mb-2 group-hover:bg-black group-hover:text-white transition-colors duration-200">
                        {formatINR(item.price)}
                      </span>

                      <div className="w-full h-[155px] md:h-[185px] xl:h-[215px] flex items-center justify-center p-2">
                        <AccessoryArtwork
                          product={item}
                          className="max-h-full max-w-full product-shadow-light transition-transform duration-300 group-hover:scale-105"
                        />
                      </div>

                      <div
                        aria-hidden="true"
                        className="w-[46%] h-[10px] rounded-full floor-shadow-black pointer-events-none"
                      />

                      <div className="w-full pt-2">
                        <span className="type-label block">
                          {String(idx + 1).padStart(2, "0")} ·{" "}
                          {item.specs.accessoryGroup || item.series}
                        </span>
                        <h3
                          className="font-semibold text-[14px] xl:text-[16px] leading-snug tracking-[-0.02em] mt-1"
                          style={{
                            fontFamily:
                              "var(--font-inter-tight), Inter Tight, sans-serif",
                          }}
                        >
                          {item.name}
                        </h3>
                      </div>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Bottom 2px Category Progress Bar (driven directly via ref) */}
        <div className="site-container pb-6 lg:pb-8 z-30">
          <div className="flex items-center justify-between gap-4 mb-3">
            {ACCESSORY_CATEGORIES.map((cat, idx) => {
              const isActive = idx === activeCategoryIndex;
              return (
                <span
                  key={cat}
                  className={`type-label px-3 py-1 rounded-full border ${
                    isActive
                      ? "bg-black text-white border-black"
                      : "bg-white text-black border-white"
                  }`}
                >
                  {cat}
                </span>
              );
            })}
          </div>
          <div className="relative w-full h-[2px] border-t border-black overflow-hidden">
            <div
              ref={progressBarRef}
              className="absolute inset-0 bg-black origin-left will-change-transform"
              style={{
                transform: reducedMotion ? "scaleX(1)" : "scaleX(0)",
              }}
            />
          </div>
        </div>
      </div>

      <QuickViewDrawer
        product={selectedProduct}
        onClose={() => setSelectedProduct(null)}
      />
    </section>
  );
}
