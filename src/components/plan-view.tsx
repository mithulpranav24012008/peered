"use client";

import { jump } from "@/lib/client/jump";
import { printSheet } from "@/lib/client/print-sheet";
import { pick, lbl } from "@/lib/ui-text";
import { uiFor } from "@/lib/lang";
import { motion } from "motion/react";
import { useMemo, useState, type ReactNode } from "react";
import type { PlanResponse } from "@/agent/planner";
import type { PlanSegment } from "@/agent/plan-schema";
import type { Interaction, Phase, ResourceLevel } from "@/lib/pedagogy/levels";
import { Cites, ResearchBehind, SourceList, WarningList } from "./kit-view";
import type { UiLang } from "./i18n";

/**
 * Phases share four colours by who is working, so the strip reads at a glance: buttercup opens and closes the
 * lesson, sky checks understanding, cobalt is the teacher showing, slate is the students doing.
 */
const OPEN = { bg: "#fdb813", fg: "#2b1d00" };
const CHECK = { bg: "#82c8e5", fg: "#06222e" };
const SHOW = { bg: "#0047ab", fg: "#ffffff" };
const DO = { bg: "#56697c", fg: "#ffffff" };
const PHASE: Record<Phase, { en: string; hi: string; tone: { bg: string; fg: string } }> = {
  hook: { en: "Hook", hi: "जिज्ञासा", tone: OPEN },
  recall: { en: "Recall", hi: "स्मरण", tone: CHECK },
  explain: { en: "Explain", hi: "व्याख्या", tone: SHOW },
  demo: { en: "Demo", hi: "प्रदर्शन", tone: SHOW },
  activity: { en: "Activity", hi: "गतिविधि", tone: DO },
  discussion: { en: "Discussion", hi: "चर्चा", tone: DO },
  practice: { en: "Practice", hi: "अभ्यास", tone: DO },
  check: { en: "Check", hi: "जाँच", tone: CHECK },
  bridge: { en: "Bridge", hi: "जोड़", tone: OPEN },
  wrap_up: { en: "Wrap-up", hi: "समापन", tone: OPEN },
};

const INTERACTION: Record<Interaction, { en: string; hi: string }> = {
  think_pair_share: { en: "Think–pair–share", hi: "सोचो–जोड़ी–बताओ" },
  predict_then_check: { en: "Predict, then check", hi: "अनुमान, फिर जाँच" },
  quick_poll: { en: "Quick poll", hi: "त्वरित मतदान" },
  show_me_board: { en: "Show me (notebook or fingers)", hi: "दिखाओ (कॉपी या उँगलियाँ)" },
  turn_and_explain: { en: "Turn and explain", hi: "साथी को समझाओ" },
  spot_the_mistake: { en: "Spot the mistake", hi: "गलती पकड़ो" },
  cold_call: { en: "Cold call", hi: "किसी से भी पूछें" },
  volunteer_demo: { en: "Volunteer demo", hi: "स्वयंसेवक प्रदर्शन" },
  group_task: { en: "Group task", hi: "समूह कार्य" },
  story_and_predict: { en: "Story and predict", hi: "कहानी और अनुमान" },
  board_race: { en: "Board race", hi: "बोर्ड दौड़" },
  individual_practice: { en: "Solo practice", hi: "व्यक्तिगत अभ्यास" },
};

const RESOURCES: Record<ResourceLevel, { en: string; hi: string }> = {
  board: { en: "Blackboard only", hi: "केवल श्यामपट्ट" },
  everyday: { en: "Everyday things", hi: "रोज़ की चीज़ें" },
  lab: { en: "Lab equipment", hi: "प्रयोगशाला उपकरण" },
};

const L = (ui: UiLang, en: string, hi: string, ta?: string) => pick(ui, en, hi, ta);

/** Plain text of the whole plan, for the copy button. */
export function planText(res: PlanResponse): string {
  const p = res.plan;
  const T = (en: string, hi: string) => pick(p.language, en, hi);
  return [
    `${p.title} (${res.meta.minutes} ${T("min", "मिनट")})`,
    "",
    ...p.learning_outcomes.map((o) => `• ${o}`),
    "",
    `${T("Materials", "सामग्री")}: ${p.materials.length ? p.materials.join(", ") : T("blackboard and chalk only", "केवल श्यामपट्ट और चॉक")}`,
    `${T("Board", "श्यामपट्ट")}: ${p.board_plan}`,
    "",
    ...p.segments.flatMap((s) => [
      `${s.start_minute}–${s.end_minute} ${T("min", "मिनट")} · ${lbl(PHASE[s.phase], p.language)} · ${s.title}`,
      `  ${T("Teacher", "शिक्षक")}: ${s.teacher_does}`,
      ...s.say_this.map((l) => `  ${T("Say", "कहें")}: “${l.text}”`),
      `  ${T("Students", "विद्यार्थी")}: ${s.students_do}`,
      ...(s.if_no_materials?.trim() ? [`  ${T("No materials", "सामग्री न हो तो")}: ${s.if_no_materials}`] : []),
      `  ${T("Check", "जाँच")}: ${s.check}`,
      `  ${T("Watch for", "ध्यान दें")}: ${s.watch_for.risk} → ${s.watch_for.prevent}`,
    ]),
    "",
    `${T("Exit ticket", "एग्ज़िट टिकट")}: ${p.exit_ticket.join(" / ")}`,
    `${T("Homework", "गृहकार्य")}: ${p.homework}`,
    `${T("Next class", "अगली कक्षा")}: ${p.next_class_hook}`,
  ].join("\n");
}

/** The whole class as one strip, to scale. Each part jumps to its details. */
function Timeline({ segments, total, ui }: { segments: PlanSegment[]; total: number; ui: UiLang }) {
  return (
    <div>
      <div className="flex h-16 w-full gap-0.5 overflow-hidden rounded-2xl" role="list" aria-label={L(ui, "Class timeline", "कक्षा की समय-रेखा")}>
        {segments.map((s, i) => {
          const len = s.end_minute - s.start_minute;
          const ph = PHASE[s.phase];
          return (
            <motion.a
              key={i}
              role="listitem"
              href={`#part-${i + 1}`}
              onClick={jump}
              title={`${s.start_minute}–${s.end_minute} ${L(ui, "min", "मिनट")} · ${lbl(ph, ui)} · ${s.title}`}
              className="flex min-w-0 flex-col justify-center px-2 text-[0.8125rem] font-semibold leading-tight no-underline transition-[filter] hover:brightness-110 active:brightness-90 sm:px-3"
              style={{ width: `${(len / total) * 100}%`, backgroundColor: ph.tone.bg, color: ph.tone.fg }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.3, delay: Math.min(i * 0.05, 0.4) }}
            >
              <span className="truncate">{lbl(ph, ui)}</span>
              <span className="num truncate font-medium opacity-90">{len}′</span>
            </motion.a>
          );
        })}
      </div>
      <div className="num mt-1.5 flex justify-between text-sm text-muted">
        <span>0′</span>
        <span>{Math.round(total / 2)}′</span>
        <span>{total}′</span>
      </div>
    </div>
  );
}

function SegmentCard({ s, n, index, ui }: { s: PlanSegment; n: number; index: Map<string, number>; ui: UiLang }) {
  const ph = PHASE[s.phase];
  return (
    <li id={`part-${n}`} className="card scroll-mt-16 p-5 outline-none sm:p-7">
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="num rounded-full px-3 py-1 text-sm font-semibold" style={{ backgroundColor: ph.tone.bg, color: ph.tone.fg }}>
          {s.start_minute}–{s.end_minute}′ · {lbl(ph, ui)}
        </span>
        <span className="text-[0.9375rem] text-muted">
          {INTERACTION[s.interaction] ? lbl(INTERACTION[s.interaction], ui) : s.interaction}
          {s.topic && s.topic !== "all" ? ` · ${s.topic}` : ""}
        </span>
      </div>
      <h3 className="title-md mt-3">{s.title}</h3>
      <p className="mt-1 text-muted">{s.goal}</p>

      <div className="mt-5 grid gap-x-10 gap-y-5 md:grid-cols-2">
        <div className="flex flex-col gap-5">
          <Part title={L(ui, "You do", "आप क्या करें")}>
            <p>{s.teacher_does}</p>
          </Part>
          {s.say_this.length > 0 && (
            <Part title={L(ui, "Say it like this", "ऐसे कहिए")}>
              <ul className="flex flex-col gap-2">
                {s.say_this.map((l, i) => (
                  <li key={i} className="note bg-inset">
                    “{l.text}”
                    <Cites ids={l.source_ids} index={index} />
                  </li>
                ))}
              </ul>
            </Part>
          )}
        </div>
        <div className="flex flex-col gap-5">
          <Part title={L(ui, "Every student", "हर विद्यार्थी")}>
            <p>{s.students_do}</p>
          </Part>
          {s.if_no_materials?.trim() && (
            <Part title={L(ui, "No materials? Do this", "सामग्री नहीं? ऐसे करें")}>
              <p>{s.if_no_materials}</p>
            </Part>
          )}
          <Part title={L(ui, "Check before moving on", "आगे बढ़ने से पहले जाँचें")}>
            <p>{s.check}</p>
          </Part>
        </div>
      </div>
      <div className="mt-5 grid gap-2 text-[0.9375rem] md:grid-cols-2">
        <div className="note note-warn">
          <h4 className="text-sm font-semibold text-warning">{L(ui, "Attention may slip", "ध्यान भटक सकता है")}</h4>
          <p className="mt-0.5">{s.watch_for.risk}</p>
        </div>
        <div className="note note-ok">
          <h4 className="text-sm font-semibold text-success">{L(ui, "Prevent it", "पहले से रोकें")}</h4>
          <p className="mt-0.5">{s.watch_for.prevent}</p>
        </div>
      </div>
    </li>
  );
}

function Part({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div>
      <h4 className="label mb-1">{title}</h4>
      {children}
    </div>
  );
}

/** A full class session plan: timeline, every part in detail, and how to close the class. */
export function PlanView({ res }: { res: PlanResponse }) {
  const p = res.plan;
  const ui: UiLang = uiFor(p.language);
  const total = res.meta.minutes;
  const [copied, setCopied] = useState(false);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(planText(res));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked */
    }
  };

  return (
    <article lang={ui} className="arrive flex flex-col gap-6" aria-label={p.title}>
      <header className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="title-lg">{p.title}</h2>
          <p className="num mt-1.5 text-muted">
            {total} {L(ui, "minutes", "मिनट")} · {p.segments.length} {L(ui, "parts", "भाग")} · {res.meta.topics.join(" · ")}
            {res.meta.resources && ` · ${lbl(RESOURCES[res.meta.resources], ui)}`}
          </p>
        </div>
        <div className="flex gap-2 print:hidden">
          <button type="button" onClick={copy} className="btn btn-gray btn-sm">
            {copied ? L(ui, "Copied", "कॉपी हो गया") : L(ui, "Copy plan", "योजना कॉपी करें")}
          </button>
          <button type="button" onClick={(e) => printSheet(e.currentTarget)} className="btn btn-gray btn-sm">
            {L(ui, "Print", "प्रिंट")}
          </button>
        </div>
      </header>

      <WarningList warnings={res.warnings} />
      <Timeline segments={p.segments} total={total} ui={ui} />

      <section className="card grid gap-x-10 gap-y-6 p-5 sm:p-7 md:grid-cols-2">
        <div>
          <h3 className="title-sm">{L(ui, "By the end, students will be able to", "कक्षा के अंत तक विद्यार्थी यह कर सकेंगे")}</h3>
          <ul className="mt-2 list-disc space-y-1.5 pl-5 marker:text-muted">{p.learning_outcomes.map((o, i) => <li key={i}>{o}</li>)}</ul>
        </div>
        <div>
          <h3 className="title-sm">{L(ui, "Before class", "कक्षा से पहले")}</h3>
          {p.materials.length > 0 ? (
            <ul className="mt-2 flex flex-wrap gap-2">{p.materials.map((m, i) => <li key={i} className="tag">{m}</li>)}</ul>
          ) : (
            <p className="mt-2">{L(ui, "Nothing to bring: this plan needs only the blackboard and chalk.", "कुछ लाने की ज़रूरत नहीं: इस योजना के लिए केवल श्यामपट्ट और चॉक चाहिए।")}</p>
          )}
          <p className="mt-3">
            <strong className="font-semibold text-ink">{L(ui, "Board: ", "श्यामपट्ट: ")}</strong>
            {p.board_plan}
          </p>
        </div>
      </section>

      <ol className="flex flex-col gap-4">
        {p.segments.map((s, i) => (
          <SegmentCard key={i} s={s} n={i + 1} index={index} ui={ui} />
        ))}
      </ol>

      <section className="card grid gap-x-10 gap-y-6 p-5 sm:p-7 md:grid-cols-2">
        <div>
          <h3 className="title-sm">{L(ui, "Keep every student with you", "हर विद्यार्थी को साथ रखें")}</h3>
          <p className="mt-2">
            <strong className="font-semibold text-ink">{L(ui, "If someone falls behind: ", "अगर कोई पीछे रह जाए: ")}</strong>
            {p.support.struggling}
          </p>
          <p className="mt-2">
            <strong className="font-semibold text-ink">{L(ui, "Fast finishers: ", "जल्दी पूरा करने वाले: ")}</strong>
            {p.support.fast_finishers}
          </p>
        </div>
        <div>
          <h3 className="title-sm">{L(ui, "Exit ticket (from memory)", "निकास प्रश्न (याद से)")}</h3>
          <ol className="mt-2 list-decimal space-y-1.5 pl-5 marker:text-muted">{p.exit_ticket.map((q, i) => <li key={i}>{q}</li>)}</ol>
          <p className="mt-3">
            <strong className="font-semibold text-ink">{L(ui, "Homework: ", "गृहकार्य: ")}</strong>
            {p.homework}
          </p>
        </div>
      </section>
      <p className="note note-gold">
        <strong className="font-semibold">{L(ui, "End on a cliffhanger: ", "अगली कक्षा के लिए जिज्ञासा: ")}</strong>
        {p.next_class_hook}
      </p>

      {(p.research_ids?.length ?? 0) > 0 && (
        <div className="card p-2">
          <ResearchBehind ids={p.research_ids} ui={ui} />
        </div>
      )}
      <SourceList sources={res.sources} ui={ui} />
      <p className="num text-sm text-muted">
        {L(ui, "For teachers. Review the plan before class.", "शिक्षकों के लिए। कक्षा से पहले योजना जाँच लें।")} · {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
  );
}
