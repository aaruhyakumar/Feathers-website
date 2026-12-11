"use client";

import React, { useEffect, useRef } from "react";
import gsap from "gsap";
import { MOTION } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";

interface SplitBlurTextProps {
  text: string;
  as?: "h1" | "h2" | "h3" | "p";
  className?: string;
  style?: React.CSSProperties;
  immediate?: boolean;
}

/**
 * React Bits-style BlurText + SplitText reveal: splits into words and animates
 * masked translateY + blur-to-sharp on scroll enter. Drops blur automatically on low-perf.
 */
export function SplitBlurText({
  text,
  as: Tag = "h2",
  className = "",
  style,
  immediate = false,
}: SplitBlurTextProps) {
  const ref = useRef<HTMLElement | null>(null);
  const { reducedMotion, lowPerf } = useMotionContext();
  const words = text.split(" ");

  useEffect(() => {
    const el = ref.current;
    if (!el || reducedMotion) return;

    const wordNodes = el.querySelectorAll<HTMLElement>("[data-sb-word]");
    if (wordNodes.length === 0) return;

    const ctx = gsap.context(() => {
      gsap.fromTo(
        wordNodes,
        {
          yPercent: 110,
          filter: lowPerf ? "none" : "blur(10px)",
        },
        {
          yPercent: 0,
          filter: "none",
          duration: MOTION.durations.reveal,
          stagger: MOTION.staggers.textLine,
          ease: MOTION.gsap.easeOut,
          clearProps: "filter",
          ...(immediate
            ? {}
            : {
                scrollTrigger: {
                  trigger: el,
                  start: "top 86%",
                  once: true,
                },
              }),
        }
      );
    }, el);

    return () => ctx.revert();
  }, [immediate, lowPerf, reducedMotion]);

  return (
    <Tag
      ref={ref as React.RefObject<HTMLHeadingElement>}
      className={className}
      style={style}
    >
      {words.map((word, idx) => (
        <span
          key={`${word}-${idx}`}
          className="inline-block overflow-hidden align-bottom mr-[0.26em] last:mr-0"
        >
          <span data-sb-word className="inline-block will-change-transform">
            {word}
          </span>
        </span>
      ))}
    </Tag>
  );
}
