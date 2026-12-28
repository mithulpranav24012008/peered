"use client";

import { AnimatePresence, MotionConfig, motion, type Transition } from "motion/react";
import type { ReactNode } from "react";

/** The house spring: critically damped, so nothing overshoots. Bounce is kept for things a finger has thrown. */
export const SPRING: Transition = { type: "spring", bounce: 0, duration: 0.4 };

/** App-wide motion settings: people who ask their device for less motion get fades instead of movement. */
export function Motion({ children }: { children: ReactNode }) {
  return (
    <MotionConfig reducedMotion="user" transition={SPRING}>
      {children}
    </MotionConfig>
  );
}

/** Content that opens downwards and closes back the same way; it can be reversed at any moment. */
export function Disclosure({ open, children, className = "" }: { open: boolean; children: ReactNode; className?: string }) {
  return (
    <AnimatePresence initial={false}>
      {open && (
        <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} transition={SPRING} style={{ overflow: "hidden" }}>
          <div className={className}>{children}</div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
