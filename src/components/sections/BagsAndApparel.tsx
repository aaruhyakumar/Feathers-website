"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { MOTION, assetUrl } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { TiltedCard } from "@/components/reactbits/TiltedCard";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { Magnet } from "@/components/reactbits/Magnet";
import { SplitBlurText } from "@/components/reactbits/SplitBlurText";
import { DecryptedText } from "@/components/reactbits/DecryptedText";

interface EditorialCard {
  id: string;
  plate: string;
  watermark: string;
  eyebrow: string;
  title: string;
  description: string;
  ctaLabel: string;
  href: string;
  image: string;
  imageAlt: string;
  specsLine: string;
}

const EDITORIAL_CARDS: EditorialCard[] = [
  {
    id: "kit-bags",
    plate: "PLATE 01",
    watermark: "THERMO",
    eyebrow: "S5 · TOURNAMENT CARRY",
    title: "Kit Bags",
    description:
      "Thermo-lined 6- and 9-racquet pro bags with molded shells and isolated shoe tunnels.",
    ctaLabel: "Shop Kit Bags",
    href: "/collections/bags",
    image: "/products/pro-racquet-bag-92429-obsidian/front.png",
    imageAlt: "Yonex Pro Hard-Shell 92429 Obsidian Racquet Bag",
    specsLine: "9-RACQUET · THERMO GUARD · MOLDED SHELL",
  },
  {
    id: "apparel",
    plate: "PLATE 02",
    watermark: "VERYCOOL",
    eyebrow: "S5 · COURT APPAREL",
    title: "Apparel",
    description:
      "Moisture-wicking VeryCool match jerseys and 3D-ergo court socks built for long rallies.",
    ctaLabel: "Shop Apparel",
    href: "/collections/apparel",
    image: "/products/team-crew-tee-white/front.png",
    imageAlt: "Yonex Pro Team Crew Tee in White, Cobalt and Emerald",
    specsLine: "VERYCOOL DRY · 135 GSM · 4-WAY STRETCH",
  },
];

export function BagsAndApparel() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const { reducedMotion } = useMotionContext();

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || reducedMotion) return;

    const ctx = gsap.context(() => {
      const cards = section.querySelectorAll<HTMLElement>("[data-s5-card]");
      gsap.fromTo(
        cards,
        { y: 36 },
        {
          y: 0,
          duration: MOTION.durations.reveal,
          stagger: 0.1,
          ease: MOTION.gsap.easeOut,
          scrollTrigger: {
            trigger: section,
            start: "top 75%",
            once: true,
          },
        }
      );

      ScrollTrigger.refresh();
    }, section);

    return () => ctx.revert();
  }, [reducedMotion]);

  return (
    <section
      id="bags-and-apparel"
      ref={sectionRef}
      data-theme="light"
      className="w-full bg-white text-black studio-grid-light section-y border-t border-black"
    >
      <div className="site-container">
        {/* Section Heading */}
        <div className="grid grid-cols-12 gap-6 items-end mb-14 lg:mb-20 pb-8 border-b border-black">
          <div className="col-span-12 lg:col-span-8">
            <DecryptedText
              text="S5 · EDITORIAL ARCHIVE"
              animateOn="view"
              className="type-label block mb-4"
            />
            <SplitBlurText
              text="BAGS & APPAREL"
              as="h2"
              className="type-display text-black"
            />
          </div>
          <div className="col-span-12 lg:col-span-4">
            <p className="type-body text-black">
              Built for tournament travel and high-humidity match play.
            </p>
          </div>
        </div>

        {/* Two 6-column 4:5 lookbook plates with TiltedCard + SpotlightCard */}
        <div className="grid grid-cols-12 gap-6">
          {EDITORIAL_CARDS.map((card) => (
            <div
              key={card.id}
              data-s5-card
              className="col-span-12 lg:col-span-6"
            >
              <TiltedCard maxTiltDeg={3.5} className="w-full aspect-[4/5]">
                <SpotlightCard
                  spotlightColor="rgba(0, 0, 0, 0.06)"
                  spotlightSize={520}
                  className="w-full h-full rounded-[28px] overflow-hidden"
                >
                  <TransitionLink
                    href={card.href}
                    data-cursor="view"
                    className="group relative block w-full h-full rounded-[28px] border border-black bg-white text-black overflow-hidden"
                  >
                    {/* Giant Outlined Background Watermark */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-x-0 top-[34%] flex items-center justify-center pointer-events-none select-none overflow-hidden"
                    >
                      <span
                        className="font-bold uppercase tracking-[-0.045em] leading-none whitespace-nowrap"
                        style={{
                          fontFamily:
                            "var(--font-inter-tight), Inter Tight, sans-serif",
                          fontSize: "clamp(64px, 9.5vw, 150px)",
                          color: "transparent",
                          WebkitTextStroke: "1px #000000",
                        }}
                      >
                        {card.watermark}
                      </span>
                    </div>

                    {/* Top Meta Row */}
                    <div className="relative z-10 flex items-center justify-between px-8 pt-8">
                      <DecryptedText
                        text={card.eyebrow}
                        animateOn="hover"
                        className="type-label text-black"
                      />
                      <span className="type-label text-black">
                        {card.plate}
                      </span>
                    </div>

                    {/* Oversized Studio Product Stage + Floor Shadow */}
                    <div className="absolute inset-0 flex flex-col items-center justify-center px-8 pt-16 pb-28">
                      <img
                        src={assetUrl(card.image)}
                        alt={card.imageAlt}
                        className="max-h-[82%] max-w-[88%] object-contain product-shadow-light group-hover:scale-[1.04]"
                        style={{
                          transition: `transform ${MOTION.durations.bentoPhotoScale * 1000}ms ${MOTION.easeCss}`,
                        }}
                      />
                      <div
                        aria-hidden="true"
                        className="w-[54%] h-[16px] mt-2 rounded-full floor-shadow-black pointer-events-none"
                      />
                    </div>

                    {/* Default Bottom Title Row */}
                    <div className="absolute inset-x-0 bottom-0 p-8 flex items-end justify-between border-t border-black bg-white">
                      <div>
                        <span className="type-label block mb-2">
                          {card.specsLine}
                        </span>
                        <h3 className="type-heading text-black">
                          {card.title}
                        </h3>
                      </div>
                      <span className="type-label">Explore</span>
                    </div>

                    {/* Hover Black Overlay sliding up from bottom (400ms) */}
                    <div
                      className="absolute inset-x-0 bottom-0 z-20 bg-black text-white p-8 lg:p-10 flex flex-col gap-6 translate-y-full group-hover:translate-y-0 group-focus-visible:translate-y-0 overflow-hidden"
                      style={{
                        transition: `transform ${MOTION.durations.editorialOverlay * 1000}ms ${MOTION.easeCss}`,
                      }}
                    >
                      <div
                        aria-hidden="true"
                        className="absolute inset-0 studio-glow-white pointer-events-none"
                      />
                      <div className="relative z-10 flex items-center justify-between">
                        <span className="type-label text-white">
                          {card.specsLine}
                        </span>
                        <span className="type-label text-white">View</span>
                      </div>

                      <div className="relative z-10 flex flex-col gap-3">
                        <h3 className="type-heading text-white">
                          {card.title}
                        </h3>
                        <p className="type-body text-white max-w-md">
                          {card.description}
                        </p>
                      </div>

                      <div className="relative z-10 pt-2">
                        <Magnet strength={0.22}>
                          <span className="btn-solid-white px-7 py-3.5 type-label inline-flex items-center gap-3">
                            <span>{card.ctaLabel}</span>
                            <ArrowRight size={15} strokeWidth={1.75} />
                          </span>
                        </Magnet>
                      </div>
                    </div>
                  </TransitionLink>
                </SpotlightCard>
              </TiltedCard>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
