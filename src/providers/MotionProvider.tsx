"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import Lenis from "lenis";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { Flip } from "gsap/Flip";
import { Draggable } from "gsap/Draggable";
import { InertiaPlugin } from "gsap/InertiaPlugin";
import { SplitText } from "gsap/SplitText";
import { BASE_PATH, MOTION } from "@/config/site";

if (typeof window !== "undefined") {
  gsap.registerPlugin(
    ScrollTrigger,
    Flip,
    Draggable,
    InertiaPlugin,
    SplitText
  );
}

export type TransitionPhase = "idle" | "entering" | "holding" | "exiting";

export interface BagItemInput {
  slug: string;
  name: string;
  brand: string;
  price: number;
  image: string;
  size: string;
  colour: string;
  quantity: number;
}

interface MotionContextValue {
  scrollTo: (target: string | number | HTMLElement, immediate?: boolean) => void;
  reducedMotion: boolean;
  lowPerf: boolean;
  preloaderDone: boolean;
  setPreloaderDone: (done: boolean) => void;
  headerTheme: "light" | "dark";
  headerVisible: boolean;
  setHeaderForceVisible: (force: boolean) => void;
  scrollProgress: number;
  transitionPhase: TransitionPhase;
  navigateWithTransition: (href: string) => void;
  refreshThemeTriggers: () => void;
  cartCount: number;
  bagItems: BagItemInput[];
  addToBag: (item: BagItemInput) => void;
  wishlistCount: number;
}

const MotionContext = createContext<MotionContextValue | null>(null);

export function useMotionContext() {
  const ctx = useContext(MotionContext);
  if (!ctx) {
    throw new Error("useMotionContext must be used inside MotionProvider");
  }
  return ctx;
}

function PathnameWatcher({
  onPathChange,
}: {
  onPathChange: (pathname: string) => void;
}) {
  const pathname = usePathname();
  useEffect(() => {
    onPathChange(pathname);
  }, [pathname, onPathChange]);
  return null;
}

export function MotionProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();

  const lenisRef = useRef<Lenis | null>(null);
  const [reducedMotion, setReducedMotion] = useState(false);
  const [lowPerf, setLowPerf] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [headerTheme, setHeaderTheme] = useState<"light" | "dark">("light");
  const [headerVisible, setHeaderVisible] = useState(true);
  const [headerForceVisible, setHeaderForceVisible] = useState(false);
  const [scrollProgress, setScrollProgress] = useState(0);
  const [transitionPhase, setTransitionPhase] =
    useState<TransitionPhase>("idle");
  const transitionPhaseRef = useRef<TransitionPhase>("idle");
  const [bagItems, setBagItems] = useState<BagItemInput[]>([]);
  const [wishlistCount] = useState(0);

  const cartCount = bagItems.reduce((sum, item) => sum + item.quantity, 0);

  const addToBag = useCallback((incoming: BagItemInput) => {
    setBagItems((prev) => {
      const idx = prev.findIndex(
        (x) =>
          x.slug === incoming.slug &&
          x.size === incoming.size &&
          x.colour === incoming.colour
      );
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = {
          ...next[idx],
          quantity: next[idx].quantity + incoming.quantity,
        };
        return next;
      }
      return [...prev, incoming];
    });
  }, []);

  const updateTransitionPhase = useCallback((next: TransitionPhase) => {
    transitionPhaseRef.current = next;
    setTransitionPhase(next);
  }, []);

  const lastScrollYRef = useRef(0);
  const pendingHrefRef = useRef<string | null>(null);
  const themeTriggersRef = useRef<ScrollTrigger[]>([]);

  // Reduced motion listener
  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReducedMotion(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  // Performance monitor: sample first 60 frames; if avg > 18ms drop blur & shorten reveals
  useEffect(() => {
    let rafId = 0;
    let frames = 0;
    let prev = performance.now();
    const deltas: number[] = [];

    const tick = (now: number) => {
      const dt = now - prev;
      prev = now;
      // Ignore initial setup spike on frame 0
      if (frames > 2) {
        deltas.push(dt);
      }
      frames += 1;
      if (frames < MOTION.performance.sampleFrames) {
        rafId = requestAnimationFrame(tick);
      } else if (deltas.length > 0) {
        const avg = deltas.reduce((acc, v) => acc + v, 0) / deltas.length;
        if (avg > MOTION.performance.maxAvgFrameMs) {
          setLowPerf(true);
          document.documentElement.dataset.perf = "low";
        }
      }
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Single scroll source: Lenis wired into the GSAP ticker
  useEffect(() => {
    const lenis = new Lenis({
      lerp: reducedMotion ? 1 : MOTION.lenis.lerp,
      smoothWheel: !reducedMotion,
    });

    lenisRef.current = lenis;

    const onScroll = ({
      scroll,
      limit,
    }: {
      scroll: number;
      limit: number;
    }) => {
      ScrollTrigger.update();
      const max = Math.max(1, limit);
      setScrollProgress(Math.min(1, Math.max(0, scroll / max)));

      const prevY = lastScrollYRef.current;
      const delta = scroll - prevY;
      lastScrollYRef.current = scroll;

      if (scroll <= 48) {
        setHeaderVisible(true);
      } else if (delta > 6) {
        setHeaderVisible(false);
      } else if (delta < -6) {
        setHeaderVisible(true);
      }
    };

    lenis.on("scroll", onScroll);

    const updateTicker = (time: number) => {
      lenis.raf(time * 1000);
    };

    gsap.ticker.add(updateTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      gsap.ticker.remove(updateTicker);
      lenis.off("scroll", onScroll);
      lenis.destroy();
      lenisRef.current = null;
    };
  }, [reducedMotion]);

  // Pause Lenis while preloader is active
  useEffect(() => {
    const lenis = lenisRef.current;
    if (!lenis) return;
    if (!preloaderDone) {
      lenis.stop();
    } else {
      lenis.start();
      ScrollTrigger.refresh();
    }
  }, [preloaderDone]);

  // ScrollTrigger-driven header & progress theme inversion over [data-theme="dark"] sections
  const refreshThemeTriggers = useCallback(() => {
    themeTriggersRef.current.forEach((st) => st.kill());
    themeTriggersRef.current = [];

    const darkSections = Array.from(
      document.querySelectorAll<HTMLElement>('[data-theme="dark"]')
    );

    const syncInitial = () => {
      const y = 40;
      const isOverDark = darkSections.some((el) => {
        const rect = el.getBoundingClientRect();
        return rect.top <= y && rect.bottom >= y;
      });
      setHeaderTheme(isOverDark ? "dark" : "light");
    };

    darkSections.forEach((el) => {
      const st = ScrollTrigger.create({
        trigger: el,
        start: "top 40px",
        end: "bottom 40px",
        onEnter: () => setHeaderTheme("dark"),
        onEnterBack: () => setHeaderTheme("dark"),
        onLeave: () => syncInitial(),
        onLeaveBack: () => syncInitial(),
      });
      themeTriggersRef.current.push(st);
    });

    ScrollTrigger.refresh();
    syncInitial();
  }, []);

  const scrollTo = useCallback(
    (target: string | number | HTMLElement, immediate = false) => {
      if (lenisRef.current) {
        lenisRef.current.scrollTo(target, {
          immediate: immediate || reducedMotion,
        });
      } else if (typeof target === "number") {
        window.scrollTo(0, target);
      }
    },
    [reducedMotion]
  );

  const handlePathChange = useCallback(
    (nextPathname: string) => {
      void nextPathname;
      const timer = window.setTimeout(() => {
        refreshThemeTriggers();
      }, 120);

      if (
        transitionPhaseRef.current === "holding" ||
        transitionPhaseRef.current === "entering"
      ) {
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: true });
        } else {
          window.scrollTo(0, 0);
        }
        const exitMs = reducedMotion
          ? 40
          : MOTION.durations.pageTransitionHalf * 1000;
        const exitTimer = window.setTimeout(() => {
          updateTransitionPhase("exiting");
          window.setTimeout(() => {
            updateTransitionPhase("idle");
            refreshThemeTriggers();
          }, exitMs);
        }, 0);
        return () => {
          window.clearTimeout(timer);
          window.clearTimeout(exitTimer);
        };
      }

      return () => window.clearTimeout(timer);
    },
    [reducedMotion, refreshThemeTriggers, updateTransitionPhase]
  );

  const navigateWithTransition = useCallback(
    (href: string) => {
      if (!href) return;

      // In-page hash navigation
      if (href.startsWith("#")) {
        const target = document.querySelector<HTMLElement>(href);
        if (target && lenisRef.current) {
          lenisRef.current.scrollTo(target, { immediate: reducedMotion });
        }
        return;
      }

      const currentPath =
        BASE_PATH && window.location.pathname.startsWith(BASE_PATH)
          ? window.location.pathname.slice(BASE_PATH.length) || "/"
          : window.location.pathname;

      if (href === currentPath) {
        if (lenisRef.current) {
          lenisRef.current.scrollTo(0, { immediate: reducedMotion });
        }
        return;
      }

      if (reducedMotion) {
        router.push(href);
        return;
      }

      if (transitionPhaseRef.current !== "idle") return;
      pendingHrefRef.current = href;
      updateTransitionPhase("entering");

      const halfMs = MOTION.durations.pageTransitionHalf * 1000;
      window.setTimeout(() => {
        updateTransitionPhase("holding");
        router.push(pendingHrefRef.current || href);
      }, halfMs);
    },
    [reducedMotion, router, updateTransitionPhase]
  );

  return (
    <MotionContext.Provider
      value={{
        scrollTo,
        reducedMotion,
        lowPerf,
        preloaderDone,
        setPreloaderDone,
        headerTheme,
        headerVisible: headerVisible || headerForceVisible,
        setHeaderForceVisible,
        scrollProgress,
        transitionPhase,
        navigateWithTransition,
        refreshThemeTriggers,
        cartCount,
        bagItems,
        addToBag,
        wishlistCount,
      }}
    >
      <Suspense fallback={null}>
        <PathnameWatcher onPathChange={handlePathChange} />
      </Suspense>
      {children}
    </MotionContext.Provider>
  );
}
