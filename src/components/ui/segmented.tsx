"use client";

import { motion } from "motion/react";
import { useId, useRef, type KeyboardEvent } from "react";
import { SPRING } from "./motion";

/**
 * A segmented control: one white thumb slides to the chosen option. `kind` sets what it is for assistive
 * technology: a choice ("radio"), a view switch ("tab") or quick picks that may have none chosen ("button").
 */
export function Segmented<T extends string | number>({
  options,
  value,
  onChange,
  label,
  labelledBy,
  kind = "radio",
  fill = false,
}: {
  options: readonly { value: T; label: string; lang?: string }[];
  value: T | null;
  onChange: (v: T) => void;
  label?: string;
  labelledBy?: string;
  kind?: "radio" | "tab" | "button";
  /** Stretch to the full width with equal segments. */
  fill?: boolean;
}) {
  const id = useId();
  const refs = useRef<(HTMLButtonElement | null)[]>([]);
  const at = options.findIndex((o) => o.value === value);

  const onKey = (e: KeyboardEvent) => {
    if (kind === "button") return;
    const step = e.key === "ArrowRight" || e.key === "ArrowDown" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? -1 : 0;
    if (!step) return;
    e.preventDefault();
    const n = (Math.max(at, 0) + step + options.length) % options.length;
    onChange(options[n].value);
    refs.current[n]?.focus();
  };

  return (
    <div
      role={kind === "radio" ? "radiogroup" : kind === "tab" ? "tablist" : "group"}
      aria-label={label}
      aria-labelledby={labelledBy}
      onKeyDown={onKey}
      className={`scroll-x max-w-full rounded-full bg-fill p-1 ${fill ? "flex w-full" : "inline-flex w-fit"}`}
    >
      {options.map((o, i) => {
        const on = i === at;
        const state = kind === "radio" ? { role: "radio", "aria-checked": on } : kind === "tab" ? { role: "tab", "aria-selected": on } : { "aria-pressed": on };
        return (
          <button
            key={String(o.value)}
            ref={(el) => {
              refs.current[i] = el;
            }}
            type="button"
            lang={o.lang}
            // A language's own name is drawn with the device's font: loading a whole web font for one word costs 40-120 KB.
            style={o.lang ? { fontFamily: "system-ui, sans-serif" } : undefined}
            {...state}
            tabIndex={kind === "button" || on || (at < 0 && i === 0) ? 0 : -1}
            onClick={() => onChange(o.value)}
            className={`relative min-h-9 shrink-0 rounded-full px-4 text-[0.9375rem] font-semibold whitespace-nowrap transition-colors active:opacity-70 ${fill ? "flex-1" : ""} ${on ? "text-ink" : "text-muted hover:text-ink"}`}
          >
            {on && <motion.span layoutId={`thumb-${id}`} transition={SPRING} className="absolute inset-0 rounded-full" style={{ background: "var(--thumb)", boxShadow: "var(--thumb-shadow)", borderRadius: 9999 }} aria-hidden />}
            <span className="relative">{o.label}</span>
          </button>
        );
      })}
    </div>
  );
}
