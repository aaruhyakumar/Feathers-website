"use client";

import React, { useEffect, useRef } from "react";
import { useMotionContext } from "@/providers/MotionProvider";

interface Spark {
  x: number;
  y: number;
  angle: number;
  startTime: number;
}

/**
 * React Bits-style ClickSpark: draws crisp 8-ray monochrome sparks at click
 * coordinates. Runs rAF strictly on-demand while sparks are active and stops
 * completely when idle.
 */
export function ClickSpark() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sparksRef = useRef<Spark[]>([]);
  const rafIdRef = useRef<number | null>(null);
  const { reducedMotion, lowPerf } = useMotionContext();

  useEffect(() => {
    if (reducedMotion || lowPerf) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const resize = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = window.innerWidth * dpr;
      canvas.height = window.innerHeight * dpr;
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const duration = 340;
    const maxRadius = 26;
    const sparkLen = 9;

    const render = (now: number) => {
      ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
      sparksRef.current = sparksRef.current.filter((spark) => {
        const elapsed = now - spark.startTime;
        if (elapsed >= duration) return false;
        const t = elapsed / duration;
        const eased = 1 - Math.pow(1 - t, 3);
        const dist = eased * maxRadius;
        const len = sparkLen * (1 - eased);
        const x1 = spark.x + Math.cos(spark.angle) * dist;
        const y1 = spark.y + Math.sin(spark.angle) * dist;
        const x2 = spark.x + Math.cos(spark.angle) * (dist + len);
        const y2 = spark.y + Math.sin(spark.angle) * (dist + len);

        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        return true;
      });

      if (sparksRef.current.length > 0) {
        rafIdRef.current = requestAnimationFrame(render);
      } else {
        ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);
        rafIdRef.current = null;
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.button !== 0) return;
      const now = performance.now();
      const count = 8;
      for (let i = 0; i < count; i++) {
        sparksRef.current.push({
          x: e.clientX,
          y: e.clientY,
          angle: (Math.PI * 2 * i) / count,
          startTime: now,
        });
      }
      if (rafIdRef.current === null) {
        rafIdRef.current = requestAnimationFrame(render);
      }
    };
    window.addEventListener("pointerdown", onPointerDown, { passive: true });

    return () => {
      if (rafIdRef.current !== null) {
        cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointerdown", onPointerDown);
    };
  }, [lowPerf, reducedMotion]);

  if (reducedMotion || lowPerf) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 pointer-events-none z-[9998]"
      style={{ mixBlendMode: "difference" }}
    />
  );
}
