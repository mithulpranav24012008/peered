"use client";

import { useState } from "react";

/** − n + for whole numbers; the number can also be typed, and is held to the limits when the box is left (so "12" can be typed when the smallest is 2). With `loose`, a typed number is not held to the limits (the form checks it). */
export function Stepper({ value, min, max, onChange, label, compact = false, step = 1, loose = false }: { value: number; min: number; max: number; onChange: (n: number) => void; label: string; compact?: boolean; step?: number; loose?: boolean }) {
  const [typed, setTyped] = useState<string | null>(null);
  const btn = `flex shrink-0 items-center justify-center rounded-full font-semibold leading-none text-tint transition-[background-color,opacity] active:bg-fill-strong disabled:text-muted disabled:opacity-40 ${compact ? "h-8 w-7 text-lg" : "h-10 w-10 text-xl"}`;
  return (
    <span className={`inline-flex w-fit items-center rounded-full bg-fill ${compact ? "" : "px-0.5"}`} role="group" aria-label={loose ? undefined : label}>
      <button type="button" className={btn} onClick={() => onChange(Math.max(min, value - step))} disabled={value <= min} aria-label={loose ? `−${step}` : `${label}: −${step}`}>
        −
      </button>
      <input
        type="number"
        min={min}
        max={max}
        value={typed ?? value}
        onChange={(e) => {
          setTyped(e.target.value);
          const n = Math.round(Number(e.target.value) || 0);
          if (loose || (e.target.value !== "" && n >= min && n <= max)) onChange(n);
        }}
        onBlur={() => {
          if (typed === null) return;
          setTyped(null);
          if (!loose && typed !== "") onChange(Math.max(min, Math.min(max, Math.round(Number(typed) || 0))));
        }}
        className={`num rounded-md bg-transparent text-center font-semibold text-ink [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none ${compact ? "h-8 w-7 text-sm" : "h-10 w-11"}`}
        aria-label={label}
      />
      <button type="button" className={btn} onClick={() => onChange(Math.min(max, value + step))} disabled={value >= max} aria-label={loose ? `+${step}` : `${label}: +${step}`}>
        +
      </button>
    </span>
  );
}
