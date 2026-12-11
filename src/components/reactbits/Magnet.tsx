"use client";

import React, { useRef } from "react";
import gsap from "gsap";
import { MOTION } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";

interface MagnetProps {
  children: React.ReactNode;
  className?: string;
  strength?: number;
}

/**
 * React Bits-style Magnet wrapper: pulls CTA elements toward the pointer
 * and springs back cleanly on mouse leave.
 */
export function Magnet({
  children,
  className = "inline-block",
  strength = 0.28,
}: MagnetProps) {
  const ref = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionContext();

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !ref.current) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const rect = ref.current.getBoundingClientRect();
    const dx = (e.clientX - (rect.left + rect.width / 2)) * strength;
    const dy = (e.clientY - (rect.top + rect.height / 2)) * strength;
    gsap.to(ref.current, {
      x: dx,
      y: dy,
      duration: 0.35,
      ease: MOTION.gsap.easeOut,
      overwrite: "auto",
    });
  };

  const handleLeave = () => {
    if (reducedMotion || !ref.current) return;
    gsap.to(ref.current, {
      x: 0,
      y: 0,
      duration: 0.55,
      ease: MOTION.gsap.swayReturn,
      overwrite: "auto",
    });
  };

  return (
    <div
      ref={ref}
      onMouseMove={handleMove}
      onMouseLeave={handleLeave}
      className={className}
    >
      {children}
    </div>
  );
}
