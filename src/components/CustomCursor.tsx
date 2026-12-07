"use client";

import React, { useEffect, useRef, useState } from "react";
import { MOTION } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";

type CursorMode = "default" | "view" | "drag";

export function CustomCursor() {
  const { reducedMotion } = useMotionContext();
  const [enabled, setEnabled] = useState(false);
  const [visible, setVisible] = useState(false);
  const [mode, setMode] = useState<CursorMode>("default");

  const dotRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<HTMLDivElement | null>(null);

  const mouseRef = useRef({ x: -200, y: -200 });
  const ringPosRef = useRef({ x: -200, y: -200 });
  const modeRef = useRef<CursorMode>("default");

  useEffect(() => {
    const isFinePointer = window.matchMedia("(pointer: fine)").matches;
    const isTouchOnly =
      "ontouchstart" in window && navigator.maxTouchPoints > 0 && !isFinePointer;

    if (!isFinePointer || isTouchOnly) {
      document.documentElement.classList.remove("has-custom-cursor");
      return;
    }

    document.documentElement.classList.add("has-custom-cursor");
    const initRaf = requestAnimationFrame(() => setEnabled(true));

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType === "touch") {
        setVisible(false);
        return;
      }
      mouseRef.current.x = e.clientX;
      mouseRef.current.y = e.clientY;
      setVisible(true);

      const target = e.target as HTMLElement | null;
      const cursorZone = target?.closest<HTMLElement>("[data-cursor]");
      const attr = cursorZone?.dataset.cursor;
      const nextMode: CursorMode =
        attr === "view" ? "view" : attr === "drag" ? "drag" : "default";
      if (nextMode !== modeRef.current) {
        modeRef.current = nextMode;
        setMode(nextMode);
      }
    };

    const onPointerLeave = () => setVisible(false);
    const onTouchStart = () => {
      setEnabled(false);
      setVisible(false);
      document.documentElement.classList.remove("has-custom-cursor");
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("mouseleave", onPointerLeave);
    window.addEventListener("touchstart", onTouchStart, { passive: true });

    let rafId = 0;
    const lerpFactor = reducedMotion ? 1 : MOTION.cursor.lerp;

    const loop = () => {
      const mx = mouseRef.current.x;
      const my = mouseRef.current.y;

      ringPosRef.current.x += (mx - ringPosRef.current.x) * lerpFactor;
      ringPosRef.current.y += (my - ringPosRef.current.y) * lerpFactor;

      if (dotRef.current) {
        dotRef.current.style.transform = `translate3d(${mx}px, ${my}px, 0) translate(-50%, -50%)`;
      }
      if (ringRef.current) {
        ringRef.current.style.transform = `translate3d(${ringPosRef.current.x}px, ${ringPosRef.current.y}px, 0) translate(-50%, -50%)`;
      }

      rafId = requestAnimationFrame(loop);
    };
    rafId = requestAnimationFrame(loop);

    return () => {
      cancelAnimationFrame(initRaf);
      cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("mouseleave", onPointerLeave);
      window.removeEventListener("touchstart", onTouchStart);
      document.documentElement.classList.remove("has-custom-cursor");
    };
  }, [reducedMotion]);

  if (!enabled) return null;

  const isExpanded = mode !== "default";
  const ringDiameter = isExpanded
    ? MOTION.cursor.activeRingSize
    : MOTION.cursor.ringSize;

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[9999]"
      style={{
        mixBlendMode: "difference",
        opacity: visible ? 1 : 0,
      }}
    >
      {/* 12px solid dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 rounded-full bg-white"
        style={{
          width: isExpanded ? 0 : MOTION.cursor.dotSize,
          height: isExpanded ? 0 : MOTION.cursor.dotSize,
          transition: `width 250ms ${MOTION.easeCss}, height 250ms ${MOTION.easeCss}`,
        }}
      />

      {/* 40px -> 72px ring */}
      <div
        ref={ringRef}
        className="fixed top-0 left-0 rounded-full border border-white flex items-center justify-center"
        style={{
          width: ringDiameter,
          height: ringDiameter,
          backgroundColor: isExpanded ? "#ffffff" : "transparent",
          color: "#000000",
          transition: `width 280ms ${MOTION.easeCss}, height 280ms ${MOTION.easeCss}, background-color 280ms ${MOTION.easeCss}`,
        }}
      >
        {isExpanded && (
          <span className="type-label text-black select-none">
            {mode === "view" ? "View" : "Drag"}
          </span>
        )}
      </div>
    </div>
  );
}
