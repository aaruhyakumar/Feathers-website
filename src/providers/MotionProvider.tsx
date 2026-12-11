"use client";

import React, {
  Suspense,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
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
  sku?: string;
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
  subscribeScrollProgress: (listener: (progress: number) => void) => () => void;
  transitionPhase: TransitionPhase;
  navigateWithTransition: (href: string) => void;
  refreshThemeTriggers: () => void;
  cartCount: number;
  bagItems: BagItemInput[];
  addToBag: (item: BagItemInput) => void;
  updateBagQuantity: (index: number, quantity: number) => void;
  removeFromBag: (index: number) => void;
  clearBag: () => void;
  wishlistCount: number;
  wishlistSlugs: string[];
  toggleWishlist: (slug: string) => void;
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
  const progressListenersRef = useRef<Set<(p: number) => void>>(new Set());
  const headerVisibleRef = useRef(true);

  const [reducedMotion, setReducedMotion] = useState(false);
  const [lowPerf, setLowPerf] = useState(false);
  const [preloaderDone, setPreloaderDone] = useState(false);
  const [headerTheme, setHeaderTheme] = useState<"light" | "dark">("light");
  const [headerVisible, setHeaderVisible] = useState(true);
  const [headerForceVisible, setHeaderForceVisible] = useState(false);
  const [transitionPhase, setTransitionPhase] =
    useState<TransitionPhase>("idle");
  const transitionPhaseRef = useRef<TransitionPhase>("idle");
  const [bagItems, setBagItems] = useState<BagItemInput[]>([]);
  const bagHydratedRef = useRef(false);
  const [wishlistSlugs, setWishlistSlugs] = useState<string[]>([]);
  const wishlistHydratedRef = useRef(false);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("feathers_bag_v1");
      if (saved) {
        const parsed = JSON.parse(saved) as BagItemInput[];
        if (Array.isArray(parsed) && parsed.length > 0) {
          requestAnimationFrame(() => setBagItems(parsed));
        }
      }
      const savedWish = window.localStorage.getItem("feathers_wishlist_v1");
      if (savedWish) {
        const parsedWish = JSON.parse(savedWish) as string[];
        if (Array.isArray(parsedWish) && parsedWish.length > 0) {
          requestAnimationFrame(() => setWishlistSlugs(parsedWish));
        }
      }
    } catch {
      // Ignore invalid localStorage payload
    } finally {
      bagHydratedRef.current = true;
      wishlistHydratedRef.current = true;
    }
  }, []);

  useEffect(() => {
    if (!bagHydratedRef.current) return;
    try {
      window.localStorage.setItem("feathers_bag_v1", JSON.stringify(bagItems));
    } catch {
      // Ignore storage quota errors
    }
  }, [bagItems]);

  useEffect(() => {
    if (!wishlistHydratedRef.current) return;
    try {
      window.localStorage.setItem(
        "feathers_wishlist_v1",
        JSON.stringify(wishlistSlugs)
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [wishlistSlugs]);

  const wishlistCount = wishlistSlugs.length;

  const toggleWishlist = useCallback((slug: string) => {
    setWishlistSlugs((prev) =>
      prev.includes(slug) ? prev.filter((s) => s !== slug) : [...prev, slug]
    );
  }, []);

  const cartCount = useMemo(
    () => bagItems.reduce((sum, item) => sum + item.quantity, 0),
    [bagItems]
  );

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
          sku: incoming.sku ?? next[idx].sku,
          quantity: next[idx].quantity + incoming.quantity,
        };
        return next;
      }
      return [...prev, incoming];
    });
  }, []);

  const updateBagQuantity = useCallback((index: number, quantity: number) => {
    setBagItems((prev) => {
      if (index < 0 || index >= prev.length) return prev;
      if (quantity <= 0) return prev.filter((_, i) => i !== index);
      const next = [...prev];
      next[index] = { ...next[index], quantity };
      return next;
    });
  }, []);

  const removeFromBag = useCallback((index: number) => {
    setBagItems((prev) => prev.filter((_, i) => i !== index));
  }, []);

  const clearBag = useCallback(() => {
    setBagItems([]);
  }, []);

  const updateTransitionPhase = useCallback((next: TransitionPhase) => {
    transitionPhaseRef.current = next;
    setTransitionPhase(next);
  }, []);

  const subscribeScrollProgress = useCallback(
    (listener: (progress: number) => void) => {
      progressListenersRef.current.add(listener);
      return () => {
        progressListenersRef.current.delete(listener);
      };
    },
    []
  );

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

  // Early low-end hardware guard + post-preloader frame-time profiler
  useEffect(() => {
    const nav = navigator as Navigator & { deviceMemory?: number };
    const lowCores =
      typeof nav.hardwareConcurrency === "number" && nav.hardwareConcurrency <= 4;
    const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory <= 4;
    if (lowCores || lowMem) {
      const raf = requestAnimationFrame(() => {
        setLowPerf(true);
        document.documentElement.dataset.perf = "low";
      });
      return () => cancelAnimationFrame(raf);
    }

    if (!preloaderDone) return;

    let rafId = 0;
    let frames = 0;
    let prev = performance.now();
    const deltas: number[] = [];

    const startTimer = window.setTimeout(() => {
      prev = performance.now();
      const tick = (now: number) => {
        const dt = now - prev;
        prev = now;
        if (frames > 4) {
          deltas.push(dt);
        }
        frames += 1;
        if (frames < MOTION.performance.sampleFrames) {
          rafId = requestAnimationFrame(tick);
        } else if (deltas.length > 0) {
          const sorted = [...deltas].sort((a, b) => a - b);
          const median = sorted[Math.floor(sorted.length / 2)];
          if (median > MOTION.performance.maxAvgFrameMs) {
            setLowPerf(true);
            document.documentElement.dataset.perf = "low";
          }
        }
      };
      rafId = requestAnimationFrame(tick);
    }, 600);

    return () => {
      window.clearTimeout(startTimer);
      cancelAnimationFrame(rafId);
    };
  }, [preloaderDone]);

  // Single scroll source: Lenis wired into the GSAP ticker (ZERO React re-renders per scroll frame)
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
      const progress = Math.min(1, Math.max(0, scroll / max));
      progressListenersRef.current.forEach((cb) => cb(progress));

      const prevY = lastScrollYRef.current;
      const delta = scroll - prevY;
      lastScrollYRef.current = scroll;

      if (scroll <= 48) {
        if (!headerVisibleRef.current) {
          headerVisibleRef.current = true;
          setHeaderVisible(true);
        }
      } else if (delta > 6) {
        if (headerVisibleRef.current) {
          headerVisibleRef.current = false;
          setHeaderVisible(false);
        }
      } else if (delta < -6) {
        if (!headerVisibleRef.current) {
          headerVisibleRef.current = true;
          setHeaderVisible(true);
        }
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
      }, 140);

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

  const contextValue = useMemo<MotionContextValue>(
    () => ({
      scrollTo,
      reducedMotion,
      lowPerf,
      preloaderDone,
      setPreloaderDone,
      headerTheme,
      headerVisible: headerVisible || headerForceVisible,
      setHeaderForceVisible,
      subscribeScrollProgress,
      transitionPhase,
      navigateWithTransition,
      refreshThemeTriggers,
      cartCount,
      bagItems,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
      wishlistCount,
      wishlistSlugs,
      toggleWishlist,
    }),
    [
      scrollTo,
      reducedMotion,
      lowPerf,
      preloaderDone,
      headerTheme,
      headerVisible,
      headerForceVisible,
      subscribeScrollProgress,
      transitionPhase,
      navigateWithTransition,
      refreshThemeTriggers,
      cartCount,
      bagItems,
      addToBag,
      updateBagQuantity,
      removeFromBag,
      clearBag,
      wishlistCount,
      wishlistSlugs,
      toggleWishlist,
    ]
  );

  return (
    <MotionContext.Provider value={contextValue}>
      <Suspense fallback={null}>
        <PathnameWatcher onPathChange={handlePathChange} />
      </Suspense>
      {children}
    </MotionContext.Provider>
  );
}
