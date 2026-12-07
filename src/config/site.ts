/**
 * Central configuration for FEATHERS BADMINTON.
 * Every duration, easing, distance, layout token, and scroll progress range lives here.
 */

export const BASE_PATH = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export function assetUrl(path: string): string {
  if (!path) return "";
  if (
    path.startsWith("http://") ||
    path.startsWith("https://") ||
    path.startsWith("data:")
  ) {
    return path;
  }
  const normalized = path.startsWith("/") ? path : `/${path}`;
  if (BASE_PATH && normalized.startsWith(`${BASE_PATH}/`)) {
    return normalized;
  }
  return `${BASE_PATH}${normalized}`;
}

export const SITE = {
  name: "FEATHERS",
  fullName: "FEATHERS BADMINTON",
  tagline: "Precision badminton equipment.",
  currency: "INR",
  currencySymbol: "₹",
  freeShippingThreshold: 4999,
} as const;

export const LAYOUT = {
  maxWidthPx: 1440,
  sidePadding: "4vw",
  columns: 12,
  gutterPx: 24,
  cardRadiusPx: 28,
  buttonRadiusPx: 999,
  sectionPaddingY: "clamp(96px, 12vw, 200px)",
} as const;

export const HERO_CONFIG = {
  id: "hero",
  /** Configurable pin length in viewport height units (450vh = 4.5 * innerHeight) */
  pinLengthVh: 450,
} as const;

export const MOTION = {
  easeCss: "cubic-bezier(0.22, 1, 0.36, 1)",
  easeMotion: [0.22, 1, 0.36, 1] as const,
  gsap: {
    easeOut: "expo.out",
    easeInOut: "power3.inOut",
    railDrop: "back.out(1.4)",
    swayReturn: "elastic.out(1, 0.5)",
  },
  lenis: {
    lerp: 0.08,
  },
  scrollTrigger: {
    scrub: 1.2,
    accessoriesScrub: 1.0,
  },
  durations: {
    micro: 0.3,
    headerToggle: 0.3,
    megaMenu: 0.4,
    underlineDraw: 0.3,
    reveal: 1.0,
    sectionChange: 1.0,
    pageTransitionHalf: 0.35,
    pageTransitionTotal: 0.7,
    preloaderStroke: 0.9,
    preloaderMin: 1.6,
    preloaderWipe: 0.9,
    bentoInvert: 0.35,
    bentoPhotoScale: 0.6,
    railIntroDraw: 0.8,
    railFlip: 0.7,
    railFocusSlide: 0.8,
    railSwayReturn: 0.9,
    railDetailsPanel: 0.5,
    railBgFlip: 0.9,
    railFilterFlip: 0.7,
    editorialOverlay: 0.4,
    quizRecommendation: 0.5,
    bestSellerCrossfade: 0.3,
    courtSvgDraw: 1.4,
    serviceIconDraw: 0.5,
    cartDrawer: 0.5,
  },
  staggers: {
    textLine: 0.08,
    bentoCard: 0.08,
    railItem: 0.07,
    bestSeller: 0.06,
  },
  distances: {
    textRevealYPercent: 110,
    bentoRiseY: 40,
    railDropY: -60,
    railFocusScale: 1.35,
    railNeighbourOffsetVw: 22,
    railNeighbourBlurPx: 6,
    railNeighbourScale: 0.92,
    bestSellerLiftY: -6,
    accessoryHoverLiftY: -8,
    accessoriesTravelVw: 300,
    accessoriesLineSagPx: 24,
  },
  sway: {
    railIdleDeg: 1.2,
    railIdlePeriodSec: 5.0,
    railDragMultiplier: 0.015,
    railDragClampDeg: 6.0,
    accessoriesIdleDeg: 1.5,
    accessoriesHoverDeg: 3.0,
    accessoriesPeriodSec: 4.5,
  },
  cursor: {
    dotSize: 12,
    ringSize: 40,
    activeRingSize: 72,
    lerp: 0.15,
  },
  performance: {
    sampleFrames: 60,
    maxAvgFrameMs: 18,
  },
  anatomy: {
    pinLengthVh: 500,
    ranges: {
      assembled: [0, 0.1],
      separate: [0.1, 0.4],
      carbonShaft: [0.15, 0.3],
      isometricHead: [0.3, 0.45],
      balancedGripHold: [0.45, 0.6],
      reassemble: [0.6, 0.92],
      settle: [0.92, 1.0],
    },
    labelFadeSpan: 0.12,
    cameraScale: [1.0, 1.1] as const,
  },
} as const;

export interface MegaMenuLink {
  label: string;
  href: string;
}

export interface MegaMenuGroup {
  heading: string;
  links: MegaMenuLink[];
}

export interface MegaMenuConfig {
  key: "racquets" | "shoes" | "bags";
  label: string;
  href: string;
  groups: MegaMenuGroup[];
  featuredProductSlug: string;
}

export const NAV_ITEMS = [
  { label: "Racquets", href: "/collections/racquets", megaKey: "racquets" as const },
  { label: "Shoes", href: "/collections/shoes", megaKey: "shoes" as const },
  { label: "Bags", href: "/collections/bags", megaKey: "bags" as const },
  { label: "Apparel", href: "/collections/apparel", megaKey: null },
  { label: "Accessories", href: "/collections/accessories", megaKey: null },
  { label: "Tournaments", href: "/tournaments", megaKey: null },
] as const;

export const MEGA_MENUS: Record<"racquets" | "shoes" | "bags", MegaMenuConfig> = {
  racquets: {
    key: "racquets",
    label: "Racquets",
    href: "/collections/racquets",
    featuredProductSlug: "astrox-100-zz-kurenai",
    groups: [
      {
        heading: "By Brand",
        links: [
          { label: "Yonex", href: "/collections/racquets?brand=Yonex" },
          { label: "Li-Ning", href: "/collections/racquets?brand=Li-Ning" },
          { label: "Victor", href: "/collections/racquets?brand=Victor" },
        ],
      },
      {
        heading: "By Series",
        links: [
          { label: "Astrox", href: "/collections/racquets?series=Astrox" },
          { label: "Nanoflare", href: "/collections/racquets?series=Nanoflare" },
          { label: "Arcsaber", href: "/collections/racquets?series=Arcsaber" },
          { label: "Duora", href: "/collections/racquets?series=Duora" },
        ],
      },
      {
        heading: "By Play Style",
        links: [
          { label: "Attacking", href: "/collections/racquets?style=attacking" },
          { label: "Speed", href: "/collections/racquets?style=speed" },
          { label: "Balanced", href: "/collections/racquets?style=balanced" },
        ],
      },
      {
        heading: "By Level",
        links: [
          { label: "Pro", href: "/collections/racquets?level=Pro" },
          { label: "Advanced", href: "/collections/racquets?level=Advanced" },
          { label: "Intermediate", href: "/collections/racquets?level=Intermediate" },
          { label: "Beginner", href: "/collections/racquets?level=Beginner" },
        ],
      },
    ],
  },
  shoes: {
    key: "shoes",
    label: "Shoes",
    href: "/collections/shoes",
    featuredProductSlug: "power-cushion-aerus-z-ice",
    groups: [
      {
        heading: "By Series",
        links: [
          { label: "Power Cushion 65Z", href: "/collections/shoes?series=65Z" },
          { label: "Power Cushion Aerus", href: "/collections/shoes?series=Aerus" },
          { label: "Power Cushion Eclipsion", href: "/collections/shoes?series=Eclipsion" },
          { label: "Power Cushion Comfort", href: "/collections/shoes?series=Comfort" },
        ],
      },
      {
        heading: "By Court Profile",
        links: [
          { label: "Featherweight Speed", href: "/collections/shoes?style=speed" },
          { label: "All-Round Stability", href: "/collections/shoes?style=balanced" },
          { label: "Maximum Cushion", href: "/collections/shoes?style=cushion" },
        ],
      },
      {
        heading: "By Fit",
        links: [
          { label: "Standard (D)", href: "/collections/shoes?fit=standard" },
          { label: "Wide (3E / 4E)", href: "/collections/shoes?fit=wide" },
        ],
      },
      {
        heading: "By Level",
        links: [
          { label: "Tour Pro", href: "/collections/shoes?level=Pro" },
          { label: "Club & Tournament", href: "/collections/shoes?level=Advanced" },
        ],
      },
    ],
  },
  bags: {
    key: "bags",
    label: "Bags",
    href: "/collections/bags",
    featuredProductSlug: "pro-racquet-bag-92429-obsidian",
    groups: [
      {
        heading: "By Format",
        links: [
          { label: "9-Racquet Pro Bags", href: "/collections/bags?series=Pro%209pcs" },
          { label: "Tournament Rectangular", href: "/collections/bags?series=Tournament" },
          { label: "Team Duffels", href: "/collections/bags?series=Duffel" },
        ],
      },
      {
        heading: "By Capacity",
        links: [
          { label: "6 Racquets", href: "/collections/bags?capacity=6" },
          { label: "9 Racquets", href: "/collections/bags?capacity=9" },
          { label: "Matchday Carry", href: "/collections/bags?capacity=4" },
        ],
      },
      {
        heading: "Features",
        links: [
          { label: "Thermo Guard Lining", href: "/collections/bags?feature=thermo" },
          { label: "Dedicated Shoe Tunnel", href: "/collections/bags?feature=shoe-pocket" },
        ],
      },
      {
        heading: "Finish",
        links: [
          { label: "Hard-Shell Molded", href: "/collections/bags?finish=molded" },
          { label: "Tour Canvas", href: "/collections/bags?finish=canvas" },
        ],
      },
    ],
  },
};
