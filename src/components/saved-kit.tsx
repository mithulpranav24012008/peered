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
import { KitRatingForm } from "./kit-rating";
import type { KitRating } from "@/lib/pedagogy/rubric";

/** A saved kit with a two-step delete (the viewer blocks browser confirm dialogs, so the confirmation is in the page). */
export function SavedKit({ id, res, rating, query }: { id: string; res: KitResponse | PlanResponse | HomeworkResponse | TestResponse; rating?: KitRating | null; query?: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const ui = uiFor(res.kind === "plan" ? res.plan.language : res.kind === "homework" ? res.homework.language : res.kind === "test" ? res.test.language : res.kits.en ? "en" : res.kits.hi ? "hi" : "ta");

  const remove = async () => {
    const r = await fetch(`/api/history/${id}`, { method: "DELETE" });
    if (r.ok) {
      router.replace("/history");
      router.refresh();
    }
    else setError("Could not delete this kit. Please try again.");
  };

  return (
    <div className="flex flex-col gap-6">
      {res.kind === "plan" ? (
        <>
          <PlanView res={res} />
          {/* After the class: homework on the planned topics. */}
          <PlanHomework plan={res} language={res.plan.language} />
        </>
      ) : res.kind === "homework" ? (
        <HomeworkView res={res} />
      ) : res.kind === "test" ? (
        <TestView res={res} />
      ) : (
        <>
          <KitView res={res} ui={ui} query={query} />
          <KitRatingForm historyId={id} initial={rating} ui={ui} />
        </>
      )}
      <div className="flex flex-wrap items-center gap-3 print:hidden">
        {confirming ? (
          <>
            <span className="text-ink">{res.kind === "kit" ? "Delete this kit from your history?" : "Delete this from your history?"}</span>
            <button type="button" onClick={remove} className="btn btn-danger btn-sm">Delete</button>
            <button type="button" onClick={() => setConfirming(false)} className="btn btn-gray btn-sm">Keep it</button>
          </>
        ) : (
          <button type="button" onClick={() => setConfirming(true)} className="btn btn-gray btn-sm text-danger">
            Delete from history
          </button>
        )}
        {error && <p role="alert" className="text-sm text-danger">{error}</p>}
      </div>
    </div>
  );
}
