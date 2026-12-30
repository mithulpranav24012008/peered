"use client";

import { AnimatePresence, motion } from "motion/react";
import { useSyncExternalStore } from "react";
import { pick, type UiLang } from "@/lib/ui-text";
import { Icon } from "./ui/icon";

type Theme = "light" | "dark";

const STORAGE_KEY = "ptc-theme";
const EVENT = "ptc-theme-change";

/** The browser's own bar, in the page's ground colour (--ground in globals.css). */
const BAR = { light: "#f4f6f9", dark: "#0a0b0d" };

/** The theme on screen: dark only when the teacher turned it on, whatever the device setting. */
function currentTheme(): Theme {
  return document.documentElement.getAttribute("data-theme") === "dark" ? "dark" : "light";
}

function colourBar() {
  document.querySelector('meta[name="theme-color"]')?.setAttribute("content", BAR[currentTheme()]);
}

function subscribe(onChange: () => void) {
  colourBar(); // a saved dark choice, applied before this script ran
  window.addEventListener(EVENT, onChange);
  return () => window.removeEventListener(EVENT, onChange);
}

function setTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  colourBar();
  try {
    localStorage.setItem(STORAGE_KEY, theme);
  } catch {
    /* storage blocked: the choice lasts for this page only */
  }
  window.dispatchEvent(new Event(EVENT));
}

/** Switches between light and dark mode; remembers the choice in this browser. */
export function ThemeToggle({ lang = "en" }: { lang?: UiLang }) {
  // On the server the theme is unknown, so render as light and correct on hydration.
  const theme = useSyncExternalStore(subscribe, currentTheme, () => "light" as Theme);
  const next: Theme = theme === "dark" ? "light" : "dark";
  const label = next === "dark" ? pick(lang, "Switch to dark mode", "डार्क मोड चालू करें") : pick(lang, "Switch to light mode", "लाइट मोड चालू करें");
  return (
    <button type="button" onClick={() => setTheme(next)} aria-label={label} title={label} className="btn h-10 min-h-10 w-10 p-0 text-muted hover:text-ink">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span key={theme} initial={{ opacity: 0, scale: 0.5, rotate: -45 }} animate={{ opacity: 1, scale: 1, rotate: 0 }} exit={{ opacity: 0, scale: 0.5, rotate: 45 }} className="flex">
          <Icon name={theme === "dark" ? "sun" : "moon"} />
        </motion.span>
      </AnimatePresence>
    </button>
  );
}
