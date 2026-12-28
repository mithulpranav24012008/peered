import type { ReactNode } from "react";

/** One question of a form: its title, then the control. With `card`, it sits on its own surface. */
export function FormSection({ title, card = false, children }: { title: string; card?: boolean; children: ReactNode }) {
  // min-w-0: a fieldset is never narrower than its content by default, which stops wide tables scrolling on phones.
  return (
    <fieldset className={`min-w-0 ${card ? "card p-5 sm:p-7" : ""}`}>
      <legend className={`title-sm mb-3 ${card ? "float-left w-full" : ""}`}>{title}</legend>
      <div className={card ? "clear-both" : ""}>{children}</div>
    </fieldset>
  );
}

/** Shown while the server works: what is happening, with a quiet moving bar. */
export function Working({ children }: { children: ReactNode }) {
  return (
    <div role="status" className="card arrive p-6">
      <div className="mb-4 h-1.5 overflow-hidden rounded-full bg-fill" aria-hidden>
        <div className="working-bar h-full w-1/3 rounded-full bg-tint" />
      </div>
      <p className="text-muted">{children}</p>
    </div>
  );
}
