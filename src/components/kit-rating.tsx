"use client";

import { pick } from "@/lib/ui-text";
import { apiFetch } from "@/lib/client/api";
import { useState } from "react";
import { RUBRIC, type KitRating, type RubricKey } from "@/lib/pedagogy/rubric";
import type { UiLang } from "./i18n";

/** The teacher's yes/no checklist for a saved kit. Answers feed `npm run eval:ratings`. */
export function KitRatingForm({ historyId, initial, ui }: { historyId: string; initial?: KitRating | null; ui: UiLang }) {
  const [answers, setAnswers] = useState<Partial<Record<RubricKey, boolean>>>(initial?.answers ?? {});
  const [comment, setComment] = useState(initial?.comment ?? "");
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">(initial ? "saved" : "idle");

  const set = (key: RubricKey, value: boolean) => {
    setAnswers((a) => ({ ...a, [key]: a[key] === value ? undefined : value }));
    setState("idle");
  };

  const save = async () => {
    setState("saving");
    const r = await apiFetch(`/api/history/${historyId}/rating`, {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ answers, comment }),
    }).catch(() => null);
    setState(r?.ok ? "saved" : "error");
  };

  return (
    <section aria-labelledby={`rate-${historyId}`} className="card p-5 sm:p-7 print:hidden">
      <h3 id={`rate-${historyId}`} className="title-md">{pick(ui, "Rate this kit", "इस किट को परखें")}</h3>
      <p className="mt-1 text-[0.9375rem] text-muted">{pick(ui, "Your answers are counted in our teaching-quality check.", "आपके उत्तर शिक्षण गुणवत्ता की जाँच में गिने जाते हैं।")}</p>
      <ul className="mt-3 divide-y divide-line">
        {RUBRIC.map((item) => (
          <li key={item.key} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2 py-2.5">
            <span id={`q-${historyId}-${item.key}`} className="text-ink">{pick(ui, item.en, item.hi)}</span>
            <span role="group" aria-labelledby={`q-${historyId}-${item.key}`} className="flex gap-2">
              {[true, false].map((v) => {
                const on = answers[item.key] === v;
                return (
                  <button key={String(v)} type="button" aria-pressed={on} onClick={() => set(item.key, v)} className={`btn btn-sm min-w-16 ${on ? (v ? "btn-primary" : "btn-danger") : "btn-gray"}`}>
                    {v ? pick(ui, "Yes", "हाँ") : pick(ui, "No", "नहीं")}
                  </button>
                );
              })}
            </span>
          </li>
        ))}
      </ul>
      <label className="mt-4 flex flex-col gap-1.5">
        <span className="label">{pick(ui, "Comment (optional)", "टिप्पणी (वैकल्पिक)")}</span>
        <textarea
          value={comment}
          onChange={(e) => {
            setComment(e.target.value);
            setState("idle");
          }}
          maxLength={500}
          rows={2}
          className="field resize-y"
        />
      </label>
      <div className="mt-4 flex items-center gap-4">
        <button type="button" onClick={save} disabled={state === "saving" || !Object.values(answers).some((v) => v !== undefined)} className="btn btn-primary">
          {pick(ui, "Save rating", "रेटिंग सहेजें")}
        </button>
        <span role="status" className="text-[0.9375rem] text-muted">
          {state === "saved" ? pick(ui, "Saved ✓", "सहेजा गया ✓") : state === "error" ? pick(ui, "Could not save", "सहेजा नहीं जा सका") : ""}
        </span>
      </div>
    </section>
  );
}
