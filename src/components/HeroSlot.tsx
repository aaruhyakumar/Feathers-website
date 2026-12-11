"use client";

import React, { useEffect, useRef } from "react";
import { HERO_CONFIG, assetUrl } from "@/config/site";
import { useMotionContext } from "@/providers/MotionProvider";

const ROWS = 4;
const COLS = 16;
const BLOCK_MS = 560;
const STAGGER_MS = 22;
const HOLD_MS = 240;
const PAUSE_MS = 2200;
const BLOCK_COLOR = "#000000";

const SCENES = [
  {
    bg: "#ffffff",
    fg: "#000000",
    gridClass: "studio-grid-light",
    kicker: "01 · COURT PRECISION",
    lines: ["FEATHERS", "BADMINTON"],
    sub: "Tournament-spec racquets, footwear, and court essentials.",
    image: "/hero/scene-1.jpg",
    imageAlt: "Carbon-fiber badminton racquet and goose-feather shuttlecock",
    blendMode: "multiply" as const,
    imageFilter: "contrast(1.06) brightness(1.02)",
  },
  {
    bg: "#000000",
    fg: "#ffffff",
    gridClass: "studio-grid-dark",
    kicker: "02 · CARBON ENGINEERING",
    lines: ["BUILT FOR", "EVERY RALLY"],
    sub: "Engineered for whip-fast defense and explosive court speed.",
    image: "/hero/scene-2.jpg",
    imageAlt: "Rim-lit matte black woven carbon-fiber racquet and shuttlecock",
    blendMode: "screen" as const,
    imageFilter: "contrast(1.08) brightness(1.04)",
  },
  {
    bg: "#ffffff",
    fg: "#000000",
    gridClass: "studio-grid-light",
    kicker: "03 · PRO ARCHIVE",
    lines: ["PRECISION", "COURT GEAR"],
    sub: "Yonex Astrox, Power Cushion footwear, and match-day kit.",
    image: "/hero/scene-3.jpg",
    imageAlt: "Pro court shoe, carbon racquet, and feather shuttlecocks",
    blendMode: "multiply" as const,
    imageFilter: "contrast(1.06) brightness(1.02)",
  },
] as const;

const EDGE_FEATHER_MASK =
  "radial-gradient(ellipse 84% 82% at 50% 50%, #000000 58%, transparent 100%)";

function eio3(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function HeroSlot() {
  const rootRef = useRef<HTMLElement | null>(null);
  const gridRef = useRef<HTMLDivElement | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const gridTexRef = useRef<HTMLDivElement | null>(null);
  const kickerRef = useRef<HTMLSpanElement | null>(null);
  const l1Ref = useRef<HTMLSpanElement | null>(null);
  const l2Ref = useRef<HTMLSpanElement | null>(null);
  const subRef = useRef<HTMLParagraphElement | null>(null);
  const imgRefs = useRef<(HTMLImageElement | null)[]>([]);
  const rafRef = useRef(0);

  const { reducedMotion, preloaderDone } = useMotionContext();

  useEffect(() => {
    const root = rootRef.current;
    const grid = gridRef.current;
    const scene = sceneRef.current;
    if (!root || !grid || !scene) return;

    type Row = HTMLDivElement[];
    let blocks: Row[] = [];
    let resizeTimer: ReturnType<typeof setTimeout> | undefined;

    function applyScene(i: number) {
      const s = SCENES[i];
      if (!scene) return;
      scene.style.backgroundColor = s.bg;
      scene.style.color = s.fg;
      if (gridTexRef.current) {
        gridTexRef.current.className = `absolute inset-0 pointer-events-none ${s.gridClass}`;
      }
      if (kickerRef.current) kickerRef.current.textContent = s.kicker;
      if (l1Ref.current) l1Ref.current.textContent = s.lines[0];
      if (l2Ref.current) l2Ref.current.textContent = s.lines[1];
      if (subRef.current) subRef.current.textContent = s.sub;
      imgRefs.current.forEach((img, idx) => {
        if (!img) return;
        img.style.opacity = idx === i ? "1" : "0";
      });
    }

    function buildGrid() {
      if (!root || !grid) return;
      grid.innerHTML = "";
      blocks = [];
      const bw = root.offsetWidth / COLS;
      const bh = root.offsetHeight / ROWS;
      for (let r = 0; r < ROWS; r++) {
        blocks[r] = [];
        for (let c = 0; c < COLS; c++) {
          const d = document.createElement("div");
          const origin = r % 2 === 0 ? "left" : "right";
          d.style.cssText = [
            "position:absolute",
            `width:${(bw + 1).toFixed(1)}px`,
            `height:${(bh + 1).toFixed(1)}px`,
            `left:${(c * bw).toFixed(1)}px`,
            `top:${(r * bh).toFixed(1)}px`,
            `background:${BLOCK_COLOR}`,
            `transform-origin:${origin} center`,
            "transform:scaleX(0)",
            "will-change:transform",
          ].join(";");
          grid.appendChild(d);
          blocks[r].push(d);
        }
      }
    }

    applyScene(0);

    if (reducedMotion || !preloaderDone) {
      return;
    }

    buildGrid();
    const onResize = () => {
      if (resizeTimer) clearTimeout(resizeTimer);
      resizeTimer = setTimeout(buildGrid, 160);
    };
    window.addEventListener("resize", onResize);

    let alive = true;

    function sweep(dir: "in" | "out"): Promise<void> {
      return new Promise((res) => {
        const t0 = performance.now();
        function tick(now: number) {
          if (!alive) {
            res();
            return;
          }
          const ms = now - t0;
          let done = true;
          for (let r = 0; r < ROWS; r++) {
            const even = r % 2 === 0;
            for (let c = 0; c < COLS; c++) {
              const order = even ? c : COLS - 1 - c;
              const local = Math.max(
                0,
                Math.min(1, (ms - order * STAGGER_MS) / BLOCK_MS)
              );
              const v = dir === "in" ? eio3(local) : 1 - eio3(local);
              if (blocks[r]?.[c]) {
                blocks[r][c].style.transform = `scaleX(${v})`;
              }
              if (local < 1) done = false;
            }
          }
          if (done) res();
          else rafRef.current = requestAnimationFrame(tick);
        }
        rafRef.current = requestAnimationFrame(tick);
      });
    }

    const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));

    let idx = 0;
    (async () => {
      while (alive) {
        await wait(PAUSE_MS);
        if (!alive) break;
        await sweep("in");
        if (!alive) break;
        await wait(HOLD_MS);
        if (!alive) break;
        idx = (idx + 1) % SCENES.length;
        applyScene(idx);
        await wait(HOLD_MS);
        if (!alive) break;
        await sweep("out");
      }
    })();

    return () => {
      alive = false;
      cancelAnimationFrame(rafRef.current);
      if (resizeTimer) clearTimeout(resizeTimer);
      window.removeEventListener("resize", onResize);
    };
  }, [preloaderDone, reducedMotion]);

  return (
    <section
      id={HERO_CONFIG.id}
      ref={rootRef}
      data-theme="light"
      aria-label="Feathers Badminton Hero"
      className="relative w-full h-[100svh] overflow-hidden bg-white text-black"
    >
      {/* Active Scene Layer */}
      <div
        ref={sceneRef}
        className="absolute inset-0"
        style={{ backgroundColor: "#ffffff", color: "#000000" }}
      >
        <div
          ref={gridTexRef}
          aria-hidden="true"
          className="absolute inset-0 pointer-events-none studio-grid-light"
        />

        <div className="relative w-full h-full flex flex-col justify-between pt-[96px] pb-10 site-container">
          {/* Top Registration Row */}
          <div className="relative z-10 flex items-center justify-between pointer-events-none select-none">
            <span aria-hidden="true" className="text-[14px] leading-none font-mono">
              +
            </span>
            <span aria-hidden="true" className="text-[14px] leading-none font-mono">
              +
            </span>
          </div>

          {/* Blended Studio Product Visual Stage (no z-index so mix-blend-mode composites against sceneRef + gridTexRef) */}
          <div
            aria-hidden="true"
            className="pointer-events-none select-none absolute inset-x-[4vw] top-[96px] h-[36vh] md:h-auto md:inset-x-auto md:right-[3vw] md:top-[76px] md:bottom-[124px] md:w-[44vw] md:max-w-[660px] flex items-center justify-center"
          >
            {SCENES.map((s, i) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={s.kicker}
                ref={(el) => {
                  imgRefs.current[i] = el;
                }}
                src={assetUrl(s.image)}
                alt={s.imageAlt}
                decoding="async"
                fetchPriority={i === 0 ? "high" : "auto"}
                className="absolute inset-0 w-full h-full object-contain"
                style={{
                  opacity: i === 0 ? 1 : 0,
                  mixBlendMode: s.blendMode,
                  filter: s.imageFilter,
                  maskImage: EDGE_FEATHER_MASK,
                  WebkitMaskImage: EDGE_FEATHER_MASK,
                }}
              />
            ))}
          </div>

          {/* Bottom-Aligned Monumental Copy */}
          <div className="relative z-10 mt-auto pb-8">
            <span ref={kickerRef} className="type-label block mb-4">
              01 · COURT PRECISION
            </span>
            <h1 className="type-display uppercase">
              <span ref={l1Ref} className="block">
                FEATHERS
              </span>
              <span ref={l2Ref} className="block">
                BADMINTON
              </span>
            </h1>
            <div className="mt-8 flex flex-wrap items-end justify-between gap-6">
              <p ref={subRef} className="type-body max-w-[38ch] opacity-75">
                Tournament-spec racquets, footwear, and court essentials.
              </p>
              <span className="type-label select-none">SCROLL TO EXPLORE</span>
            </div>
          </div>
        </div>
      </div>

      {/* 4x16 Shutter Transition Grid */}
      <div
        ref={gridRef}
        aria-hidden="true"
        className="absolute inset-0 pointer-events-none z-20"
      />
    </section>
  );
}
