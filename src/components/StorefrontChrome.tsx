"use client";

import React, { Suspense, useEffect } from "react";
import { usePathname } from "next/navigation";
import { Header } from "@/components/Header";
import { CustomCursor } from "@/components/CustomCursor";
import { Preloader } from "@/components/Preloader";
import { PageTransition } from "@/components/PageTransition";
import { ScrollProgress } from "@/components/ScrollProgress";
import { GrainOverlay } from "@/components/GrainOverlay";
import { ClickSpark } from "@/components/reactbits/ClickSpark";
import { useMotionContext } from "@/providers/MotionProvider";

function ChromeInner() {
  const pathname = usePathname();
  const isAdminRoute = pathname?.startsWith("/admin") ?? false;
  const { setPreloaderDone } = useMotionContext();

  useEffect(() => {
    if (isAdminRoute) {
      setPreloaderDone(true);
      document.documentElement.classList.remove("has-custom-cursor");
    }
  }, [isAdminRoute, setPreloaderDone]);

  if (isAdminRoute) {
    return null;
  }

  return (
    <>
      <Preloader />
      <PageTransition />
      <ScrollProgress />
      <GrainOverlay />
      <ClickSpark />
      <CustomCursor />
      <Header />
    </>
  );
}

export function StorefrontChrome() {
  return (
    <Suspense fallback={null}>
      <ChromeInner />
    </Suspense>
  );
}
