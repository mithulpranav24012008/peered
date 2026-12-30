import type { MouseEvent } from "react";

/**
 * Go to a part of this page without changing the address: with "#source-1" in it, coming back from another page
 * opened a fresh page and the kit or plan on it was gone.
 */
export function jump(e: MouseEvent<HTMLAnchorElement>) {
  const el = document.getElementById(e.currentTarget.hash.slice(1));
  if (!el || e.metaKey || e.ctrlKey || e.shiftKey) return;
  e.preventDefault();
  el.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
  el.tabIndex = -1;
  el.focus({ preventScroll: true });
}
