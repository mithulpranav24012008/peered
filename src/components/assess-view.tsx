"use client";

import { printSheet } from "@/lib/client/print-sheet";
import { pick, lbl } from "@/lib/ui-text";
import { uiFor } from "@/lib/lang";
import { useMemo, useState, type ReactNode } from "react";
import type { HomeworkResponse, TestResponse } from "@/agent/assess";
import { blueprint, totalMarks } from "@/agent/paper";
import type { BloomLevel } from "@/lib/pedagogy/levels";
import { Cites, SourceList, SourceScope, WarningList } from "./kit-view";
import type { UiLang } from "./i18n";
import { MathText } from "./math-text";
import { Disclosure } from "./ui/motion";

const L = (ui: UiLang, en: string, hi: string, ta?: string) => pick(ui, en, hi, ta);

const OPT = ["a", "b", "c", "d", "e"];
/** Options without the letters the model may have added ("(a) 5 Ω", "(b) 6 Ω"), only when each has its own: "A.C. generator" keeps its A. */
function bare(options: string[]): string[] {
  const own = options.map((o) => o.match(/^\s*\(?([a-eA-E])[).]\s*(.*)$/s)?.slice(1) ?? ["", ""]);
  return options.length > 1 && own.every(([letter, rest], i) => letter.toLowerCase() === OPT[i] && rest) ? own.map((x) => x[1]) : options;
}

const BLOOM: Record<BloomLevel, { en: string; hi: string }> = {
  remember: { en: "Remember", hi: "स्मरण" },
  understand: { en: "Understand", hi: "बोध" },
  apply: { en: "Apply", hi: "अनुप्रयोग" },
  analyse: { en: "Analyse", hi: "विश्लेषण" },
  evaluate: { en: "Evaluate", hi: "मूल्यांकन" },
  create: { en: "Create", hi: "सृजन" },
};

const DIFFICULTY: Record<"easy" | "medium" | "challenging", { en: string; hi: string }> = {
  easy: { en: "Easy", hi: "आसान" },
  medium: { en: "Medium", hi: "मध्यम" },
  challenging: { en: "Challenging", hi: "कठिन" },
};

const HW_TYPE: Record<string, { en: string; hi: string }> = {
  short_answer: { en: "Short answer", hi: "लघु उत्तर" },
  long_answer: { en: "Long answer", hi: "दीर्घ उत्तर" },
  numerical: { en: "Numerical", hi: "आंकिक" },
  mcq: { en: "MCQ", hi: "बहुविकल्पी" },
  fill_blank: { en: "Fill in the blank", hi: "रिक्त स्थान" },
  real_life: { en: "Real life", hi: "दैनिक जीवन" },
  diagram: { en: "Diagram", hi: "चित्र" },
  activity: { en: "Activity at home", hi: "घर पर गतिविधि" },
};

function Toolbar({ ui, showAnswers, setShowAnswers, copyText }: { ui: UiLang; showAnswers: boolean; setShowAnswers: (v: boolean) => void; copyText: () => string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="flex flex-wrap gap-2 print:hidden">
      <button type="button" aria-pressed={showAnswers} onClick={() => setShowAnswers(!showAnswers)} className={`btn btn-sm ${showAnswers ? "btn-on" : "btn-primary"}`}>
        {showAnswers ? L(ui, "Hide answers", "उत्तर छिपाएँ") : L(ui, "Show answer key", "उत्तर कुंजी दिखाएँ")}
      </button>
      <button
        type="button"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(copyText());
            setCopied(true);
            setTimeout(() => setCopied(false), 1500);
          } catch {
            /* clipboard blocked */
          }
        }}
        className="btn btn-gray btn-sm"
      >
        {copied ? L(ui, "Copied", "कॉपी हो गया") : L(ui, "Copy", "कॉपी करें")}
      </button>
      <button type="button" onClick={(e) => printSheet(e.currentTarget)} className="btn btn-gray btn-sm">
        {showAnswers ? L(ui, "Print with answers", "उत्तर सहित प्रिंट") : L(ui, "Print for students", "विद्यार्थियों के लिए प्रिंट")}
      </button>
    </div>
  );
}

/** "Check this answer" on a question an independent check disagreed with (teacher only, never printed). */
function KeyFlag({ flags, id, ui }: { flags?: { id: number; problem: string }[]; id: number; ui: UiLang }) {
  const f = flags?.find((x) => x.id === id);
  if (!f) return null;
  return (
    <p className="note note-warn mt-3 text-[0.9375rem] print:hidden">
      <strong className="font-semibold">{L(ui, "Check this answer before use: ", "उपयोग से पहले यह उत्तर जाँचें: ")}</strong>
      <MathText text={f.problem} />
    </p>
  );
}

function Options({ options }: { options: string[] }) {
  if (!options.length) return null;
  return (
    <ol className="mt-2 grid gap-x-6 gap-y-1 sm:grid-cols-2">
      {bare(options).map((o, i) => (
        <li key={i}>
          ({OPT[i]}) <MathText text={o} />
        </li>
      ))}
    </ol>
  );
}

/** The answer key under a question: it opens in place and closes the same way. */
function Answer({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <Disclosure open={open} className="pt-3">
      <div className="note note-ok text-[0.9375rem]">{children}</div>
    </Disclosure>
  );
}

export function HomeworkView({ res }: { res: HomeworkResponse }) {
  const h = res.homework;
  const ui: UiLang = uiFor(h.language);
  const [showAnswers, setShowAnswers] = useState(false);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);
  const text = () =>
    [
      h.title,
      h.instructions,
      ...h.questions.map((q, i) => `${i + 1}. ${q.question}${q.options.length ? `\n   ${bare(q.options).map((o, k) => `(${OPT[k]}) ${o}`).join("  ")}` : ""}${showAnswers ? `\n   ${L(ui, "Answer", "उत्तर")}: ${q.answer.text}` : ""}`),
    ].join("\n\n");
  return (
    <SourceScope.Provider value="hw-source">
    <article lang={ui} className="arrive flex flex-col gap-6" aria-label={h.title}>
      <header className="flex flex-wrap items-end justify-between gap-x-6 gap-y-3">
        <div className="min-w-0 flex-1 basis-72">
          <h2 className="title-lg">{h.title}</h2>
          <p className="mt-1.5 text-muted">
            {res.meta.chapters.map((c) => (c.topics ? `${c.title} (${c.topics})` : c.title)).join(" · ")} · {h.questions.length} {L(ui, "questions", "प्रश्न")}
            {h.questions.some((q) => q.difficulty) &&
              ` (${(["easy", "medium", "challenging"] as const).map((d) => `${h.questions.filter((q) => q.difficulty === d).length} ${lbl(DIFFICULTY[d], ui).toLowerCase()}`).join(", ")})`}
            {" · "}~{h.estimated_minutes} {L(ui, "min", "मिनट")}
          </p>
        </div>
        <Toolbar ui={ui} showAnswers={showAnswers} setShowAnswers={setShowAnswers} copyText={text} />
      </header>
      {/* For the teacher only: never on the sheet students get. */}
      <div className="empty:hidden print:hidden">
        <WarningList warnings={res.warnings} />
      </div>
      <section className="card p-5 sm:p-8">
        <p className="text-[1.0625rem] text-ink">{h.instructions}</p>
        <ol className="mt-4 divide-y divide-line">
          {h.questions.map((q, i) => (
            <li key={i} className="grid grid-cols-[2rem_minmax(0,1fr)] py-5">
              <span className="num text-lg font-semibold leading-snug text-tint">{i + 1}</span>
              <div className="min-w-0">
                <p className="text-ink">
                  <MathText text={q.question} />
                </p>
                <Options options={q.options} />
                <p className="mt-1.5 text-sm text-muted print:hidden">
                  {[
                    HW_TYPE[q.type] ? lbl(HW_TYPE[q.type], ui) : q.type,
                    BLOOM[q.level] && lbl(BLOOM[q.level], ui),
                    q.difficulty && lbl(DIFFICULTY[q.difficulty], ui),
                    q.is_review && L(ui, "Review", "दोहराव"),
                    // Sheets saved before the difficulty split marked one optional challenge question.
                    (q as { is_challenge?: boolean }).is_challenge && L(ui, "Challenge (optional)", "चुनौती (वैकल्पिक)"),
                  ]
                    .filter(Boolean)
                    .join(" · ")}
                </p>
                <KeyFlag flags={res.answer_flags} id={i + 1} ui={ui} />
                <Answer open={showAnswers}>
                  <strong className="font-semibold">{L(ui, "Answer: ", "उत्तर: ")}</strong>
                  <MathText text={q.answer.text} />
                  <Cites ids={q.answer.source_ids} index={index} />
                </Answer>
              </div>
            </li>
          ))}
        </ol>
        <p className="border-t border-line pt-5 text-[0.9375rem] text-muted">
          <strong className="font-semibold text-ink">{L(ui, "For parents: ", "अभिभावकों के लिए: ")}</strong>
          {h.parent_note}
        </p>
      </section>
      <div className="print:hidden">
        <SourceList sources={res.sources} ui={ui} />
      </div>
      <p className="num text-sm text-muted print:hidden">
        {L(ui, "For teachers. Check the questions before handing them out.", "शिक्षकों के लिए। देने से पहले प्रश्न जाँच लें।")} · {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
    </SourceScope.Provider>
  );
}

/** One table of the blueprint: marks per row, with a bar for each row's share of the paper. */
function MarksTable({ head, rows, total, ui, topic = false }: { head: string; rows: (readonly [string, number])[]; total: number; ui: UiLang; topic?: boolean }) {
  return (
    <table className="w-full table-fixed text-[0.9375rem]" {...(topic ? { "data-blueprint": "topic" } : {})}>
      <thead>
        <tr className="text-sm text-muted">
          <th className="pb-1.5 text-left font-medium">{head}</th>
          <th className="w-14 pb-1.5 text-right font-medium">{L(ui, "Marks", "अंक")}</th>
        </tr>
      </thead>
      <tbody>
        {rows.map(([name, m]) => (
          <tr key={name} className="border-t border-line align-top">
            <td className="py-2 pr-4">
              {name}
              <span className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-fill" aria-hidden>
                <span className="block h-full rounded-full bg-tint" style={{ width: `${total ? (m / total) * 100 : 0}%` }} />
              </span>
            </td>
            <td className="num py-2 text-right font-semibold text-ink">{m}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function TestView({ res }: { res: TestResponse }) {
  const t = res.test;
  const ui: UiLang = uiFor(t.language);
  const [showAnswers, setShowAnswers] = useState(false);
  const index = useMemo(() => new Map(res.sources.map((s, i) => [s.id, i + 1])), [res.sources]);
  const total = totalMarks(t);
  const bp = blueprint(t);
  const cls = res.meta.chapters[0]?.class;
  const subject = [...new Set(res.meta.chapters.map((c) => c.subject))].join(", ");
  let n = 0;
  const text = () => {
    let k = 0;
    return [
      `${t.title}\n${L(ui, "Class", "कक्षा")} ${cls} · ${subject}${res.request.minutes ? ` · ${res.request.minutes} ${L(ui, "min", "मिनट")}` : ""} · ${L(ui, "Max. marks", "अधिकतम अंक")} ${total}`,
      ...t.general_instructions.map((g) => `• ${g}`),
      ...t.sections.flatMap((s) => [
        `\n${s.name}: ${s.title}`,
        ...s.questions.map((q) => {
          k++;
          return `${k}. ${q.question} [${q.marks}]${q.options.length ? `\n   ${bare(q.options).map((o, j) => `(${OPT[j]}) ${o}`).join("  ")}` : ""}${showAnswers ? `\n   ${L(ui, "Answer", "उत्तर")}: ${q.answer.text}${(q.marking_points?.length ?? 0) > 0 ? `\n   ${L(ui, "Marking", "अंकन")}: ${q.marking_points.join("; ")}` : ""}` : ""}`;
        }),
      ]),
    ].join("\n");
  };
  return (
    <article lang={ui} className="arrive flex flex-col gap-6" aria-label={t.title}>
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 print:hidden">
        <p className="min-w-0 flex-1 basis-72 text-muted">{res.meta.chapters.map((c) => (c.topics ? `${c.title} (${c.topics})` : c.title)).join(" · ")}</p>
        <Toolbar ui={ui} showAnswers={showAnswers} setShowAnswers={setShowAnswers} copyText={text} />
      </div>
      {/* For the teacher only: never on the sheet students get. */}
      <div className="empty:hidden print:hidden">
        <WarningList warnings={res.warnings} />
      </div>
      {/* The paper itself: set like a printed question paper. */}
      <section className="card p-5 sm:p-10">
        <header className="border-b border-ink/25 pb-5 text-center">
          <h2 className="title-lg">{t.title}</h2>
          <p className="mt-1">
            {L(ui, "Class", "कक्षा")} {cls} · {subject}
          </p>
          <div className="num mt-3 flex justify-between gap-4 font-semibold text-ink">
            {res.request.minutes ? (
              <span>
                {L(ui, "Time", "समय")}: {res.request.minutes} {L(ui, "minutes", "मिनट")}
              </span>
            ) : (
              <span />
            )}
            <span>{L(ui, "Maximum marks", "पूर्णांक")}: {total}</span>
          </div>
        </header>
        <div className="mt-5 text-[0.9375rem]">
          <h3 className="label">{L(ui, "General instructions", "सामान्य निर्देश")}</h3>
          <ol className="mt-1.5 list-decimal space-y-0.5 pl-5">{t.general_instructions.map((g, i) => <li key={i}>{g}</li>)}</ol>
        </div>
        {t.sections.map((s) => (
          <section key={s.name} className="mt-9">
            <h3 className="title-sm text-center">
              {s.name} · {s.title}
            </h3>
            <ol className="mt-2 divide-y divide-line">
              {s.questions.map((q) => {
                n++;
                return (
                  <li key={n} className="grid grid-cols-[2rem_minmax(0,1fr)_auto] gap-x-1 py-4">
                    <span className="num font-semibold text-ink">{n}.</span>
                    <div className="min-w-0">
                      <p className="whitespace-pre-line text-ink">
                        <MathText text={q.question} />
                      </p>
                      <Options options={q.options} />
                      <KeyFlag flags={res.answer_flags} id={n} ui={ui} />
                      <Answer open={showAnswers}>
                        <p>
                          <strong className="font-semibold">{L(ui, "Answer: ", "उत्तर: ")}</strong>
                          <MathText text={q.answer.text} />
                          <Cites ids={q.answer.source_ids} index={index} />
                        </p>
                        {(q.marking_points?.length ?? 0) > 0 && (
                          <ul className="mt-1.5 list-disc pl-5">
                            {q.marking_points.map((m, i) => (
                              <li key={i}>
                                <MathText text={m} />
                              </li>
                            ))}
                          </ul>
                        )}
                        <p className="mt-1.5 text-sm text-muted">
                          {q.difficulty ? `${lbl(DIFFICULTY[q.difficulty], ui)} · ` : ""}
                          {[BLOOM[q.level] && lbl(BLOOM[q.level], ui), q.chapter].filter(Boolean).join(" · ")}
                          {q.topic?.trim() ? ` · ${q.topic.trim()}` : ""}
                        </p>
                      </Answer>
                    </div>
                    <span className="num pl-3 font-semibold text-ink" data-marks={q.marks}>[{q.marks}]</span>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
      </section>

      <section className="card p-5 sm:p-7 print:hidden" aria-label={L(ui, "Blueprint", "ब्लूप्रिंट")}>
        <h3 className="title-md">{L(ui, "Blueprint", "ब्लूप्रिंट")}</h3>
        <div className="mt-4 grid gap-x-10 gap-y-7 md:grid-cols-2">
          <MarksTable ui={ui} total={total} head={L(ui, "Chapter", "अध्याय")} rows={bp.byChapter} />
          <MarksTable ui={ui} total={total} head={L(ui, "Thinking level (Bloom)", "चिंतन स्तर (ब्लूम)")} rows={bp.byLevel.map(([l, m]) => [BLOOM[l as BloomLevel] ? lbl(BLOOM[l as BloomLevel], ui) : l, m] as const)} />
          {bp.byDifficulty.length > 0 && (
            <MarksTable ui={ui} total={total} head={L(ui, "Difficulty", "कठिनाई")} rows={bp.byDifficulty.map(([d, m]) => [DIFFICULTY[d as keyof typeof DIFFICULTY] ? lbl(DIFFICULTY[d as keyof typeof DIFFICULTY], ui) : d, m] as const)} />
          )}
          {(bp.byTopic?.length ?? 0) > 0 && <MarksTable topic ui={ui} total={total} head={L(ui, "Topic", "टॉपिक")} rows={bp.byTopic} />}
        </div>
      </section>
      <div className="print:hidden">
        <SourceList sources={res.sources} ui={ui} />
      </div>
      <p className="num text-sm text-muted print:hidden">
        {L(ui, "Practice test written for your class — not from real board papers. Check it before use.", "आपकी कक्षा के लिए लिखी गई परीक्षा — वास्तविक बोर्ड प्रश्नपत्रों से नहीं। उपयोग से पहले जाँच लें।")} · {res.meta.model} · {(res.meta.ms / 1000).toFixed(1)} s
      </p>
    </article>
  );
}
