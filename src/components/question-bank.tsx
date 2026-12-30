"use client";

import { useKept } from "@/lib/client/keep";
import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import { apiFetch } from "@/lib/client/api";
import { pick } from "@/lib/ui-text";
import { chapterPdfUrl } from "@/lib/syllabus/pdf";
import { printedChapter } from "@/lib/syllabus/printed-chapter";
import type { ChapterGroup } from "@/lib/profile";
import type { BookQuestion, Solution } from "@/lib/questions/store";
import { questionNumber, questionParagraphs } from "@/lib/questions/text";
import { MathText } from "./math-text";
import { Icon } from "./ui/icon";
import { Segmented } from "./ui/segmented";

type Item = BookQuestion & { solution: Solution | null };
type Lang = "en" | "hi" | "ta";

/** Book questions: search the exercises and worked examples of the teacher's chapters; solve with checks. */
export function QuestionBank({ groups, language, initial }: { groups: ChapterGroup[]; language: Lang; initial: { total: number; items: Item[] } }) {
  const router = useRouter();
  const L = (en: string, hi: string) => pick(language, en, hi);
  const [q, setQ] = useKept(`questions:q:${language}`, "");
  const [chapter, setChapter] = useKept(`questions:chapter:${language}`, "");
  const [kind, setKind] = useKept<"" | "exercise" | "example">(`questions:kind:${language}`, "");
  const [data, setData] = useState(initial);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  /** The search now on screen. The page is kept while another is open, and coming back must not load it again. */
  const showing = useRef("||");
  const latest = useRef(0);

  const load = async (offset = 0) => {
    const id = ++latest.current;
    setLoading(true);
    setFailed(false);
    const sp = new URLSearchParams({ q, chapter, kind, offset: String(offset) });
    const r = await apiFetch(`/api/questions?${sp}`).catch(() => null);
    const d = r?.ok ? ((await r.json().catch(() => null)) as { total: number; items: Item[] } | null) : null;
    if (id !== latest.current) return; // a newer search has started
    setLoading(false);
    if (r?.status === 401) return router.replace("/sign-in");
    if (!d) return setFailed(true);
    setData((prev) => (offset ? { total: d.total, items: [...prev.items, ...d.items] } : d));
  };

  // Search as the teacher types (after a short pause), and when a filter changes.
  useEffect(() => {
    const search = `${q}|${chapter}|${kind}`;
    if (showing.current === search) return;
    const t = setTimeout(() => {
      showing.current = search;
      void load(0);
    }, 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, chapter, kind]);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-col gap-3">
        <div className="relative">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input
            id="question-search"
            type="search"
            aria-label={L("Search the book questions", "पुस्तक के प्रश्न खोजें")}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder={L("e.g. resistors in parallel, quadratic zeroes, Exercise 2.2", "जैसे समांतर क्रम में प्रतिरोधक, द्विघात बहुपद के शून्यक, प्रश्नावली 2.2")}
            className="field min-h-12 rounded-full pl-12"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Segmented
            kind="button"
            label={L("All", "सभी")}
            options={[
              { value: "", label: L("All", "सभी") },
              { value: "exercise", label: L("Exercises", "अभ्यास") },
              { value: "example", label: L("Worked examples", "उदाहरण") },
            ]}
            value={kind}
            onChange={(k) => setKind(k as typeof kind)}
          />
          <select value={chapter} onChange={(e) => setChapter(e.target.value)} aria-label={L("Chapter", "अध्याय")} className="field sm:w-72">
            <option value="">{L("All my chapters", "मेरे सभी अध्याय")}</option>
            {groups.map((g) => (
              <optgroup key={g.label} label={g.label}>
                {g.chapters.map((c) => (
                  <option key={c.key} value={c.key}>
                    {c.title}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
          <p className="num text-[0.9375rem] text-muted sm:ml-auto" aria-live="polite" data-total={data.total}>
            {loading ? L("Searching…", "खोज रहे हैं…") : pick(language, `${data.total} question${data.total === 1 ? "" : "s"}`, `${data.total} प्रश्न`)}
          </p>
        </div>
      </div>

      {failed && (
        <div role="alert" className="flex flex-wrap items-center gap-4 rounded-card bg-danger-soft p-5 text-ink">
          <p className="min-w-0 flex-1">{L("The questions could not be loaded. Check your internet connection and try again.", "प्रश्न लोड नहीं हो सके। इंटरनेट जाँचें और फिर से कोशिश करें।")}</p>
          <button type="button" onClick={() => load(0)} className="btn btn-primary btn-sm">
            {L("Try again", "फिर से कोशिश करें")}
          </button>
        </div>
      )}
      {data.items.length === 0 && !loading && !failed ? (
        <p className="card p-6 text-muted">{L("No questions match. Try other words or another chapter.", "कोई प्रश्न नहीं मिला। दूसरे शब्द या अध्याय आज़माएँ।")}</p>
      ) : (
        <ul className={`flex flex-col gap-4 transition-opacity duration-200 ${loading ? "opacity-50" : ""}`}>
          {data.items.map((item) => (
            <QuestionCard key={item.id} item={item} language={language} />
          ))}
        </ul>
      )}
      {data.items.length < data.total && (
        <button type="button" onClick={() => load(data.items.length)} disabled={loading} className="btn btn-gray self-center px-8">
          {L("Show more", "और दिखाएँ")}
        </button>
      )}
    </div>
  );
}

function QuestionCard({ item, language }: { item: Item; language: Lang }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const solution = item.solution;
  const pdf = item.page ? chapterPdfUrl(item.book_code, item.chapter, item.page) : chapterPdfUrl(item.book_code, item.chapter);
  // Chapters show the number printed in the book (Physics Part II starts at 9), and examples are
  // numbered chapter.question ("Example 9.7"). Some books store "9.7"; the part after the dot is the question.
  const chapterNo = printedChapter(item.book_code, item.chapter);
  const exampleNo = `${chapterNo}.${item.number.split(".").pop()}`;
  const number = questionNumber(item.number, solution?.steps);
  const label = item.kind === "example" ? pick(language, `Example ${exampleNo}`, `उदाहरण ${exampleNo}`) : `${item.exercise} · ${pick(language, `Q${number}`, `प्रश्न ${number}`)}`;

  return (
    <li className="card p-5 sm:p-7" aria-label={label} data-question-id={item.id}>
      <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <p className="text-[0.9375rem] text-muted">
          <span className="font-semibold text-tint">{label}</span> · {pick(language, `Class ${item.class}`, `कक्षा ${item.class}`)} {item.subject} · {chapterNo}. {item.chapter_title}
        </p>
        <a href={pdf} target="_blank" rel="noreferrer" className="link text-[0.9375rem]">
          {item.page ? pick(language, `Open page ${item.page} ↗`, `पृष्ठ ${item.page} खोलें ↗`) : L("Open the PDF ↗", "PDF खोलें ↗")}
        </a>
      </div>
      <div className="mt-2.5 flex flex-col gap-1.5 text-[1.0625rem] leading-relaxed text-ink" lang={item.medium}>
        {questionParagraphs(item.text).map((t, i) => (
          <p key={i}>
            <MathText text={t} />
          </p>
        ))}
      </div>

      {item.kind === "example" && item.book_solution && (
        <details className="inset mt-4 px-4 py-2.5">
          <summary className="flex min-h-7 items-center justify-between gap-3 font-semibold text-ink">
            {L("Solution from the book", "पुस्तक का हल")}
            <Icon name="chevron" size={16} className="chevron text-muted" />
          </summary>
          <div className="flex flex-col gap-1.5 pb-1 pt-2 text-[0.9375rem]" lang={item.medium}>
            {questionParagraphs(item.book_solution).map((t, i) => (
              <p key={i}>
                <MathText text={t} />
              </p>
            ))}
          </div>
        </details>
      )}

      {solution ? (
        <SolutionView solution={solution} language={language} />
      ) : (
        <p className="inset mt-4 px-4 py-3 text-[0.9375rem] text-muted" data-solution-pending>
          {L("The answer to this question is not added yet.", "इस प्रश्न का उत्तर अभी जोड़ा नहीं गया है।")}
        </p>
      )}
    </li>
  );
}

function SolutionView({ solution, language }: { solution: Solution; language: Lang }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  const ok = solution.status !== "needs_review";
  return (
    <section className="mt-4 border-t border-line pt-4" aria-label={L("Step-by-step solution", "चरणबद्ध हल")} lang={solution.language}>
      <p className="note note-ok text-[1.0625rem]">
        <span className="font-semibold">{L("Answer", "उत्तर")}:</span> <MathText text={solution.final_answer} />
      </p>
      {solution.steps.map((part, i) => (
        <div key={i} className="mt-4">
          {part.part && <p className="mb-1 font-semibold text-ink">{part.part}</p>}
          <ol className="list-decimal space-y-1.5 pl-6 marker:font-semibold marker:text-tint">
            {part.lines.map((line, j) => (
              <li key={j} className="pl-1">
                <MathText text={line.replace(/^\d+[.)]\s+/, "")} />
              </li>
            ))}
          </ol>
        </div>
      ))}
      <p className={`mt-4 text-sm ${ok ? "text-muted" : "note note-warn"}`} data-solution-status={solution.status}>
        <strong className={`font-semibold ${ok ? "text-success" : "text-warning"}`}>
          {solution.status === "matches_book" ? L("✓ Verified · matches the book", "✓ जाँचा गया · पुस्तक से मेल") : solution.status === "verified" ? L("✓ Verified", "✓ जाँचा गया") : L("⚠ Check before use", "⚠ उपयोग से पहले जाँचें")}
        </strong>{" "}
        · {solution.check_note}
      </p>
    </section>
  );
}
