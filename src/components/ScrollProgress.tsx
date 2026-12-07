"use client";

import React from "react";
import { useMotionContext } from "@/providers/MotionProvider";

export function ScrollProgress() {
  const { scrollProgress, headerTheme } = useMotionContext();

  return (
    <div
      aria-hidden="true"
      className="fixed top-0 left-0 right-0 h-[2px] z-[75] pointer-events-none"
    >
      <div
        className={`h-full w-full origin-left ${
          headerTheme === "dark" ? "bg-white" : "bg-black"
        }`}
        style={{
          transform: `scaleX(${scrollProgress})`,
          transition: "background-color 300ms cubic-bezier(0.22, 1, 0.36, 1)",
        }}
      />
    </div>
  );
}
