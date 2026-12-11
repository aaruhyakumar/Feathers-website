"use client";

import React, { useRef } from "react";
import gsap from "gsap";
import { MOTION } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";

interface TiltedCardProps {
  children: React.ReactNode;
  className?: string;
  maxTiltDeg?: number;
}

/**
 * React Bits-style TiltedCard: smooth 3D perspective tilt on pointer movement.
 */
export function TiltedCard({
  children,
  className = "",
  maxTiltDeg = 4.5,
}: TiltedCardProps) {
  const wrapperRef = useRef<HTMLDivElement | null>(null);
  const { reducedMotion } = useMotionContext();

  const handleMove = (e: React.MouseEvent<HTMLDivElement>) => {
    if (reducedMotion || !wrapperRef.current) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    const rect = wrapperRef.current.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width - 0.5;
    const py = (e.clientY - rect.top) / rect.height - 0.5;
    gsap.to(wrapperRef.current, {
      rotateY: px * maxTiltDeg * 2,
      rotateX: -py * maxTiltDeg * 2,
      duration: 0.4,
      ease: MOTION.gsap.easeOut,
      overwrite: "auto",
    });
  };

  const handleLeave = () => {
    if (reducedMotion || !wrapperRef.current) return;
    gsap.to(wrapperRef.current, {
      rotateX: 0,
      rotateY: 0,
      duration: 0.6,
      ease: MOTION.gsap.easeOut,
      overwrite: "auto",
    });
  };

  return (
    <div style={{ perspective: "1200px" }} className={className}>
      <div
        ref={wrapperRef}
        onMouseMove={handleMove}
        onMouseLeave={handleLeave}
        style={{ transformStyle: "preserve-3d" }}
        className="w-full h-full will-change-transform"
      >
        {children}
      </div>
    </div>
  );
}
