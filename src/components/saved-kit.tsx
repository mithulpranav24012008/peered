"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { KitResponse } from "@/agent/types";
import type { PlanResponse } from "@/agent/planner";
import { PlanView } from "./plan-view";
import { PlanHomework } from "./plan-homework";
import type { HomeworkResponse, TestResponse } from "@/agent/assess";
import { HomeworkView, TestView } from "./assess-view";
import { KitView } from "./kit-view";
import { uiFor } from "@/lib/lang";
import { pick, type UiLang } from "@/lib/ui-text";
import { KitRatingForm } from "./kit-rating";
import type { KitRating } from "@/lib/pedagogy/rubric";

/** A saved kit with a two-step delete (the viewer blocks browser confirm dialogs, so the confirmation is in the page). */
export function SavedKit({ id, res, rating, query, pageLang = "en" }: { /** The teacher's language, for this page's own buttons (the kit keeps its language). */ pageLang?: UiLang; id: string; res: KitResponse | PlanResponse | HomeworkResponse | TestResponse; rating?: KitRating | null; query?: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ui = uiFor(res.kind === "plan" ? res.plan.language : res.kind === "homework" ? res.homework.language : res.kind === "test" ? res.test.language : res.kits.en ? "en" : res.kits.hi ? "hi" : "ta");

  const L = (en: string, hi: string) => pick(pageLang, en, hi);

  const remove = async () => {
    setError(null);
    setBusy(true);
    const r = await fetch(`/api/history/${id}`, { method: "DELETE" }).catch(() => null);
    if (r?.ok) {
      router.replace("/history");
      router.refresh();
    } else {
      setBusy(false);
      setError(L("Could not delete this. Please try again.", "हटाया नहीं जा सका। फिर से कोशिश करें।"));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      {res.kind === "plan" ? (
        <>
          <PlanView res={res} />
          {/* After the class: homework on the planned topics. */}
          <PlanHomework plan={res} language={res.plan.language} ui={pageLang} />
        </>
      ) : res.kind === "homework" ? (
        <HomeworkView res={res} />
      ) : res.kind === "test" ? (
        <TestView res={res} />
      ) : (
        <>
          <KitView res={res} ui={ui} query={query} />
          <KitRatingForm historyId={id} initial={rating} ui={pageLang} />
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        {confirming ? (
          <>
            <span className="text-ink">{L("Delete this from your history?", "इसे इतिहास से हटाएँ?")}</span>
            <button type="button" onClick={remove} disabled={busy} className="btn btn-danger btn-sm">{L("Delete", "हटाएँ")}</button>
            <button type="button" onClick={() => setConfirming(false)} className="btn btn-gray btn-sm">{L("Keep", "रखें")}</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="btn btn-gray btn-sm text-danger">
            {L("Delete from history", "इतिहास से हटाएँ")}
          </button>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
