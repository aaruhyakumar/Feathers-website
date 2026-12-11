"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { ArrowRight } from "lucide-react";
import { MOTION, assetUrl } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { SpotlightCard } from "@/components/reactbits/SpotlightCard";
import { Magnet } from "@/components/reactbits/Magnet";
import { SplitBlurText } from "@/components/reactbits/SplitBlurText";
import { DecryptedText } from "@/components/reactbits/DecryptedText";

interface BentoCardItem {
  id: string;
  index: string;
  label: string;
  title: string;
  href: string;
  image?: string;
  imageAlt?: string;
  spanClass: string;
  isFeatured?: boolean;
  isShuttleGraphic?: boolean;
}

const BENTO_CARDS: BentoCardItem[] = [
  {
    id: "racquets",
    index: "01",
    label: "PERFORMANCE RACQUETS",
    title: "Racquets",
    href: "/collections/racquets",
    image: "/products/astrox-100-zz-kurenai/front.png",
    imageAlt: "Yonex Astrox 100 ZZ Kurenai badminton racquet",
    spanClass:
      "col-span-12 lg:col-span-6 lg:row-span-2 min-h-[540px] lg:min-h-[720px]",
    isFeatured: true,
  },
  {
    id: "shoes",
    index: "02",
    label: "COURT FOOTWEAR",
    title: "Shoes",
    href: "/collections/shoes",
    image: "/products/power-cushion-aerus-z-ice/front.png",
    imageAlt: "Yonex Power Cushion Aerus Z2 badminton shoes",
    spanClass: "col-span-12 sm:col-span-6 lg:col-span-3 min-h-[348px]",
  },
  {
    id: "bags",
    index: "03",
    label: "TOURNAMENT CARRY",
    title: "Kit Bags",
    href: "/collections/bags",
    image: "/products/pro-racquet-bag-92429-obsidian/front.png",
    imageAlt: "Yonex Pro Hard-Shell 92429 kit bag",
    spanClass: "col-span-12 sm:col-span-6 lg:col-span-3 min-h-[348px]",
  },
  {
    id: "apparel",
    index: "04",
    label: "TECHNICAL APPAREL",
    title: "Apparel",
    href: "/collections/apparel",
    image: "/products/team-crew-tee-white/front.png",
    imageAlt: "Yonex Pro Team Crew Tee",
    spanClass: "col-span-12 sm:col-span-6 lg:col-span-3 min-h-[348px]",
  },
  {
    id: "shuttlecocks",
    index: "05",
    label: "TOURNAMENT GRADE",
    title: "Shuttlecocks",
    href: "/collections/accessories?series=Shuttles",
    spanClass: "col-span-12 sm:col-span-6 lg:col-span-3 min-h-[348px]",
    isShuttleGraphic: true,
  },
  {
    id: "accessories",
    index: "06",
    label: "GRIPS · STRINGS · TOWELS",
    title: "Accessories",
    href: "/collections/accessories",
    image: "/products/super-grap-ac102ex-red/front.png",
    imageAlt: "Yonex Super Grap AC102EX overgrip",
    spanClass: "col-span-12 min-h-[260px]",
  },
];

function ShuttlecockVector() {
  return (
    <svg
      viewBox="0 0 180 180"
      className="w-[155px] h-[155px] text-current transition-transform duration-600 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.06] group-hover:-rotate-6"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      aria-label="Shuttlecock technical studio illustration"
    >
      <path d="M68 134 C68 152, 112 152, 112 134 L108 118 L72 118 Z" />
      <line x1="72" y1="125" x2="108" y2="125" />
      <line x1="72" y1="118" x2="36" y2="34" />
      <line x1="81" y1="118" x2="62" y2="28" />
      <line x1="90" y1="118" x2="90" y2="26" />
      <line x1="99" y1="118" x2="118" y2="28" />
      <line x1="108" y1="118" x2="144" y2="34" />
      <ellipse cx="90" cy="32" rx="54" ry="9" />
      <path d="M56 78 Q90 86 124 78" />
      <path d="M64 98 Q90 104 116 98" />
    </svg>
  );
}

export function FindYourGear() {
  const sectionRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionContext();

  useEffect(() => {
    const section = sectionRef.current;
    const grid = gridRef.current;
    if (!section || !grid || reducedMotion) return;

    const ctx = gsap.context(() => {
      const cards = grid.querySelectorAll<HTMLElement>("[data-bento-card]");
      gsap.fromTo(
        cards,
        {
          y: MOTION.distances.bentoRiseY,
          clipPath: "inset(14% 0% 0% 0%)",
        },
        {
          y: 0,
          clipPath: "inset(0% 0% 0% 0%)",
          duration: MOTION.durations.reveal,
          stagger: MOTION.staggers.bentoCard,
          ease: MOTION.gsap.easeOut,
          scrollTrigger: {
            trigger: grid,
            start: "top 80%",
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
      id="find-your-gear"
      ref={sectionRef}
      data-theme="light"
      className="relative w-full bg-white text-black studio-grid-light section-y border-t border-black"
    >
      <div className="site-container">
        {/* Editorial Header Row */}
        <div className="grid grid-cols-12 gap-6 items-end mb-14 lg:mb-20 pb-8 border-b border-black">
          <div className="col-span-12 lg:col-span-8">
            <DecryptedText
              text="S1 · DISCIPLINE ARCHIVE"
              animateOn="view"
              className="type-label block mb-4"
            />
            <SplitBlurText
              text="FIND YOUR GEAR"
              as="h2"
              className="type-display text-black"
            />
          </div>
          <div className="col-span-12 lg:col-span-4 flex flex-col gap-3">
            <DecryptedText
              text="06 CATEGORIES · PRO SPEC"
              animateOn="view"
              className="type-label"
            />
            <p className="type-body text-black">
              Tournament-spec racquets, footwear, bags, and court essentials
              curated by discipline.
            </p>
          </div>
        </div>

        {/* 12-Column Studio Bento Grid with Cursor-Tracking SpotlightCards */}
        <div ref={gridRef} className="grid grid-cols-12 gap-6">
          {BENTO_CARDS.map((card) => {
            const isHorizontal = card.id === "accessories";
            return (
              <div
                key={card.id}
                data-bento-card
                className={card.spanClass}
              >
                <SpotlightCard
                  spotlightColor="rgba(255, 255, 255, 0.24)"
                  spotlightSize={480}
                  className="h-full rounded-[28px] overflow-hidden"
                >
                  <TransitionLink
                    href={card.href}
                    data-cursor="view"
                    className={`group relative h-full border border-black rounded-[28px] bg-white text-black p-7 lg:p-9 flex ${
                      isHorizontal
                        ? "flex-col md:flex-row md:items-center md:justify-between gap-6"
                        : "flex-col justify-between"
                    } overflow-hidden hover:bg-black hover:text-white`}
                    style={{
                      transition: `background-color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}, color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}`,
                    }}
                  >
                    {/* Static white studio aura behind product on black hover */}
                    <div
                      aria-hidden="true"
                      className="absolute inset-0 studio-glow-white opacity-0 group-hover:opacity-100 pointer-events-none"
                      style={{
                        transition: `opacity ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}`,
                      }}
                    />

                    {/* Top Corner Index & Registration Crosshair */}
                    {!isHorizontal && (
                      <div className="relative z-10 flex items-center justify-between">
                        <span className="type-label">{card.index}</span>
                        <span
                          aria-hidden="true"
                          className="font-mono text-[13px] leading-none"
                        >
                          +
                        </span>
                      </div>
                    )}

                    {/* Product Showcase Stage */}
                    <div
                      className={`relative z-10 flex flex-col items-center justify-center ${
                        card.isFeatured
                          ? "flex-1 min-h-[380px] lg:min-h-[490px] py-4"
                          : isHorizontal
                          ? "h-[160px] md:h-[190px] md:w-[280px] md:order-2"
                          : "h-[190px] py-2"
                      }`}
                    >
                      {card.isShuttleGraphic ? (
                        <ShuttlecockVector />
                      ) : (
                        card.image && (
                          <img
                            src={assetUrl(card.image)}
                            alt={card.imageAlt || card.title}
                            className={`max-h-full max-w-full object-contain product-shadow-light group-hover:scale-[1.05] ${
                              card.isFeatured ? "scale-[1.06]" : ""
                            }`}
                            style={{
                              transition: `transform ${MOTION.durations.bentoPhotoScale * 1000}ms ${MOTION.easeCss}`,
                            }}
                          />
                        )
                      )}

                      <div
                        aria-hidden="true"
                        className={`h-[14px] rounded-full floor-shadow-black group-hover:opacity-0 pointer-events-none ${
                          card.isFeatured ? "w-[42%] mt-2" : "w-[55%] mt-1"
                        }`}
                      />
                    </div>

                    {/* Label + Heading + Magnetic 44px Arrow */}
                    <div
                      className={`relative z-10 flex items-end justify-between gap-4 ${
                        isHorizontal
                          ? "md:order-1 md:flex-1 md:items-center"
                          : "pt-5 border-t border-current"
                      }`}
                    >
                      <div className="flex flex-col gap-2">
                        <DecryptedText
                          text={
                            isHorizontal
                              ? `${card.index} · ${card.label}`
                              : card.label
                          }
                          animateOn="hover"
                          className="type-label"
                        />
                        <h3
                          className="type-heading"
                          style={{
                            fontSize: card.isFeatured
                              ? "clamp(38px, 4.2vw, 58px)"
                              : "clamp(26px, 2.4vw, 36px)",
                          }}
                        >
                          {card.title}
                        </h3>
                      </div>

                      <Magnet strength={0.32} className="shrink-0">
                        <span
                          aria-hidden="true"
                          className={`w-[44px] h-[44px] rounded-full border border-black bg-black text-white flex items-center justify-center group-hover:bg-white group-hover:text-black group-hover:border-white group-hover:-rotate-45 ${
                            isHorizontal ? "md:ml-6" : ""
                          }`}
                          style={{
                            transition: `transform ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}, background-color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}, color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}, border-color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}`,
                          }}
                        >
                          <ArrowRight size={18} strokeWidth={1.75} />
                        </span>
                      </Magnet>
                    </div>
                  </TransitionLink>
                </SpotlightCard>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
