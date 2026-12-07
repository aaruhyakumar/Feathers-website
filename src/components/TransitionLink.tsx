"use client";

import React from "react";
import Link, { type LinkProps } from "next/link";
import { useMotionContext } from "@/providers/MotionProvider";

interface TransitionLinkProps
  extends Omit<React.AnchorHTMLAttributes<HTMLAnchorElement>, "href">,
    LinkProps {
  children: React.ReactNode;
}

export function TransitionLink({
  href,
  onClick,
  children,
  target,
  ...rest
}: TransitionLinkProps) {
  const { navigateWithTransition } = useMotionContext();
  const hrefString = typeof href === "string" ? href : href.pathname || "/";

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    onClick?.(e);
    if (e.defaultPrevented) return;
    if (
      target === "_blank" ||
      e.metaKey ||
      e.ctrlKey ||
      e.shiftKey ||
      e.altKey ||
      e.button !== 0
    ) {
      return;
    }
    if (
      hrefString.startsWith("http://") ||
      hrefString.startsWith("https://") ||
      hrefString.startsWith("mailto:") ||
      hrefString.startsWith("tel:")
    ) {
      return;
    }
    e.preventDefault();
    navigateWithTransition(hrefString);
  };

  return (
    <Link href={href} target={target} onClick={handleClick} {...rest}>
      {children}
    </Link>
  );
}
