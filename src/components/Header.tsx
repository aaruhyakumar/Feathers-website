"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { Search, Heart, User, ShoppingBag, Menu, X } from "lucide-react";
import { MEGA_MENUS, MOTION, NAV_ITEMS, SITE } from "@/config/site";
import { formatINR, getProductBySlug } from "@/data/products";
import { useMotionContext } from "@/providers/MotionProvider";
import { TransitionLink } from "@/components/TransitionLink";
import { Magnet } from "@/components/reactbits/Magnet";

type MegaKey = "racquets" | "shoes" | "bags" | null;

export function Header() {
  const {
    headerTheme,
    headerVisible,
    setHeaderForceVisible,
    reducedMotion,
    cartCount,
    wishlistCount,
  } = useMotionContext();

  const [activeMega, setActiveMega] = useState<MegaKey>(null);
  const [mobileOpen, setMobileOpen] = useState(false);
  const closeTimeoutRef = useRef<number | null>(null);

  const isDark = headerTheme === "dark";

  const clearCloseTimer = () => {
    if (closeTimeoutRef.current !== null) {
      window.clearTimeout(closeTimeoutRef.current);
      closeTimeoutRef.current = null;
    }
  };

  const openMega = (key: MegaKey) => {
    clearCloseTimer();
    setActiveMega(key);
    setHeaderForceVisible(Boolean(key));
  };

  const scheduleCloseMega = () => {
    clearCloseTimer();
    closeTimeoutRef.current = window.setTimeout(() => {
      setActiveMega(null);
      setHeaderForceVisible(false);
    }, 120);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveMega(null);
        setMobileOpen(false);
        setHeaderForceVisible(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [setHeaderForceVisible]);

  const activeConfig = activeMega ? MEGA_MENUS[activeMega] : null;
  const featuredProduct = activeConfig
    ? getProductBySlug(activeConfig.featuredProductSlug)
    : undefined;

  return (
    <header
      onMouseLeave={scheduleCloseMega}
      className={`fixed top-0 left-0 right-0 z-[70] ${
        isDark ? "header-dark bg-black text-white" : "bg-white text-black"
      }`}
      style={{
        borderBottom: isDark ? "1px solid #ffffff" : "1px solid #000000",
        transform:
          headerVisible || activeMega || mobileOpen
            ? "translateY(0%)"
            : "translateY(-100%)",
        transition: `transform ${MOTION.durations.headerToggle * 1000}ms ${MOTION.easeCss}, background-color ${MOTION.durations.headerToggle * 1000}ms ${MOTION.easeCss}, color ${MOTION.durations.headerToggle * 1000}ms ${MOTION.easeCss}, border-color ${MOTION.durations.headerToggle * 1000}ms ${MOTION.easeCss}`,
      }}
    >
      <div className="site-container h-[72px] grid grid-cols-12 items-center">
        {/* Left: Primary Navigation (Desktop) */}
        <nav
          aria-label="Primary"
          className="col-span-5 hidden lg:flex items-center gap-4 xl:gap-6"
        >
          {NAV_ITEMS.map((item) => {
            const isMega = item.megaKey !== null;
            const isOpen = isMega && activeMega === item.megaKey;
            return (
              <div
                key={item.label}
                onMouseEnter={() =>
                  isMega ? openMega(item.megaKey) : openMega(null)
                }
              >
                <TransitionLink
                  href={item.href}
                  aria-expanded={isMega ? isOpen : undefined}
                  onFocus={() =>
                    isMega ? openMega(item.megaKey) : openMega(null)
                  }
                  onClick={() => openMega(null)}
                  className="type-label link-underline py-2 whitespace-nowrap"
                >
                  {item.label}
                </TransitionLink>
              </div>
            );
          })}
        </nav>

        {/* Mobile menu trigger */}
        <div className="col-span-4 flex lg:hidden items-center">
          <button
            type="button"
            aria-label={mobileOpen ? "Close menu" : "Open menu"}
            aria-expanded={mobileOpen}
            onClick={() => setMobileOpen((prev) => !prev)}
            className="p-2 -ml-2"
          >
            {mobileOpen ? <X size={20} strokeWidth={1.5} /> : <Menu size={20} strokeWidth={1.5} />}
          </button>
        </div>

        {/* Centre: Feathers Wordmark */}
        <div className="col-span-4 lg:col-span-2 flex justify-center">
          <TransitionLink
            href="/"
            onClick={() => {
              openMega(null);
              setMobileOpen(false);
            }}
            className="font-bold uppercase tracking-[-0.04em] text-[22px] leading-none select-none"
            style={{ fontFamily: "var(--font-inter-tight), Inter Tight, sans-serif" }}
          >
            {SITE.name}
          </TransitionLink>
        </div>

        {/* Right: Utility icons + Cart with count */}
        <div className="col-span-4 lg:col-span-5 flex items-center justify-end gap-5">
          <TransitionLink
            href="/search"
            aria-label="Search"
            className="p-1.5 hidden sm:inline-flex items-center gap-2 type-label link-underline"
          >
            <Search size={16} strokeWidth={1.5} />
            <span className="hidden xl:inline">Search</span>
          </TransitionLink>

          <TransitionLink
            href="/wishlist"
            aria-label="Wishlist"
            className="p-1.5 inline-flex items-center gap-1.5 type-label link-underline"
          >
            <Heart size={16} strokeWidth={1.5} />
            <span className="hidden xl:inline">({wishlistCount})</span>
          </TransitionLink>

          <TransitionLink
            href="/account"
            aria-label="Account"
            className="p-1.5 hidden sm:inline-flex items-center gap-1.5 type-label link-underline"
          >
            <User size={16} strokeWidth={1.5} />
          </TransitionLink>

          <Magnet strength={0.22}>
            <TransitionLink
              href="/cart"
              aria-label={`Cart with ${cartCount} items`}
              className={`inline-flex items-center gap-2 px-4 py-2 type-label rounded-full border ${
                isDark
                  ? "bg-white text-black border-white hover:bg-black hover:text-white"
                  : "bg-black text-white border-black hover:bg-white hover:text-black"
              }`}
              style={{
                transition: `background-color ${MOTION.durations.micro * 1000}ms ${MOTION.easeCss}, color ${MOTION.durations.micro * 1000}ms ${MOTION.easeCss}`,
              }}
            >
              <ShoppingBag size={14} strokeWidth={1.75} />
              <span>Bag ({cartCount})</span>
            </TransitionLink>
          </Magnet>
        </div>
      </div>

      {/* Full-width Mega Menu Panel (400ms slide down) */}
      <AnimatePresence>
        {activeConfig && (
          <motion.div
            key={activeConfig.key}
            onMouseEnter={clearCloseTimer}
            onMouseLeave={scheduleCloseMega}
            initial={
              reducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0 }
            }
            animate={
              reducedMotion
                ? { opacity: 1 }
                : { height: "auto", opacity: 1 }
            }
            exit={
              reducedMotion
                ? { opacity: 0 }
                : { height: 0, opacity: 0 }
            }
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.megaMenu,
              ease: MOTION.easeMotion,
            }}
            className={`overflow-hidden ${
              isDark ? "bg-black text-white" : "bg-white text-black"
            }`}
            style={{
              borderTop: isDark ? "1px solid #ffffff" : "1px solid #000000",
              borderBottom: isDark ? "1px solid #ffffff" : "1px solid #000000",
            }}
          >
            <div className="site-container py-10 grid grid-cols-12 gap-6 items-stretch">
              {/* 4 Category Column Groups */}
              <div className="col-span-8 grid grid-cols-4 gap-6">
                {activeConfig.groups.map((group) => (
                  <div key={group.heading} className="flex flex-col gap-4">
                    <span className="type-label pb-2 border-b border-current">
                      {group.heading}
                    </span>
                    <ul className="flex flex-col gap-2.5 list-none m-0 p-0">
                      {group.links.map((link) => (
                        <li key={link.label}>
                          <TransitionLink
                            href={link.href}
                            onClick={() => openMega(null)}
                            className="type-body text-[16px] link-underline"
                          >
                            {link.label}
                          </TransitionLink>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>

              {/* Large Featured Product Tile */}
              {featuredProduct && (
                <div className="col-span-4">
                  <TransitionLink
                    href={`/products/${featuredProduct.slug}`}
                    onClick={() => openMega(null)}
                    data-cursor="view"
                    className={`group flex flex-col justify-between h-full p-6 rounded-[28px] border ${
                      isDark
                        ? "border-white bg-black text-white hover:bg-white hover:text-black"
                        : "border-black bg-white text-black hover:bg-black hover:text-white"
                    }`}
                    style={{
                      transition: `background-color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}, color ${MOTION.durations.bentoInvert * 1000}ms ${MOTION.easeCss}`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="type-label">{featuredProduct.series} SERIES</span>
                      <span className="type-label">{formatINR(featuredProduct.price)}</span>
                    </div>

                    <div className="relative w-full h-[210px] my-4 flex items-center justify-center overflow-hidden">
                      <img
                        src={featuredProduct.front}
                        alt={featuredProduct.name}
                        className="max-h-full max-w-full object-contain transition-transform duration-500 group-hover:scale-105"
                      />
                    </div>

                    <div className="flex items-end justify-between gap-4">
                      <div>
                        <p className="type-label mb-1">{featuredProduct.brand}</p>
                        <p
                          className="font-semibold text-[22px] leading-tight tracking-[-0.02em]"
                          style={{ fontFamily: "var(--font-inter-tight), Inter Tight, sans-serif" }}
                        >
                          {featuredProduct.name}
                        </p>
                      </div>
                      <span className="type-label">View</span>
                    </div>
                  </TransitionLink>
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Mobile Drawer */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ height: 0 }}
            animate={{ height: "auto" }}
            exit={{ height: 0 }}
            transition={{
              duration: reducedMotion ? 0.05 : MOTION.durations.megaMenu,
              ease: MOTION.easeMotion,
            }}
            className={`lg:hidden overflow-hidden ${
              isDark ? "bg-black text-white" : "bg-white text-black"
            }`}
            style={{
              borderTop: isDark ? "1px solid #ffffff" : "1px solid #000000",
              borderBottom: isDark ? "1px solid #ffffff" : "1px solid #000000",
            }}
          >
            <nav aria-label="Mobile" className="site-container py-6 flex flex-col gap-4">
              {NAV_ITEMS.map((item) => (
                <TransitionLink
                  key={item.label}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="type-heading text-[28px] py-1 border-b border-current"
                >
                  {item.label}
                </TransitionLink>
              ))}
              <div className="flex items-center gap-6 pt-2">
                <TransitionLink
                  href="/search"
                  onClick={() => setMobileOpen(false)}
                  className="type-label link-underline"
                >
                  Search
                </TransitionLink>
                <TransitionLink
                  href="/account"
                  onClick={() => setMobileOpen(false)}
                  className="type-label link-underline"
                >
                  Account
                </TransitionLink>
              </div>
            </nav>
          </motion.div>
        )}
      </AnimatePresence>
    </header>
  );
}
