"use client";

import { useKept } from "@/lib/client/keep";
import { pick } from "@/lib/ui-text";
import { apiFetch, failureText } from "@/lib/client/api";
import { type FormEvent } from "react";
import type { PlanResponse } from "@/agent/planner";
import dynamic from "next/dynamic";
import type { ChapterGroup } from "@/lib/profile";
import { ChapterPicker } from "./chapter-picker";
import { chosenTopics, useChapterTopics } from "./assess-forms";
import { PlanHomework } from "./plan-homework";
import type { HomeworkResponse } from "@/agent/assess";
import { FormSection, Working } from "./ui/form";
import { Icon } from "./ui/icon";
import { Segmented } from "./ui/segmented";
import { Stepper } from "./ui/stepper";

/** Fetched when a plan or homework is asked for, so the page opens faster. */
const loadPlanView = () => import("./plan-view");
const PlanView = dynamic(() => loadPlanView().then((m) => m.PlanView));
const HomeworkView = dynamic(() => import("./assess-view").then((m) => m.HomeworkView));

/** Quick picks; any other length (10–180 minutes) is typed in the box next to them. */
const DURATIONS = [30, 45, 60];
const MAX_TOPICS = 5;

type Status =
  | { state: "idle" }
  | { state: "loading" }
  | { state: "done"; res: PlanResponse }
  | { state: "message"; text: string; tone: "error" | "info" };

/** Class planner: how long the class is and today's topics → a full interactive session plan. */
export function Planner({
  defaults,
  groups = [],
}: {
  /** The chapters of the teacher's subjects (in their language's edition), to tick chapters and topics from. */
  groups?: ChapterGroup[];
  /** From the teacher's profile: their first class, subject (if one) and language, and their subjects per class. */
  defaults?: { cls: 10 | 12; subject: string; language: "en" | "hi" | "ta" | "both"; mySubjects: Record<"10" | "12", string[]> };
}) {
  // Classes and subjects come from Settings (or the first sign-in); the planner searches only those subjects.
  const mine = defaults?.mySubjects;
  const work = `plan:${JSON.stringify(defaults ?? null)}`;
  const myClasses = ([10, 12] as const).filter((c) => (mine?.[String(c) as "10" | "12"]?.length ?? 0) > 0);
  const classes: (10 | 12)[] = myClasses.length ? [...myClasses] : [10, 12];
  const [cls, setCls] = useKept<10 | 12>(`${work}:cls`, defaults?.cls && classes.includes(defaults.cls) ? defaults.cls : classes[0]);
  const mySubjects = mine?.[String(cls) as "10" | "12"] ?? [];
  const [minutes, setMinutes] = useKept(`${work}:minutes`, 40);
  // Today's topics are ticked: chapters of the teacher's subjects for this class, and topics inside them.
  const classGroups = groups.filter((g) => g.chapters.length > 0 && (g.chapters[0].key.startsWith("l") ? 12 : 10) === cls);
  const [chapters, setChapters] = useKept<string[]>(`${work}:chapters`, []);
  const [picked, setPicked] = useKept<Record<string, string[]>>(`${work}:picked`, {});
  const lists = useChapterTopics(chapters);
  const chapterTitle = (k: string) => (classGroups.flatMap((g) => g.chapters).find((c) => c.key === k)?.title ?? k).replace(/^\d+\.\s*/, "");
  // What the plan is for, in order: each ticked topic ("Ohm’s Law (Electricity)"), or a whole ticked chapter.
  const planned = [
    ...new Set(
      chapters.flatMap((k) => {
        const ids = picked[k] ?? [];
        if (!ids.length) return [chapterTitle(k)];
        return ids.map((id) => {
          const t = lists[k]?.find((x) => x.id === id);
          return t ? `${t.title} (${chapterTitle(k)})` : chapterTitle(k);
        });
      }),
    ),
  ];
  const tooMany = planned.length > MAX_TOPICS;
  // The language comes from Settings (or sign-in); there is no picker here.
  const language: "en" | "hi" | "ta" = defaults?.language === "hi" || defaults?.language === "ta" ? defaults.language : "en";
  const [resources, setResources] = useKept<"board" | "everyday" | "lab">(`${work}:resources`, "board");
  const [resourcesNote, setResourcesNote] = useKept(`${work}:resourcesNote`, "");
  const [status, setStatus] = useKept<Status>(`${work}:status`, { state: "idle" });
  const [homeworkRes, setHomeworkRes] = useKept<{ hw: HomeworkResponse; plan: PlanResponse } | null>(`${work}:homeworkRes`, null);
  const L = (en: string, h: string, ta?: string) => pick(language, en, h, ta);

  const canSubmit = planned.length > 0 && !tooMany && minutes >= 10 && minutes <= 180 && status.state !== "loading";


  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus({ state: "loading" });
    setHomeworkRes(null);
    void loadPlanView().catch(() => {});
    try {
      const r = await apiFetch("/api/plan", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ topics: planned, chapters, topic_ids: chosenTopics(picked, chapters), minutes, cls, language, resources, ...(mySubjects.length ? { subjects: mySubjects } : {}), ...(resourcesNote.trim() ? { resources_note: resourcesNote.trim() } : {}) }),
        signal: AbortSignal.timeout(200_000),
      });
      const data = await r.json().catch(() => null);
      if (!r.ok) return setStatus({ state: "message", tone: "error", text: failureText(language, r.status, data) });
      if (data?.kind === "plan") {
        return setStatus({ state: "done", res: data as PlanResponse });
      }
      setStatus({ state: "message", tone: "info", text: data?.message ?? L("No plan could be made for these topics.", "इन टॉपिकों के लिए योजना नहीं बन सकी।") });
    } catch (err) {
      setStatus({ state: "message", tone: "error", text: (err as Error)?.name !== "TimeoutError" ? failureText(language, null) : L("The request took too long. Please try again.", "अनुरोध में बहुत समय लगा। फिर से कोशिश करें।") });
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} className="flex flex-col gap-4 print:hidden" aria-label={L("Plan a class", "कक्षा की योजना")}>
        <div className="card flex flex-wrap gap-x-12 gap-y-6 p-5 sm:p-7">
          {/* Only a teacher with both classes in Settings chooses one here; with one class nothing is shown. */}
          {classes.length > 1 && (
            <FormSection title={L("Class", "कक्षा")}>
              <Segmented
                label={L("Class", "कक्षा")}
                options={classes.map((c) => ({ value: c, label: String(c) }))}
                value={cls}
                onChange={(c) => {
                  setCls(c);
                  setChapters([]);
                  setPicked({});
                }}
              />
            </FormSection>
          )}
          <FormSection title={L("How long is the class?", "कक्षा कितनी देर की है?")}>
            <div className="flex flex-wrap items-center gap-3">
              <Segmented kind="button" label={L("How long is the class?", "कक्षा कितनी देर की है?")} options={DURATIONS.map((d) => ({ value: d, label: `${d} ${L("min", "मिनट")}` }))} value={DURATIONS.includes(minutes) ? minutes : null} onChange={setMinutes} />
              <span className="flex flex-wrap items-center gap-2 text-muted">
                <Stepper loose step={5} min={10} max={180} value={minutes} onChange={setMinutes} label={L("Class length in minutes", "कक्षा की अवधि (मिनट)")} />
                {L("min", "मिनट")}
              </span>
            </div>
            {(minutes < 10 || minutes > 180) && <p className="mt-2 text-sm text-danger">{L("Choose between 10 and 180 minutes.", "10 से 180 मिनट के बीच चुनें।")}</p>}
          </FormSection>
        </div>

        <FormSection card title={L("Topics you will teach today", "आज पढ़ाए जाने वाले टॉपिक")}>
          <p className="-mt-1 mb-4 max-w-[75ch] text-[0.9375rem] text-muted">
            {L(
              "Tick chapters, then Choose topics to tick the topics you will teach. A chapter with no topics ticked is planned as a whole. Up to 5.",
              "अध्याय चुनें, फिर 'टॉपिक चुनें' से वे टॉपिक चुनें जो आप पढ़ाएँगे। जिस अध्याय में कोई टॉपिक नहीं चुना, उसकी पूरी योजना बनेगी। अधिकतम 5।",
            )}
          </p>
          <ChapterPicker groups={classGroups} value={chapters} onChange={setChapters} topics={picked} onTopicsChange={setPicked} max={MAX_TOPICS} lang={language} />
          {planned.length > 0 && (
            <div className="mt-5" aria-live="polite">
              <p className="label">{L("Today, in this order", "आज, इस क्रम में")}</p>
              <ol className="mt-2 flex flex-wrap gap-2" aria-label={L("Today's topics", "आज के टॉपिक")}>
                {planned.map((t, i) => (
                  <li key={t} className="arrive tag tag-gold px-3 py-1 text-[0.9375rem]">
                    {i + 1}. {t}
                  </li>
                ))}
              </ol>
            </div>
          )}
          {tooMany && <p className="mt-2 text-sm text-danger">{L("Plan at most 5 topics in one class. Untick some.", "एक कक्षा में अधिकतम 5 टॉपिक। कुछ हटाएँ।")}</p>}
        </FormSection>

        <FormSection card title={L("What do you have in class?", "कक्षा में आपके पास क्या है?")}>
          <div className="inset divide-y divide-line overflow-hidden" role="radiogroup" aria-label={L("What do you have in class?", "कक्षा में आपके पास क्या है?")}>
            {(
              [
                ["board", L("Only the blackboard", "केवल श्यामपट्ट"), L("Chalk and board. The plan uses no objects: board drawings, acting it out, predictions.", "चॉक और श्यामपट्ट। योजना में कोई वस्तु नहीं: चित्र, अभिनय, अनुमान।")],
                ["everyday", L("Everyday things", "रोज़ की चीज़ें"), L("Paper, water, coins, a torch… no lab equipment.", "कागज़, पानी, सिक्के, टॉर्च… प्रयोगशाला उपकरण नहीं।")],
                ["lab", L("Lab equipment", "प्रयोगशाला उपकरण"), L("Apparatus for the NCERT activities.", "NCERT गतिविधियों के उपकरण।")],
              ] as const
            ).map(([value, label, hint]) => {
              const on = resources === value;
              return (
                <button key={value} type="button" role="radio" aria-checked={on} onClick={() => setResources(value)} className="flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-left transition-colors active:bg-fill">
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{label}</span>
                    <span className="block text-sm text-muted">{hint}</span>
                  </span>
                  <span className={`text-tint transition-[opacity,transform] duration-300 ${on ? "" : "scale-50 opacity-0"}`} aria-hidden>
                    <Icon name="check" size={20} />
                  </span>
                </button>
              );
            })}
          </div>
          <label className="mt-4 flex flex-col gap-1.5">
            <span className="label">{L("Anything else you have? (optional)", "और कुछ है? (वैकल्पिक)")}</span>
            <input value={resourcesNote} onChange={(e) => setResourcesNote(e.target.value)} maxLength={120} placeholder={L("e.g. a torch and two cells", "जैसे: एक टॉर्च और दो सेल")} className="field" />
          </label>
        </FormSection>

        <div className="flex flex-wrap items-center gap-4 py-1">
          <button type="submit" disabled={!canSubmit} className="btn btn-primary w-full sm:w-auto sm:px-8">
            {status.state === "loading" ? L("Planning your class…", "आपकी कक्षा की योजना बन रही है…") : L("Plan my class", "मेरी कक्षा की योजना बनाइए")}
          </button>
          <p className="min-w-[min(15rem,100%)] flex-1 text-[0.9375rem] text-muted">
            {L("Every part keeps students doing something, with hooks, checks and where attention may slip.", "हर भाग में विद्यार्थी कुछ करते हैं: जिज्ञासा, जाँच, और कहाँ ध्यान भटक सकता है।")}
          </p>
        </div>
      </form>
      {/* After a plan is made: homework for its topics. Outside the form, so Enter in its boxes does not plan again. */}
      {status.state === "done" && <PlanHomework key={`set-${status.res.meta.ms}`} plan={status.res} language={language} onResult={(hw) => setHomeworkRes({ hw, plan: status.res })} />}

      {status.state === "loading" && (
        <Working>
          {L(
            "Finding the NCERT pages for each topic, picking research on attention, planning every minute and checking the facts… this takes about 20–40 seconds.",
            "हर टॉपिक के NCERT पृष्ठ ढूँढे जा रहे हैं, ध्यान पर शोध चुना जा रहा है, हर मिनट की योजना बन रही है और तथ्य जाँचे जा रहे हैं… इसमें लगभग 20–40 सेकंड लगते हैं।",
          )}
        </Working>
      )}
      {status.state === "message" && (
        <p role="alert" className={`arrive p-5 ${status.tone === "error" ? "rounded-card bg-danger-soft text-ink" : "card"}`}>
          {status.text}
        </p>
      )}
      {status.state === "done" && <PlanView key={`plan-${status.res.meta.ms}`} res={status.res} />}
      {/* Homework that arrives after a newer plan was asked for belongs to the old one and is not shown under it. */}
      {status.state === "done" && homeworkRes?.plan === status.res && <HomeworkView key={`homework-${homeworkRes.hw.meta.ms}`} res={homeworkRes.hw} />}
    </div>
  );
}
