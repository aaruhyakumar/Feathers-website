"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useMotionContext } from "@/providers/MotionProvider";

const GLYPHS = "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·/";

interface DecryptedTextProps {
  text: string;
  className?: string;
  animateOn?: "view" | "hover";
}

/**
 * React Bits-style DecryptedText: mono character decode animation on scroll into
 * view or pointer hover, giving technical labels tactile precision.
 */
export function DecryptedText({
  text,
  className = "",
  animateOn = "hover",
}: DecryptedTextProps) {
  const { reducedMotion } = useMotionContext();
  const [scrambled, setScrambled] = useState<string | null>(null);
  const elRef = useRef<HTMLSpanElement | null>(null);
  const timerRef = useRef<number | null>(null);
  const hasRunViewRef = useRef(false);

  const scramble = useCallback(() => {
    if (reducedMotion) return;
    if (timerRef.current) window.clearInterval(timerRef.current);
    let iteration = 0;
    const total = text.length;

    timerRef.current = window.setInterval(() => {
      iteration += 0.65;
      const next = text
        .split("")
        .map((ch, idx) => {
          if (ch === " " || ch === "·" || ch === "—") return ch;
          if (idx < iteration) return text[idx];
          return GLYPHS[Math.floor(Math.random() * GLYPHS.length)];
        })
        .join("");
      setScrambled(next);
      if (iteration >= total) {
        if (timerRef.current) window.clearInterval(timerRef.current);
        setScrambled(null);
      }
    }, 24);
  }, [reducedMotion, text]);

  useEffect(() => {
    if (animateOn !== "view" || reducedMotion || !elRef.current) return;
    const el = elRef.current;
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting && !hasRunViewRef.current) {
          hasRunViewRef.current = true;
          scramble();
        }
      },
      { threshold: 0.4 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [animateOn, reducedMotion, scramble]);

  useEffect(() => {
    return () => {
      if (timerRef.current) window.clearInterval(timerRef.current);
    };
  }, []);

  return (
    <span
      ref={elRef}
      onMouseEnter={animateOn === "hover" ? scramble : undefined}
      className={className}
    >
      {scrambled ?? text}
    </span>
  );
}
