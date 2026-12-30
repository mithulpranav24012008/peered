"use client";

import { useKept } from "@/lib/client/keep";
import { AnimatePresence, motion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { AgentResponse, KitResponse, OutputLanguage, PreviousTurn } from "@/agent/types";
import { apiFetch, failureText } from "@/lib/client/api";
import { LANG_NAMES } from "@/lib/lang";
import type { SearchFilters } from "@/lib/search/types";
import type { Catalog } from "@/lib/syllabus/catalog";
import { booksForLanguage } from "@/lib/syllabus/editions";
import { printedChapter } from "@/lib/syllabus/printed-chapter";
import { pick, uiOf } from "@/lib/ui-text";
import { AppShell } from "./app-shell";
import { EXAMPLES, t, type UiLang } from "./i18n";
import { chapterPlaceholder, chapterTitle, subjectExamples, type Example } from "./subject-examples";
import { Icon } from "./ui/icon";
import { Segmented } from "./ui/segmented";

/** The kit viewer is fetched when the first question is asked, so the page itself opens faster. */
const loadViewer = () => import("./kit-view");
const KitView = dynamic(() => loadViewer().then((m) => m.KitView));
const KitRatingForm = dynamic(() => import("./kit-rating").then((m) => m.KitRatingForm));

type Status =
  | { state: "idle" }
  | { state: "loading"; id: number }
  | { state: "done"; res: AgentResponse }
  | { state: "error"; message: string; retry: () => void };

/** The three stages of making a kit. The bar is an estimate from the usual timing, and never reaches the end. */
function LoadingSteps({ ui }: { ui: UiLang }) {
  // Counts its own time from mount (the parent remounts it for each question).
  const [ticks, setTicks] = useState(0);
  useEffect(() => {
    const id = setInterval(() => setTicks((n) => n + 1), 250);
    return () => clearInterval(id);
  }, []);
  const elapsed = ticks / 4;
  const current = elapsed < 2 ? 0 : elapsed < 7 ? 1 : 2;
  const progress = 1 - Math.exp(-elapsed / 9);
  return (
    <div className="card p-6 sm:p-8" role="status" aria-live="polite">
      <ol className="flex flex-col gap-4">
        {t("steps", ui).map((s, i) => (
          <li key={s} className={`flex items-center gap-3 text-[1.0625rem] transition-colors duration-300 ${i === current ? "font-semibold text-ink" : "text-muted"}`}>
            <span className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${i < current ? "bg-tint text-on-tint" : i === current ? "bg-tint-soft" : "bg-fill"}`} aria-hidden>
              {i < current ? (
                <motion.span initial={{ scale: 0.4, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="flex">
                  <Icon name="check" size={14} />
                </motion.span>
              ) : (
                i === current && <span className="h-2 w-2 rounded-full bg-tint" />
              )}
            </span>
            {s}
          </li>
        ))}
      </ol>
      <div className="mt-6 h-1.5 overflow-hidden rounded-full bg-fill" aria-hidden>
        <motion.div className="h-full origin-left rounded-full bg-tint" initial={{ scaleX: 0 }} animate={{ scaleX: progress }} transition={{ duration: 0.4, ease: "linear" }} />
      </div>
      <p className="num mt-2 text-sm text-muted">{elapsed.toFixed(0)} s</p>
    </div>
  );
}

/** A saved kit offered again on the start screen. */
export interface RecentKit {
  id: string;
  topic: string;
  detail: string;
}

/** The start screen: things to ask about the teacher's own chapters, and what they made last. */
function Start({ ui, onPick, examples, recent }: { ui: UiLang; onPick: (e: Example) => void; examples?: Example[]; recent: RecentKit[] }) {
  return (
    <div className={`grid grid-cols-[minmax(0,1fr)] gap-x-8 gap-y-8 ${recent.length ? "xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]" : ""}`}>
      <section>
        <h2 className="title-md">{t("tryOne", ui)}</h2>
        <ul className="card mt-3 divide-y divide-line overflow-hidden">
          {(examples?.length ? examples : (EXAMPLES[ui] as Example[])).map((e) => (
            <li key={e.label}>
              <button type="button" onClick={() => onPick(e)} className="press flex min-h-14 w-full items-center gap-3 px-5 py-3 text-left">
                <span className="min-w-0 flex-1 text-ink">{e.label}</span>
                <span className="shrink-0 text-sm text-muted">
                  {t("class", ui)} {e.cls}
                </span>
                <Icon name="up" size={16} className="text-tint" />
              </button>
            </li>
          ))}
        </ul>
      </section>
      {recent.length > 0 && (
        <section>
          <div className="flex items-baseline justify-between gap-3">
            <h2 className="title-md">{pick(ui, "Made recently", "हाल में बनाया गया")}</h2>
            <Link href="/history" className="link text-[0.9375rem]">
              {pick(ui, "See all", "सभी देखें")}
            </Link>
          </div>
          <ul className="card mt-3 divide-y divide-line overflow-hidden">
            {recent.map((k) => (
              <li key={k.id}>
                <Link href={`/history/${k.id}`} className="press flex min-h-14 items-center gap-3 px-5 py-2.5 text-ink no-underline">
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{k.topic}</span>
                    <span className="block truncate text-sm text-muted">{k.detail}</span>
                  </span>
                  <Icon name="chevron" size={16} className="text-muted" />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Message({ tone, children }: { tone: "info" | "stop" | "error"; children: ReactNode }) {
  return <div className={tone === "info" ? "card p-6" : `rounded-card p-6 ${tone === "stop" ? "bg-gold-soft" : "bg-danger-soft"}`}>{children}</div>;
}

export interface WorkspaceInitial {
  cls: 10 | 12;
  subject: string;
  chapterKey: string;
  query: string;
  language: OutputLanguage;
  /** The teacher's own subjects per class (from their profile), listed first and picked when there is one. */
  mySubjects?: Record<"10" | "12", string[]>;
  /** The books of those subjects (and of a linked chapter), sent with the page. */
  catalog: Catalog;
}

export function Workspace({ teacher, initial, recent = [] }: { teacher: string; initial: WorkspaceInitial; recent?: RecentKit[] }) {
  const router = useRouter();
  const catalog = initial.catalog;
  // A link that opens the page on a chapter or question starts there; Settings changes start afresh.
  const work = `ask:${JSON.stringify([initial.cls, initial.subject, initial.chapterKey, initial.query, initial.language, initial.mySubjects])}`;
  const [cls, setCls] = useKept<10 | 12>(`${work}:cls`, initial.cls);
  const [subject, setSubject] = useKept(`${work}:subject`, initial.subject);
  const [chapterKey, setChapterKey] = useKept(`${work}:chapterKey`, initial.chapterKey); // "book_code:chapter"
  // The kit language comes from Settings (or sign-in, or a chapter link's ?lang=); there is no switch here.
  const language: OutputLanguage = initial.language;
  const [query, setQuery] = useKept(`${work}:query`, initial.query);
  const [status, setStatus] = useKept<Status>(`${work}:status`, { state: "idle" });
  const [previous, setPrevious] = useKept<PreviousTurn | undefined>(`${work}:previous`, undefined);
  const resultRef = useRef<HTMLDivElement>(null);
  // Coming back with the browser's Back button, the browser puts the text back in the box before the page is live.
  const box = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    if (box.current?.value) setQuery(box.current.value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const ui: UiLang = uiOf(language);

  const mine = initial.mySubjects;
  const mySubjectFor = (c: 10 | 12) => (mine?.[String(c) as "10" | "12"]?.length === 1 ? mine[String(c) as "10" | "12"][0] : "");
  // The teacher's own subjects first, then the rest.
  const subjects = useMemo(() => {
    const all = catalog[String(cls) as "10" | "12"] ?? [];
    const own = new Set(mine?.[String(cls) as "10" | "12"] ?? []);
    return [...all.filter((x) => own.has(x.name)), ...all.filter((x) => !own.has(x.name))];
  }, [catalog, cls, mine]);
  const chapters = useMemo(() => {
    const s = subjects.find((x) => x.name === subject);
    if (!s) return [];
    // One entry per book and chapter; show the edition in the kit's language first.
    const preferHi = language === "hi";
    const books = [...s.books].sort((a, b) => Number(b.medium === (preferHi ? "hi" : "en")) - Number(a.medium === (preferHi ? "hi" : "en")));
    return books.flatMap((b) => b.chapters.map((c) => ({ key: `${b.book_code}:${c.chapter}`, label: `${printedChapter(b.book_code, c.chapter)}. ${c.title}`, book: b.title, medium: b.medium })));
  }, [subjects, subject, language]);

  // With a profile (Settings), the question box offers only a chapter picker built from the teacher's own subjects.
  const myPairs = useMemo(
    () => (["10", "12"] as const).flatMap((c) => (mine?.[c] ?? []).map((name) => ({ cls: Number(c) as 10 | 12, subject: name }))),
    [mine],
  );
  const profileMode = myPairs.length > 0;
  // A chapter opened from the syllabus reader stays offered even if it is in the other edition.
  const linkedChapter = initial.chapterKey;
  const myChapters = useMemo(() => {
    // A chapter linked from the syllabus that is outside the teacher's subjects is still offered.
    const pairs = subject && !myPairs.some((p) => p.cls === cls && p.subject === subject) ? [...myPairs, { cls, subject }] : myPairs;
    return pairs.flatMap((p) => {
      const s = catalog[String(p.cls) as "10" | "12"]?.find((x) => x.name === p.subject);
      if (!s) return [];
      // Only the edition in the kit language (plus a chapter opened from the syllabus in the other edition).
      const shown = booksForLanguage(s.books, language);
      const books = shown.concat(s.books.filter((b) => linkedChapter.startsWith(`${b.book_code}:`) && !shown.includes(b)));
      return books.map((b) => ({
        group: `${t("class", ui)} ${p.cls} · ${p.subject}${b.title !== p.subject ? ` · ${b.title}` : ""}`,
        medium: b.medium,
        options: b.chapters.map((c) => ({ key: `${b.book_code}:${c.chapter}`, label: `${printedChapter(b.book_code, c.chapter)}. ${c.title}`, cls: p.cls, subject: p.subject, title: c.title, altTitle: c.pair_title })),
      }));
    });
  }, [catalog, myPairs, language, cls, subject, ui, linkedChapter]);

  // Example questions about the teacher's own chapters (for the question box and "Try one").
  const myExamples = useMemo(() => subjectExamples(myChapters, ui), [myChapters, ui]);
  const pickedChapter = myChapters.flatMap((g) => g.options.map((o) => ({ ...o, medium: g.medium }))).find((o) => o.key === chapterKey);
  const placeholder = pickedChapter
    ? chapterPlaceholder(chapterTitle(pickedChapter, pickedChapter.medium, ui), pickedChapter.subject, ui)
    : myExamples.length >= 2
      ? `${pick(ui, "A topic or question, e.g.", "कोई टॉपिक या प्रश्न, जैसे")} "${myExamples[0].label}" ${pick(ui, "or", "या")} "${myExamples[1].label}"`
      : t("askPlaceholder", ui);

  const filters = (): SearchFilters => {
    if (profileMode && !chapterKey) {
      // "Any chapter": search all of the teacher's own classes and subjects.
      return { classes: [...new Set(myPairs.map((p) => p.cls))], subjects: [...new Set(myPairs.map((p) => p.subject))], pairs: myPairs.map((p) => `${p.cls}:${p.subject}`) };
    }
    const f: SearchFilters = { classes: [cls] };
    if (subject) f.subjects = [subject];
    if (chapterKey) {
      const [book, ch] = chapterKey.split(":");
      f.book_codes = [book];
      f.chapter = Number(ch);
    }
    return f;
  };

  // Kits already made in this visit, so asking the same question again shows it at once.
  const kitCache = useRef(new Map<string, AgentResponse>());
  const cacheKey = (q: string, f: SearchFilters, lang: OutputLanguage) => `${q}|${JSON.stringify(f)}|${lang}`;

  const ask = async (q: string, opts: { filters?: SearchFilters; previous?: PreviousTurn; language?: OutputLanguage } = {}) => {
    const text = q.trim();
    if (!text) return;
    const lang = opts.language ?? language;
    const f = opts.filters ?? filters();
    const cached = !opts.previous ? kitCache.current.get(cacheKey(text, f, lang)) : undefined;
    if (cached) {
      setStatus({ state: "done", res: cached });
      if (cached.kind === "kit") setPrevious(toPrevious(text, cached));
      return;
    }
    void loadViewer().catch(() => {});
    const body = { query: text, language: lang, filters: f, ...(opts.previous ? { previous: opts.previous } : {}) };
    setStatus((prev) => ({ state: "loading", id: prev.state === "loading" ? prev.id + 1 : 0 }));
    requestAnimationFrame(() => resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    try {
      const r = await apiFetch("/api/query", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(150_000),
      });
      if (r.status === 401) {
        router.replace("/sign-in");
        return;
      }
      const data = await r.json().catch(() => null);
      if (!r.ok || !data) {
        setStatus({ state: "error", message: failureText(ui, r.ok ? 500 : r.status, data), retry: () => ask(q, opts) });
        return;
      }
      const res = data as AgentResponse;
      if (!opts.previous && res.kind === "kit") kitCache.current.set(cacheKey(text, f, lang), res);
      setStatus({ state: "done", res });
      if (res.kind === "kit") {
        setPrevious(toPrevious(text, res));
      }
    } catch (err) {
      const timedOut = (err as Error)?.name === "TimeoutError";
      const message = timedOut
        ? pick(ui, "This is taking too long. Please try again.", "किट बनने में बहुत देर लग रही है। कृपया फिर से कोशिश करें।")
        : pick(ui, "Could not reach the server. Check your connection and try again.", "सर्वर से संपर्क नहीं हो सका। इंटरनेट जाँचें और फिर से कोशिश करें।");
      setStatus({ state: "error", message, retry: () => ask(q, opts) });
    }
  };

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    setPrevious(undefined);
    ask(query);
  };

  const followUp = (text: string) => {
    if (!previous) return;
    ask(text, { previous, filters: {} }); // the server stays on the kit's own chapter
  };

  const loading = status.state === "loading";
  const kit = status.state === "done" && status.res.kind === "kit" ? status.res : null;
  const historyId = (kit as { history_id?: string } | null)?.history_id;

  const chapterSelect = profileMode ? (
    <select
      id="chapter"
      aria-label={t("chapter", ui)}
      value={chapterKey}
      onChange={(e) => {
        const key = e.target.value;
        setChapterKey(key);
        const hit = myChapters.flatMap((g) => g.options).find((o) => o.key === key);
        if (hit) {
          setCls(hit.cls);
          setSubject(hit.subject);
        }
      }}
      className="field sm:max-w-sm"
    >
      <option value="">{pick(ui, "Any chapter in my subjects", "मेरे विषयों का कोई भी अध्याय")}</option>
      {myChapters.map((g) => (
        <optgroup key={g.group} label={g.group}>
          {g.options.map((o) => (
            <option key={o.key} value={o.key} lang={g.medium}>{o.label}</option>
          ))}
        </optgroup>
      ))}
    </select>
  ) : (
    <>
      <Segmented
        label={t("class", ui)}
        options={([10, 12] as const).map((c) => ({ value: c, label: `${t("class", ui)} ${c}` }))}
        value={cls}
        onChange={(c) => {
          setCls(c);
          setSubject(mySubjectFor(c));
          setChapterKey("");
        }}
      />
      <select
        id="subject"
        aria-label={t("subject", ui)}
        value={subject}
        onChange={(e) => {
          setSubject(e.target.value);
          setChapterKey("");
        }}
        className="field sm:w-48"
      >
        <option value="">{t("anySubject", ui)}</option>
        {subjects.map((s) => (
          <option key={s.name} value={s.name}>{s.name}</option>
        ))}
      </select>
      <select id="chapter" aria-label={t("chapter", ui)} value={chapterKey} onChange={(e) => setChapterKey(e.target.value)} className="field sm:w-60" disabled={!subject}>
        <option value="">{t("anyChapter", ui)}</option>
        {[...new Set(chapters.map((c) => c.book))].map((book) => (
          <optgroup key={book} label={book}>
            {chapters.filter((c) => c.book === book).map((c) => (
              <option key={c.key} value={c.key} lang={c.medium}>{c.label}</option>
            ))}
          </optgroup>
        ))}
      </select>
    </>
  );

  return (
    <AppShell teacher={teacher} lang={ui} title={t("askLabel", ui)}>
      <form onSubmit={onSubmit} className="flex flex-col gap-4 print:hidden">
        <h1 className={status.state === "idle" ? "title-xl" : "title-lg"}>
          <label htmlFor="query">{t("askLabel", ui)}</label>
        </h1>
        <div className="card p-4 sm:p-5">
          <label htmlFor="query" className="label mb-1.5 block">
            {pick(ui, "Type your question", "अपना प्रश्न लिखें")}
          </label>
          <textarea
            id="query"
            ref={box}
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                if (!loading) onSubmit(e);
              }
            }}
            rows={status.state === "idle" ? 3 : 2}
            maxLength={500}
            placeholder={placeholder}
            className={`block max-h-[45dvh] w-full resize-none rounded-[14px] border-[1.5px] border-muted bg-card px-4 py-3 text-lg leading-relaxed text-ink outline-none transition-[border-color,box-shadow] [field-sizing:content] placeholder:text-muted hover:border-tint focus:border-tint focus:shadow-[0_0_0_4px_color-mix(in_srgb,var(--tint)_18%,transparent)] ${status.state === "idle" ? "min-h-29" : "min-h-22"}`}
          />
          <div className="mt-3 flex flex-wrap items-center gap-2.5">
            {chapterSelect}
            <button type="submit" disabled={loading || !query.trim()} className="btn btn-primary w-full sm:ml-auto sm:w-auto">
              {t("make", ui)}
            </button>
          </div>
        </div>
        <p className="text-sm text-muted">
          {profileMode && (
            <>
              {myPairs.map((p) => `${t("class", ui)} ${p.cls} ${p.subject}`).join(" · ")} · <span data-kit-language={language}>{language === "both" ? pick(ui, "English + Hindi", "अंग्रेज़ी + हिन्दी") : LANG_NAMES[language]}</span>
              <br />
            </>
          )}
          {pick(ui, "Ask in English, Hindi, Hinglish or Tamil", "अंग्रेज़ी, हिन्दी, हिंग्लिश या तमिल में पूछें")}
        </p>
      </form>

      <div ref={resultRef} className="scroll-mt-16" aria-live="polite">
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.div
            key={status.state === "loading" ? `loading-${status.id}` : status.state}
            initial={{ opacity: 0, y: 14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, transition: { duration: 0.12 } }}
          >
            {status.state === "idle" && (
              <Start
                ui={ui}
                examples={myExamples}
                recent={recent}
                onPick={(e) => {
                  setQuery(e.label);
                  setCls(e.cls);
                  setPrevious(undefined);
                  if (e.chapterKey && e.subject) {
                    // An example about one of the teacher's chapters: ask about exactly that chapter.
                    const [book, ch] = e.chapterKey.split(":");
                    setSubject(e.subject);
                    setChapterKey(e.chapterKey);
                    ask(e.label, { filters: { classes: [e.cls], subjects: [e.subject], book_codes: [book], chapter: Number(ch) } });
                  } else {
                    setSubject(mySubjectFor(e.cls));
                    setChapterKey("");
                    ask(e.label, { filters: { classes: [e.cls] } });
                  }
                }}
              />
            )}
            {status.state === "loading" && <LoadingSteps ui={ui} />}
            {status.state === "error" && (
              <Message tone="error">
                <p className="font-semibold text-ink">{status.message}</p>
                <button type="button" onClick={status.retry} className="btn btn-primary mt-4">
                  {t("tryAgain", ui)}
                </button>
              </Message>
            )}
            {status.state === "done" && status.res.kind === "clarify" && (
              <Message tone="info">
                <p className="title-sm">{status.res.message}</p>
                {status.res.options.length > 0 && (
                  <ul className="mt-3 divide-y divide-line">
                    {status.res.options.map((o) => (
                      <li key={o.label}>
                        <button
                          type="button"
                          onClick={() => {
                            if (o.filters.classes?.[0]) setCls(o.filters.classes[0] as 10 | 12);
                            ask(o.query ?? query, { filters: o.filters });
                          }}
                          className="press flex min-h-13 w-full items-center justify-between gap-3 rounded-lg px-2 py-2.5 text-left text-ink"
                        >
                          {o.label}
                          <Icon name="chevron" size={16} className="text-muted" />
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </Message>
            )}
            {status.state === "done" && status.res.kind === "refusal" && (
              <Message tone="stop">
                <p className="font-semibold text-ink">{status.res.message}</p>
                {status.res.suggestion && <p className="mt-2">{status.res.suggestion}</p>}
              </Message>
            )}
            {kit && (
              <div className="flex flex-col gap-6">
                <KitView
                  key={kit.meta.ms}
                  res={kit}
                  ui={ui}
                  actions={
                    <div className="flex flex-wrap items-center gap-2 print:hidden" role="group" aria-label={t("followUps", ui)}>
                      {[
                        { label: t("simpler", ui), q: pick(ui, "Make it simpler", "इसे और सरल बनाइए") },
                        { label: t("another", ui), q: pick(ui, "Give another example", "एक और उदाहरण दीजिए") },
                        { label: t("shorter", ui), q: pick(ui, "Make it shorter", "इसे छोटा कीजिए") },
                      ].map((f) => (
                        <button key={f.label} type="button" onClick={() => followUp(f.q)} className="btn btn-on btn-sm">
                          {f.label}
                        </button>
                      ))}
                    </div>
                  }
                />
                {historyId && <KitRatingForm key={historyId} historyId={historyId} ui={ui} />}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="text-sm text-muted print:hidden">{t("review", ui)}</p>
    </AppShell>
  );
}

/** What a follow-up needs to know about the kit it builds on. */
function toPrevious(query: string, res: KitResponse): PreviousTurn | undefined {
  const language = ((["en", "hi", "ta"] as const).find((l) => res.kits[l]));
  if (!language) return undefined;
  const kit = res.kits[language]!;
  const top = res.sources.find((s) => s.chapter != null);
  return {
    query,
    topic: kit.topic,
    language,
    intent: res.intent,
    chapters: top ? [{ book_code: top.book_code, chapter: top.chapter! }] : [],
  };
}
