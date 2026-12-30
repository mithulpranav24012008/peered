"use client";

import { jump } from "@/lib/client/jump";
import { printSheet } from "@/lib/client/print-sheet";
import { pick, lbl } from "@/lib/ui-text";
import { printedChapter } from "@/lib/syllabus/printed-chapter";
import { motion } from "motion/react";
import Link from "next/link";
import { createContext, useContext, useId, useMemo, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import type { Kit } from "@/agent/schema";
import { BLOOM_LEVELS, type BloomLevel, type HookKind, type QuestionFormat, type ResetKind } from "@/lib/pedagogy/levels";
import type { KitResponse, SourceRef, Warning } from "@/agent/types";
import { SECTION_LABELS, t, type UiLang } from "./i18n";
import { LANG_NAMES, uiFor } from "@/lib/lang";
import { REFERENCES, misconceptionById } from "@/lib/pedagogy/misconceptions";
import { findingById, type Finding } from "@/lib/pedagogy/research-library";
import { publisherOf } from "@/lib/syllabus/pdf";
import { Icon } from "./ui/icon";
import { SPRING } from "./ui/motion";

const ORDER = [
  "simple_explanation",
  "engagement",
  "detailed_explanation",
  "numerical",
  "examples",
  "stories",
  "mnemonics",
  "terms",
  "misconceptions",
  "activity",
  "exam",
  "lesson_plan",
  "summary",
  "diagram",
  "links",
] as const;
type Section = (typeof ORDER)[number];

/** Prefix of the source anchors, when two lists of sources are on one page (a plan and its homework). */
export const SourceScope = createContext("source");

/** Citation chips: [1] [2] linking to the numbered source list. */
export function Cites({ ids, index }: { ids?: string[]; index: Map<string, number> }) {
  const scope = useContext(SourceScope);
  const nums = [...new Set((ids ?? []).map((id) => index.get(id)).filter((n): n is number => n != null))].sort((a, b) => a - b);
  if (!nums.length) return null;
  return (
    <span className="ml-1 inline-flex gap-1 align-[0.15em]">
      {nums.map((n) => (
        <a key={n} href={`#${scope}-${n}`} onClick={jump} className="num inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-tint-soft px-1.5 text-xs font-semibold leading-none text-tint no-underline transition-colors hover:bg-tint hover:text-on-tint" aria-label={`[${n}]`}>
          {n}
        </a>
      ))}
    </span>
  );
}

function ExtraBadge({ ui }: { ui: UiLang }) {
  return <span className="tag">{t("extra", ui)}</span>;
}

/** A numbered step: the number hangs in the margin so the text keeps one left edge. */
function Steps({ children }: { children: ReactNode[] }) {
  return (
    <ol className="flex flex-col gap-4">
      {children.map((c, i) => (
        <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
          <span className="num font-semibold text-tint" aria-hidden>{i + 1}</span>
          <div>{c}</div>
        </li>
      ))}
    </ol>
  );
}

function Bullets({ items }: { items: ReactNode[] }) {
  return <ul className="list-disc space-y-1.5 pl-5 marker:text-muted">{items.map((x, i) => <li key={i}>{x}</li>)}</ul>;
}

/** A small heading inside a section, with its content close under it. */
function Part({ title, children }: { title: ReactNode; children: ReactNode }) {
  return (
    <div>
      <h4 className="title-sm mb-2">{title}</h4>
      {children}
    </div>
  );
}

const BLOOM_LABELS: Record<BloomLevel, { en: string; hi: string; ta?: string }> = {
  remember: { en: "Remember", hi: "स्मरण" },
  understand: { en: "Understand", hi: "बोध" },
  apply: { en: "Apply", hi: "अनुप्रयोग" },
  analyse: { en: "Analyse", hi: "विश्लेषण" },
  evaluate: { en: "Evaluate", hi: "मूल्यांकन" },
  create: { en: "Create", hi: "सृजन" },
};

const FORMAT_LABELS: Record<QuestionFormat, { en: string; hi: string; ta?: string }> = {
  mcq: { en: "MCQ", hi: "बहुविकल्पी" },
  assertion_reason: { en: "Assertion–Reason", hi: "अभिकथन–कारण" },
  short_answer: { en: "Short answer", hi: "लघु उत्तर" },
  long_answer: { en: "Long answer", hi: "दीर्घ उत्तर" },
  case_based: { en: "Case-based", hi: "केस आधारित" },
};

const HOOK_LABELS: Record<HookKind, { en: string; hi: string; ta?: string }> = {
  puzzle: { en: "Puzzle", hi: "पहेली" },
  prediction: { en: "Predict", hi: "अनुमान" },
  surprising_fact: { en: "Surprising fact", hi: "चौंकाने वाला तथ्य" },
  everyday_mystery: { en: "Everyday mystery", hi: "रोज़ का रहस्य" },
  demo: { en: "Demonstration", hi: "प्रदर्शन" },
  story: { en: "Story", hi: "कहानी" },
};

const RESET_LABELS: Record<ResetKind, { en: string; hi: string; ta?: string }> = {
  think_pair_share: { en: "Think–pair–share", hi: "सोचो–जोड़ी–बताओ" },
  predict_then_check: { en: "Predict, then check", hi: "अनुमान, फिर जाँच" },
  quick_poll: { en: "Quick poll", hi: "त्वरित मतदान" },
  show_me_board: { en: "Show-me board", hi: "स्लेट पर दिखाओ" },
  turn_and_explain: { en: "Turn and explain", hi: "साथी को समझाओ" },
  spot_the_mistake: { en: "Spot the mistake", hi: "गलती पकड़ो" },
};

/** The main part of the hook tab: where in this lesson students tend to drift, and how to keep them. */
function DistractionPoints({ points, ui }: { points: NonNullable<Kit["engagement"]>["distraction_points"]; ui: UiLang }) {
  if (!points?.length) return null;
  return (
    <section aria-labelledby="drift-heading">
      <h4 id="drift-heading" className="title-md">
        {pick(ui, "Where students may get distracted, and how to stop it", "विद्यार्थियों का ध्यान कहाँ भटक सकता है, और कैसे रोकें")}
      </h4>
      <p className="mt-1 text-[0.9375rem] text-muted">{pick(ui, "For this lesson, in a 40-minute period, in time order.", "40 मिनट के पीरियड में, इस पाठ के लिए, समय के क्रम में।")}</p>
      <ol className="mt-4 flex flex-col divide-y divide-line">
        {points.map((d, i) => {
          const f = findingById(d.research_id);
          return (
            <li key={i} className="grid gap-x-5 gap-y-2 py-5 first:pt-0 last:pb-0 sm:grid-cols-[4.5rem_minmax(0,1fr)]">
              <p className="flex items-baseline gap-1.5 sm:block">
                <span className="num text-2xl font-bold leading-none tracking-tight text-tint">~{d.at_minute}</span>
                <span className="text-sm text-muted sm:mt-1 sm:block">{pick(ui, "Minute", "मिनट")}</span>
              </p>
              <div className="min-w-0">
                <p className="title-sm">{d.moment}</p>
                <p className="mt-1 text-muted">
                  <strong className="font-semibold text-ink">{pick(ui, "Why: ", "क्यों: ")}</strong>
                  {d.why}
                </p>
                <dl className="mt-3 grid gap-2 text-[0.9375rem] md:grid-cols-3">
                  <div className="note note-warn">
                    <dt className="text-sm font-semibold text-warning">{pick(ui, "Warning signs", "संकेत")}</dt>
                    <dd className="mt-0.5">{d.warning_signs}</dd>
                  </div>
                  <div className="note note-ok">
                    <dt className="text-sm font-semibold text-success">{pick(ui, "Prevent it", "पहले से रोकें")}</dt>
                    <dd className="mt-0.5">{d.prevent}</dd>
                  </div>
                  <div className="note bg-inset">
                    <dt className="text-sm font-semibold text-muted">{pick(ui, "If it happens", "अगर हो जाए")}</dt>
                    <dd className="mt-0.5">{d.if_it_happens}</dd>
                  </div>
                </dl>
                {f && (
                  <p className="mt-3 text-sm text-muted" lang="en">
                    {f.finding}{" "}
                    <a href={REFERENCES[f.ref].url} target="_blank" rel="noreferrer" className="link">
                      {REFERENCES[f.ref].short} ↗
                    </a>
                  </p>
                )}
              </div>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** The studies behind a hook section: the finding, who was studied, and a link to the paper. */
export function ResearchBehind({ ids, ui }: { ids?: string[]; ui: UiLang }) {
  const list = (ids ?? []).map(findingById).filter((f): f is Finding => Boolean(f));
  if (!list.length) return null;
  return (
    <details className="inset px-4 py-3" aria-label={pick(ui, "The research behind this", "इसके पीछे का शोध")}>
      <summary className="flex min-h-8 items-center justify-between gap-3 font-semibold text-ink">
        {pick(ui, "The research behind this", "इसके पीछे का शोध")}
        <Icon name="chevron" size={16} className="chevron text-muted" />
      </summary>
      <ul className="mt-2 flex flex-col gap-4 text-[0.9375rem]" lang="en">
        {list.map((f) => {
          const r = REFERENCES[f.ref];
          return (
            <li key={f.id}>
              <p>{f.finding}</p>
              <p className="mt-0.5 text-sm text-muted">
                {r.short} · {f.who} ·{" "}
                <a href={r.url} target="_blank" rel="noreferrer" className="link">
                  {pick(ui, "Paper", "शोधपत्र")} ↗
                </a>
              </p>
              <p className="mt-0.5 text-sm text-muted">“{f.quote}”</p>
            </li>
          );
        })}
      </ul>
      <p className="mt-3 pb-1 text-sm text-muted">
        {pick(ui, "Quotes are from each paper's published abstract. Most studies were with college students; adapt them to your class.", "उद्धरण शोधपत्र के प्रकाशित सार (abstract) से हैं। अधिकांश अध्ययन कॉलेज विद्यार्थियों पर हुए; इन्हें अपनी कक्षा के अनुसार ढालें।")}
      </p>
    </details>
  );
}

/** "Documented in research" note under a misconception, with the study it comes from. */
function ResearchNote({ id, ui }: { id?: string; ui: UiLang }) {
  const r = misconceptionById(id);
  if (!r) return null;
  const refs = r.refs.map((k) => REFERENCES[k]);
  return (
    <details className="mt-2 text-sm text-muted">
      <summary className="font-medium underline decoration-dotted underline-offset-4">
        {pick(ui, "Documented in research", "शोध में दर्ज")}: {refs.map((x) => x.short).join("; ")}
      </summary>
      <p className="mt-1" lang="en">{r.note}</p>
      <ul className="mt-1 list-disc pl-5" lang="en">
        {refs.map((x) => (
          <li key={x.short}>
            {x.full}{" "}
            <a href={x.url} target="_blank" rel="noreferrer" className="link">
              {pick(ui, "Source", "स्रोत")} ↗
            </a>
          </li>
        ))}
      </ul>
      <p className="mt-1">
        {r.check === "abstract"
          ? pick(ui, "Citation checked; this finding is stated in the paper's abstract.", "संदर्भ जाँचा गया; यह निष्कर्ष शोधपत्र के सार (abstract) में दिया गया है।")
          : pick(ui, "Citation checked, and the study is about students' ideas on this topic; this exact finding has not yet been checked against the full text.", "संदर्भ जाँचा गया और यह इसी टॉपिक पर विद्यार्थियों की धारणाओं का अध्ययन है, पर यह विशेष निष्कर्ष अभी पूरे पाठ से नहीं जाँचा गया।")}
      </p>
    </details>
  );
}

/** How the practice questions spread across Bloom's levels. */
function BloomSpread({ levels, ui }: { levels: (BloomLevel | undefined)[]; ui: UiLang }) {
  const used = new Set(levels);
  if (!used.size) return null;
  return (
    <div className="flex flex-wrap items-center gap-1.5 text-sm text-muted">
      <span className="mr-1">{pick(ui, "Thinking levels (Bloom):", "चिंतन स्तर (ब्लूम):")}</span>
      {BLOOM_LEVELS.map((l) => (
        <span key={l} className={`tag ${used.has(l) ? "tag-tint" : "opacity-60"}`}>
          {lbl(BLOOM_LABELS[l], ui)}
        </span>
      ))}
    </div>
  );
}

/** "By the end, students will be able to…" for the whole kit. */
function Outcomes({ res, langs, ui }: { res: KitResponse; langs: ("en" | "hi" | "ta")[]; ui: UiLang }) {
  const lists = langs.map((l) => [l, res.kits[l]?.learning_outcomes ?? []] as const).filter(([, o]) => o.length);
  if (!lists.length) return null;
  return (
    <section aria-label={pick(ui, "Learning outcomes", "अधिगम परिणाम")}>
      <h3 className="label">{pick(ui, "Learning outcomes", "अधिगम परिणाम")}</h3>
      <div className={`mt-1.5 grid gap-4 ${lists.length > 1 ? "lg:grid-cols-2" : ""}`}>
        {lists.map(([l, o]) => (
          <ul key={l} lang={l} className="list-disc space-y-1 pl-5 text-ink marker:text-muted">{o.map((x, i) => <li key={i}>{x}</li>)}</ul>
        ))}
      </div>
    </section>
  );
}

/** Renders one section of one kit. */
function SectionBody({ kit, section, index, ui, query }: { kit: Kit; section: Section; index: Map<string, number>; ui: UiLang; query?: string }) {
  switch (section) {
    case "engagement": {
      const g = kit.engagement;
      if (!g) return null;
      const legacyDrift = (g as { why_students_drift?: { reason: string; fix: string }[] }).why_students_drift ?? [];
      return (
        <div className="flex flex-col gap-8">
          {query && (
            <p className="text-muted">
              {pick(ui, "How to hook your students on: ", "इस पर विद्यार्थियों को कैसे जोड़ें: ")}
              <q className="font-medium text-ink">{query}</q>
            </p>
          )}
          <DistractionPoints points={g.distraction_points ?? []} ui={ui} />

          {/* The opening line of the class: the one block of full colour in a kit. */}
          <div className="hero-block rounded-[18px] p-6 sm:p-8">
            <p className="text-[0.9375rem] font-semibold text-gold">
              {pick(ui, "First 2 minutes · ", "पहले 2 मिनट · ")}
              {HOOK_LABELS[g.hook.kind] ? lbl(HOOK_LABELS[g.hook.kind], ui) : g.hook.kind}
            </p>
            <p className="mt-2 text-xl font-medium leading-relaxed text-white">
              {g.hook.text}
              <Cites ids={g.hook.source_ids} index={index} />
            </p>
            <p className="mt-4 text-white/85">
              <strong className="font-semibold text-white">{pick(ui, "Pay it off: ", "जवाब कब मिलेगा: ")}</strong>
              {g.hook.payoff}
            </p>
          </div>

          <Part title={pick(ui, "Why it matters to them", "यह उनके लिए क्यों मायने रखता है")}>
            <Bullets items={g.why_it_matters} />
          </Part>

          <Part title={pick(ui, "Say it like this", "ऐसे समझाइए (शिक्षक के शब्द)")}>
            <ol className="flex flex-col gap-2">
              {g.teacher_talk.map((l, i) => (
                <li key={i} className="note bg-inset">
                  “{l.text}”
                  <Cites ids={l.source_ids} index={index} />
                </li>
              ))}
            </ol>
          </Part>

          <Part title={pick(ui, "Attention resets", "ध्यान वापस लाने के पल")}>
            <ol className="divide-y divide-line">
              {[...g.attention_resets].sort((a, z) => a.at_minute - z.at_minute).map((r, i) => (
                <li key={i} className="grid gap-x-5 gap-y-1 py-3 sm:grid-cols-[6rem_minmax(0,1fr)]">
                  <p className="num font-semibold text-tint">{pick(ui, `Minute ${r.at_minute}`, `मिनट ${r.at_minute}`)}</p>
                  <div>
                    <p className="font-semibold text-ink">{RESET_LABELS[r.kind] ? lbl(RESET_LABELS[r.kind], ui) : r.kind}</p>
                    <p>{r.prompt}</p>
                  </div>
                </li>
              ))}
            </ol>
          </Part>

          {/* Kits saved before distraction points existed have this shorter list instead. */}
          {legacyDrift.length > 0 && (
            <Part title={pick(ui, "Why students drift here, and what to do", "विद्यार्थी क्यों भटकते हैं, और आप क्या करें")}>
              <ul className="divide-y divide-line">
                {legacyDrift.map((d, i) => (
                  <li key={i} className="grid gap-1 py-2.5 sm:grid-cols-2 sm:gap-6">
                    <span className="text-muted">{d.reason}</span>
                    <span>{d.fix}</span>
                  </li>
                ))}
              </ul>
            </Part>
          )}

          <p className="note note-gold">
            <strong className="font-semibold">{pick(ui, "End on a cliffhanger: ", "अगली कक्षा के लिए जिज्ञासा: ")}</strong>
            {g.cliffhanger}
          </p>
          <ResearchBehind ids={g.research_ids} ui={ui} />
        </div>
      );
    }
    case "simple_explanation":
      return kit.simple_explanation ? (
        <p className="max-w-[68ch] text-xl leading-relaxed text-ink">
          {kit.simple_explanation.text}
          <Cites ids={kit.simple_explanation.source_ids} index={index} />
        </p>
      ) : null;
    case "detailed_explanation":
      return (
        <div className="max-w-[72ch]">
          <Steps>
            {(kit.detailed_explanation ?? []).map((s, i) => (
              <span key={i}>
                {s.text}
                <Cites ids={s.source_ids} index={index} />
              </span>
            ))}
          </Steps>
        </div>
      );
    case "numerical": {
      const n = kit.numerical;
      if (!n) return null;
      return (
        <div className="flex flex-col gap-5">
          {n.given.length > 0 && (
            <ul className="flex flex-wrap gap-2">
              {n.given.map((g, i) => (
                <li key={i} className="tag tag-tint">{g}</li>
              ))}
            </ul>
          )}
          <p className="note bg-inset text-center text-lg font-semibold text-ink">{n.formula}</p>
          <Steps>{n.steps}</Steps>
          <p className="note note-ok text-lg font-semibold">
            {n.answer}
            <Cites ids={n.source_ids} index={index} />
          </p>
        </div>
      );
    }
    case "examples":
      return (
        <div className="divide-y divide-line">
          {kit.examples?.map((e, i) => (
            <div key={i} className="grid gap-x-8 gap-y-1 py-5 first:pt-0 last:pb-0 md:grid-cols-[13rem_minmax(0,1fr)]">
              <h4 className="title-sm">{e.title}</h4>
              <div>
                <p>
                  {e.body}
                  <Cites ids={e.source_ids} index={index} />
                </p>
                <p className="mt-1.5 text-[0.9375rem] text-muted">{e.why_it_fits}</p>
              </div>
            </div>
          ))}
        </div>
      );
    case "stories":
      return (
        <div className="flex max-w-[72ch] flex-col gap-8">
          {kit.stories?.map((s, i) => (
            <div key={i}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <h4 className="title-md">{s.title}</h4>
                <ExtraBadge ui={ui} />
              </div>
              <p className="mt-2 text-[1.0625rem] leading-relaxed">{s.body}</p>
              <p className="mt-2 text-[0.9375rem] text-muted">{s.why_it_fits}</p>
            </div>
          ))}
        </div>
      );
    case "mnemonics":
      return (
        <div className="flex flex-col gap-8">
          {kit.mnemonics?.map((m, i) => (
            <div key={i}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                <p className="title-lg text-tint">{m.phrase}</p>
                <ExtraBadge ui={ui} />
              </div>
              <ol className="mt-3 flex flex-wrap gap-2">
                {m.expands_to.map((x, k) => (
                  <li key={k} className="tag tag-gold px-3 py-1 text-[0.9375rem]">{x}</li>
                ))}
              </ol>
              <p className="mt-3 text-muted">{m.how_to_use}</p>
            </div>
          ))}
        </div>
      );
    case "terms":
      return (
        <dl className="divide-y divide-line">
          {kit.terms?.map((x, i) => (
            <div key={i} className="grid gap-x-8 gap-y-1 py-4 first:pt-0 last:pb-0 md:grid-cols-[13rem_minmax(0,1fr)]">
              <dt className="font-semibold text-ink">
                {x.term}
                {x.english_term && x.english_term !== x.term ? <span className="block text-sm font-normal text-muted">{x.english_term}</span> : null}
              </dt>
              <dd>
                {x.definition}
                <Cites ids={x.source_ids} index={index} />
              </dd>
            </div>
          ))}
        </dl>
      );
    case "misconceptions":
      return (
        <div className="flex flex-col gap-4">
          {kit.misconceptions?.map((m, i) => (
            <div key={i} className="grid overflow-hidden rounded-[14px] md:grid-cols-2">
              <div className="bg-danger-soft px-5 py-4">
                <p className="text-sm font-semibold text-danger">{pick(ui, "Students often think", "भ्रांति")}</p>
                <p className="mt-1 text-ink">{m.wrong}</p>
                <ResearchNote id={m.research_id} ui={ui} />
              </div>
              <div className="bg-success-soft px-5 py-4">
                <p className="text-sm font-semibold text-success">{pick(ui, "Actually", "सही बात")}</p>
                <p className="mt-1 text-ink">
                  {m.correct}
                  <Cites ids={m.source_ids} index={index} />
                </p>
              </div>
            </div>
          ))}
        </div>
      );
    case "activity": {
      const a = kit.activity;
      if (!a) return null;
      return (
        <div className="flex flex-col gap-5">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <h4 className="title-md">{a.title}</h4>
            <span className="num text-muted">{a.minutes} {pick(ui, "min", "मिनट")}</span>
          </div>
          {a.materials.length > 0 && (
            <ul className="flex flex-wrap gap-2">{a.materials.map((m, i) => <li key={i} className="tag">{m}</li>)}</ul>
          )}
          <Steps>{a.steps}</Steps>
          <p className="note note-warn">
            <strong className="font-semibold">{pick(ui, "Safety: ", "सुरक्षा: ")}</strong>
            {a.safety}
          </p>
          <p>
            <strong className="font-semibold text-ink">{pick(ui, "Check question: ", "जाँच प्रश्न: ")}</strong>
            {a.check_question}
          </p>
        </div>
      );
    }
    case "exam": {
      const e = kit.exam;
      if (!e) return null;
      const marks = [...new Set(e.questions.map((q) => q.marks))].sort((a, b) => a - b);
      return (
        <div className="flex flex-col gap-7">
          {marks.map((m) => (
            <Part key={m} title={<>{m} {pick(ui, m === 1 ? "mark" : "marks", "अंक")}</>}>
              <ol className="divide-y divide-line">
                {e.questions.filter((q) => q.marks === m).map((q, i) => (
                  <li key={i} className="grid grid-cols-[1.75rem_minmax(0,1fr)] py-3">
                    <span className="num font-semibold text-tint">{i + 1}</span>
                    <div>
                      <p className="text-ink">{q.question}</p>
                      {(q.level || q.format) && (
                        <p className="mt-0.5 text-sm text-muted">
                          {[q.format && lbl(FORMAT_LABELS[q.format], ui), q.level && lbl(BLOOM_LABELS[q.level], ui)].filter(Boolean).join(" · ")}
                        </p>
                      )}
                    </div>
                  </li>
                ))}
              </ol>
            </Part>
          ))}
          <div className="inset px-5 py-4">
            <h4 className="title-sm">{pick(ui, "Model answer outline", "आदर्श उत्तर की रूपरेखा")}</h4>
            <p className="mb-2 mt-1 text-muted">{e.model_answer.question}</p>
            <Bullets items={e.model_answer.points} />
          </div>
          <BloomSpread levels={e.questions.map((q) => q.level).filter(Boolean)} ui={ui} />
          <p className="text-sm text-muted">{pick(ui, "Practice questions written for this kit — not from real board papers.", "अभ्यास प्रश्न — वास्तविक बोर्ड प्रश्नपत्रों से नहीं।")}</p>
        </div>
      );
    }
    case "lesson_plan": {
      const p = kit.lesson_plan;
      if (!p) return null;
      return (
        <div className="flex flex-col gap-7">
          <Part title={pick(ui, "Objectives", "उद्देश्य")}>
            <Bullets items={p.objectives} />
          </Part>
          {p.prior_knowledge && (
            <Part title={pick(ui, "Start from what they know", "पूर्व ज्ञान से जोड़ें")}>
              <p>{p.prior_knowledge}</p>
            </Part>
          )}
          <ol className="divide-y divide-line">
            {p.phases.map((ph, i) => (
              <li key={i} className="grid gap-x-5 gap-y-1 py-4 first:pt-0 sm:grid-cols-[5rem_minmax(0,1fr)]">
                <p className="num font-semibold text-tint">{ph.minutes} {pick(ui, "min", "मिनट")}</p>
                <div>
                  <p className="font-semibold text-ink">{ph.title}</p>
                  <p>{ph.teacher_does}</p>
                </div>
              </li>
            ))}
          </ol>
          {p.exit_ticket && (
            <p className="note note-gold">
              <strong className="font-semibold">{pick(ui, "Exit ticket: ", "निकास प्रश्न: ")}</strong>
              {p.exit_ticket}
            </p>
          )}
          <p className="num text-muted">{pick(ui, "Total", "कुल")}: {p.minutes} {pick(ui, "min", "मिनट")}</p>
        </div>
      );
    }
    case "summary":
    case "links": {
      const items = section === "summary" ? kit.summary : kit.links;
      return (
        <div className="max-w-[72ch]">
          <Bullets
            items={(items ?? []).map((s, i) => (
              <span key={i}>
                {s.text}
                <Cites ids={s.source_ids} index={index} />
              </span>
            ))}
          />
        </div>
      );
    }
    case "diagram": {
      const d = kit.diagram;
      if (!d) return null;
      return (
        <div className="flex flex-col gap-5">
          <h4 className="title-md">
            {d.name}
            <Cites ids={d.source_ids} index={index} />
          </h4>
          <ul className="flex flex-wrap gap-2">{d.labels.map((l, i) => <li key={i} className="tag tag-tint">{l}</li>)}</ul>
          <Steps>{d.drawing_steps}</Steps>
        </div>
      );
    }
  }
}

/** Plain text of a section, for the copy button. */
export function sectionText(kit: Kit, section: Section): string {
  const k = kit;
  const T = (en: string, hi: string) => pick(kit.language, en, hi);
  switch (section) {
    case "engagement":
      return k.engagement
        ? [
            ...(k.engagement.distraction_points ?? []).map((d) => `~${T("Minute", "मिनट")} ${d.at_minute} — ${d.moment}. ${T("Why", "क्यों")}: ${d.why} ${T("Signs", "संकेत")}: ${d.warning_signs} ${T("Prevent", "रोकथाम")}: ${d.prevent} ${T("If it happens", "अगर हो जाए")}: ${d.if_it_happens}`),
            `${T("Hook", "जिज्ञासा")}: ${k.engagement.hook.text}`,
            `${T("Why it matters", "यह क्यों ज़रूरी है")}: ${k.engagement.why_it_matters.join(" ")}`,
            ...k.engagement.teacher_talk.map((l) => `“${l.text}”`),
            ...k.engagement.attention_resets.map((r) => `${T("Minute", "मिनट")} ${r.at_minute} (${lbl(RESET_LABELS[r.kind] ?? { en: r.kind.replace(/_/g, " "), hi: r.kind.replace(/_/g, " ") }, kit.language)}): ${r.prompt}`),
            `${T("Cliffhanger", "अगली बार के लिए जिज्ञासा")}: ${k.engagement.cliffhanger}`,
            ...(k.engagement.research_ids ?? []).map(findingById).filter(Boolean).map((f) => `${T("Research", "शोध")}: ${f!.finding} (${REFERENCES[f!.ref].short})`),
          ].join("\n")
        : "";
    case "simple_explanation":
      return k.simple_explanation?.text ?? "";
    case "detailed_explanation":
      return (k.detailed_explanation ?? []).map((s, i) => `${i + 1}. ${s.text}`).join("\n");
    case "numerical":
      return k.numerical ? [...k.numerical.given, k.numerical.formula, ...k.numerical.steps.map((s, i) => `${i + 1}. ${s}`), k.numerical.answer].join("\n") : "";
    case "examples":
      return (k.examples ?? []).map((e) => `${e.title}: ${e.body}`).join("\n\n");
    case "stories":
      return (k.stories ?? []).map((s) => `${s.title}\n${s.body}`).join("\n\n");
    case "mnemonics":
      return (k.mnemonics ?? []).map((m) => `${m.phrase}\n→ ${m.expands_to.join(", ")}`).join("\n\n");
    case "terms":
      return (k.terms ?? []).map((x) => `${x.term}${x.english_term && x.english_term !== x.term ? ` (${x.english_term})` : ""}: ${x.definition}`).join("\n");
    case "misconceptions":
      return (k.misconceptions ?? []).map((m) => `✗ ${m.wrong}\n✓ ${m.correct}`).join("\n\n");
    case "activity":
      return k.activity ? [`${k.activity.title} (${k.activity.minutes} ${T("min", "मिनट")})`, ...k.activity.steps.map((s, i) => `${i + 1}. ${s}`), `${T("Safety", "सुरक्षा")}: ${k.activity.safety}`, `${T("Check", "जाँच")}: ${k.activity.check_question}`].join("\n") : "";
    case "exam":
      return k.exam ? k.exam.questions.map((q) => `[${q.marks}${q.level ? ` · ${lbl(BLOOM_LABELS[q.level], kit.language)}` : ""}] ${q.question}`).concat(k.exam.model_answer?.points?.length ? [`\n${T("Answer", "उत्तर")}: ${k.exam.model_answer.question}`, ...k.exam.model_answer.points.map((p) => `• ${p}`)] : []).join("\n") : "";
    case "lesson_plan":
      return k.lesson_plan
        ? [
            ...k.lesson_plan.objectives.map((o) => `• ${o}`),
            k.lesson_plan.prior_knowledge ? `${T("Prior knowledge", "पूर्व ज्ञान")}: ${k.lesson_plan.prior_knowledge}` : "",
            ...k.lesson_plan.phases.map((p) => `${p.minutes} ${T("min", "मिनट")} — ${p.title}: ${p.teacher_does}`),
            k.lesson_plan.exit_ticket ? `${T("Exit ticket", "एग्ज़िट टिकट")}: ${k.lesson_plan.exit_ticket}` : "",
          ]
            .filter(Boolean)
            .join("\n")
        : "";
    case "summary":
      return (k.summary ?? []).map((s) => `• ${s.text}`).join("\n");
    case "links":
      return (k.links ?? []).map((s) => `• ${s.text}`).join("\n");
    case "diagram":
      return k.diagram ? [k.diagram.name, k.diagram.labels.join(", "), ...k.diagram.drawing_steps].join("\n") : "";
  }
}

function hasSection(kit: Kit | undefined, s: Section): boolean {
  const v = kit?.[s];
  return Array.isArray(v) ? v.length > 0 : Boolean(v);
}

export function WarningList({ warnings }: { warnings: Warning[] }) {
  if (!warnings.length) return null;
  return (
    <div className="flex flex-col gap-2" role="status">
      {warnings.map((w, i) =>
        w.details?.length ? (
          <details key={i} className="note note-warn">
            <summary className="flex items-center justify-between gap-3 font-medium">
              {w.message}
              <Icon name="chevron" size={16} className="chevron text-warning" />
            </summary>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-[0.9375rem]">{w.details.slice(0, 6).map((d, k) => <li key={k}>{d}</li>)}</ul>
          </details>
        ) : (
          <p key={i} className="note note-warn font-medium">{w.message}</p>
        ),
      )}
    </div>
  );
}

/** First page number of a source ("6–7" → 6), or null. */
export function firstPage(pages: string | undefined): number | null {
  const m = pages?.match(/\d+/);
  return m ? Number(m[0]) : null;
}

/**
 * Links to the exact page a source cites: the official NCERT chapter PDF opened at that page (#page=N, which
 * browser PDF viewers honour; page numbers are positions in the chapter PDF), and the same page in our reader.
 * Built from the page numbers, so kits saved before these links existed get them too.
 */
export function sourceLinks(s: SourceRef): { pdf: string | null; reader: string | null; page: number | null } {
  const page = firstPage(s.pages);
  const base = s.source_url ? s.source_url.split("#")[0] : null;
  const isChapterPdf = Boolean(base?.endsWith(".pdf"));
  return {
    page,
    pdf: base ? (isChapterPdf && page ? `${base}#page=${page}` : base) : null,
    reader: s.chapter != null ? `/syllabus/${s.book_code}/${s.chapter}${page ? `#page-${page}` : ""}` : null,
  };
}

function SourceLinks({ source, ui }: { source: SourceRef; ui: UiLang }) {
  const { pdf, reader, page } = sourceLinks(source);
  return (
    <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
      {pdf && (
        <a href={pdf} target="_blank" rel="noreferrer" className="link">
          {page ? (publisherOf(source.book_code) === "CBSE" ? pick(ui, `Open CBSE PDF at page ${page} ↗`, `CBSE PDF, पृष्ठ ${page} खोलें ↗`) : pick(ui, `Open NCERT PDF at page ${page} ↗`, `NCERT PDF, पृष्ठ ${page} खोलें ↗`)) : "ncert.nic.in ↗"}
        </a>
      )}
      {reader && (
        <Link href={reader} className="link">
          {pick(ui, "Read it here", "यहीं पढ़ें")}
        </Link>
      )}
    </span>
  );
}

export function SourceList({ sources, ui }: { sources: SourceRef[]; ui: UiLang }) {
  const scope = useContext(SourceScope);
  return (
    <section aria-labelledby={`${scope}-heading`} className="card p-5 sm:p-7">
      <h3 id={`${scope}-heading`} className="title-md">{t("sources", ui)}</h3>
      <ol className="mt-3 divide-y divide-line">
        {sources.map((s, i) => (
          <li key={s.id} id={`${scope}-${i + 1}`} className="grid scroll-mt-20 grid-cols-[1.75rem_minmax(0,1fr)] rounded-lg py-3 text-[0.9375rem] transition-colors duration-500 outline-none focus:bg-tint-soft">
            <span className="num pl-1 font-semibold text-tint">{i + 1}</span>
            <div className="flex min-w-0 flex-wrap items-start justify-between gap-x-6 gap-y-1">
              <p className="min-w-0">
                <span className="font-medium text-ink">
                  {s.chapter != null ? `${t("chapter", ui)} ${printedChapter(s.book_code, s.chapter)}: ` : ""}
                  {s.chapter_title}
                </span>
                <span className="block text-sm text-muted">
                  {t("class", ui)} {s.class} · {s.subject}
                  {s.book_title && s.book_title !== s.subject ? ` · ${s.book_title}` : ""}
                  {s.pages ? ` · ${t("pages", ui)} ${s.pages}` : ""}
                  {s.quality !== "ok" ? " · OCR" : ""}
                </span>
              </p>
              <SourceLinks source={s} ui={ui} />
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}

export function KitView({ res, ui, query, actions }: { res: KitResponse; ui: UiLang; query?: string; /** Buttons that change this kit, shown under its title. */ actions?: ReactNode }) {
  const langs = (["en", "hi", "ta"] as const).filter((l) => res.kits[l]);
  const first = res.kits[langs[0]];
  const sections = ORDER.filter((s) => langs.some((l) => hasSection(res.kits[l], s)));
  const [active, setActive] = useState<Section>(sections[0] ?? "simple_explanation");
  const [copied, setCopied] = useState(false);
  const id = useId();
  const tabRefs = useRef<(HTMLButtonElement | null)[]>([]);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);
  const gradeNote = langs.map((l) => res.kits[l]?.grade_note).find((g) => g?.trim());

  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = sections.indexOf(active);
    const next = e.key === "ArrowRight" || e.key === "ArrowDown" ? i + 1 : e.key === "ArrowLeft" || e.key === "ArrowUp" ? i - 1 : e.key === "Home" ? 0 : e.key === "End" ? sections.length - 1 : null;
    if (next == null) return;
    e.preventDefault();
    const n = (next + sections.length) % sections.length;
    setActive(sections[n]);
    tabRefs.current[n]?.focus();
  };

  const copy = async () => {
    const text = langs.map((l) => sectionText(res.kits[l]!, active)).filter(Boolean).join("\n\n");
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* clipboard blocked: nothing to do */
    }
  };

  // On a phone the section names sit in one row: keep the chosen one in view.
  const choose = (section: Section, el: HTMLElement) => {
    setActive(section);
    const row = el.parentElement;
    row?.scrollTo({ left: el.offsetLeft - row.clientWidth / 2 + el.clientWidth / 2, behavior: "smooth" });
  };

  return (
    <article className="flex flex-col gap-6" aria-label={first?.topic}>
      <header className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
          <div className="min-w-0 flex-1 basis-72">
            <h2 className={query ? "title-lg" : "title-xl"} lang={langs[0]}>
              {langs.map((l) => res.kits[l]?.topic).join(" · ")}
            </h2>
            <p className="mt-1.5 text-muted">{res.sources[0] ? `${t("class", ui)} ${res.sources[0].class} · ${res.sources[0].subject} · ${res.sources[0].chapter_title}` : null}</p>
          </div>
          <div className="flex gap-2 print:hidden">
            <button type="button" onClick={copy} className="btn btn-gray btn-sm">
              {copied ? t("copied", ui) : t("copy", ui)}
            </button>
            <button type="button" onClick={(e) => printSheet(e.currentTarget)} className="btn btn-gray btn-sm">
              {t("print", ui)}
            </button>
          </div>
        </div>
        {actions}
        {gradeNote && <p className="note note-tint">{gradeNote}</p>}
        <Outcomes res={res} langs={langs} ui={ui} />
        <WarningList warnings={res.warnings} />
      </header>

      <div className="grid items-start gap-4 lg:grid-cols-[11.5rem_minmax(0,1fr)] lg:gap-6">
        <div
          role="tablist"
          aria-label={pick(ui, "Kit sections", "किट के भाग")}
          onKeyDown={onKey}
          className="scroll-x sticky top-12 z-10 -mx-4 flex gap-1 bg-ground/90 px-4 py-2 backdrop-blur-xl sm:-mx-8 sm:px-8 lg:top-16 lg:mx-0 lg:flex-col lg:overflow-visible lg:bg-transparent lg:p-0 lg:backdrop-blur-none print:hidden"
        >
          {sections.map((s, i) => (
            <button
              key={s}
              ref={(el) => {
                tabRefs.current[i] = el;
              }}
              type="button"
              role="tab"
              id={`tab-${s}`}
              aria-selected={active === s}
              aria-controls={`panel-${s}`}
              tabIndex={active === s ? 0 : -1}
              onClick={(e) => choose(s, e.currentTarget)}
              className={`relative flex min-h-10 shrink-0 items-center whitespace-nowrap rounded-full px-4 text-[0.9375rem] transition-colors active:opacity-70 lg:rounded-xl lg:px-3.5 ${active === s ? "font-semibold text-on-tint" : "font-medium text-muted hover:text-ink"}`}
            >
              {active === s && <motion.span layoutId={`tab-thumb-${id}`} transition={SPRING} className="absolute inset-0 bg-tint" style={{ borderRadius: 12 }} aria-hidden />}
              <span className="relative">{lbl(SECTION_LABELS[s], ui)}</span>
            </button>
          ))}
        </div>

        {/* Screen: the active section. Print: every section. */}
        <div className="min-w-0">
          {sections.map((s) => (
            <div key={s} role="tabpanel" id={`panel-${s}`} aria-labelledby={`tab-${s}`} className={`${active === s ? "arrive block" : "hidden"} card p-5 sm:p-8 print:mb-4 print:block print:break-inside-avoid`}>
              <h3 className="sr-only print:not-sr-only print:mb-3 print:text-lg print:font-bold">{lbl(SECTION_LABELS[s], ui)}</h3>
              <div className={`grid gap-8 ${langs.length > 1 ? "xl:grid-cols-2" : ""}`}>
                {langs.map((l) =>
                  hasSection(res.kits[l], s) ? (
                    <div key={l} lang={l} className="min-w-0">
                      {langs.length > 1 && <p className="label mb-2">{LANG_NAMES[l]}</p>}
                      <SectionBody kit={res.kits[l]!} section={s} index={index} ui={uiFor(l)} query={query ?? (res as { query?: string }).query} />
                    </div>
                  ) : null,
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      <SourceList sources={res.sources} ui={ui} />
      <p className="num text-sm text-muted">
        {t("modelNote", ui)}: {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
  );
}
