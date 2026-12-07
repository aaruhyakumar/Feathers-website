"use client";

import React from "react";
import { MOTION } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";

export function PageTransition() {
  const { transitionPhase } = useMotionContext();

  if (transitionPhase === "idle") return null;

  const isEntering = transitionPhase === "entering";
  const isHolding = transitionPhase === "holding";
  const isExiting = transitionPhase === "exiting";

  const transformValue = isEntering || isHolding ? "translateY(0%)" : "translateY(-100%)";

  return (
    <div
      aria-hidden="true"
      className="fixed inset-0 z-[95] bg-black text-white flex items-center justify-center pointer-events-none"
      style={{
        transform: transformValue,
        animation: isEntering
          ? `feathersPanelRise ${MOTION.durations.pageTransitionHalf * 1000}ms ${MOTION.easeCss} forwards`
          : isExiting
          ? `feathersPanelExit ${MOTION.durations.pageTransitionHalf * 1000}ms ${MOTION.easeCss} forwards`
          : undefined,
      }}
    >
      <span
        className="type-display text-white select-none"
        style={{
          fontSize: "clamp(36px, 5vw, 84px)",
          opacity: isHolding || isEntering ? 1 : 0,
          transition: `opacity 150ms ${MOTION.easeCss}`,
        }}
      >
        FEATHERS
      </span>

      <style jsx>{`
        @keyframes feathersPanelRise {
          from {
            transform: translateY(100%);
          }
          to {
            transform: translateY(0%);
          }
        }
        @keyframes feathersPanelExit {
          from {
            transform: translateY(0%);
          }
          to {
            transform: translateY(-100%);
          }
        }
      `}</style>
    </div>
  );
}
