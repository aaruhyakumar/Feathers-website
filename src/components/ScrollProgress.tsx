"use client";

import React, { useEffect, useRef } from "react";
import { useMotionContext } from "@/providers/MotionProvider";

export function ScrollProgress() {
  const { subscribeScrollProgress, headerTheme } = useMotionContext();
  const barRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    return subscribeScrollProgress((progress) => {
      if (barRef.current) {
        barRef.current.style.transform = `scaleX(${progress})`;
      }
    });
  }, [subscribeScrollProgress]);

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2px] z-[75] pointer-events-none"
    >
      <div
        ref={barRef}
        className={`h-full w-full origin-left will-change-transform ${
          headerTheme === "dark" ? "bg-white" : "bg-black"
        }`}
        style={{
          transform: "scaleX(0)",
          transition: "background-color 300ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
    </div>
  );
}
