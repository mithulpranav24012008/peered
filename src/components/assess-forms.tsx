"use client";

import { useKept } from "@/lib/client/keep";
import { pick } from "@/lib/ui-text";
import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import type { TestResponse } from "@/agent/assess";
import { apiFetch, failureText } from "@/lib/client/api";
import type { ChapterGroup } from "@/lib/profile";
import { ChapterPicker } from "./chapter-picker";
import { FormSection, Working } from "./ui/form";
import { Icon } from "./ui/icon";
import { Segmented } from "./ui/segmented";
import { Stepper } from "./ui/stepper";
import dynamic from "next/dynamic";
import { MAX_PER_KIND, paperRows, type PaperFormat } from "@/agent/paper";

/** Fetched when a test is asked for, so the page opens faster. */
const loadTestView = () => import("./assess-view");
const TestView = dynamic(() => loadTestView().then((m) => m.TestView));

type Status<T> = { state: "idle" } | { state: "loading" } | { state: "done"; res: T } | { state: "message"; text: string; tone: "error" | "info" };

/** Only chapters that are still chosen and have topics ticked. */
export function chosenTopics(topics: Record<string, string[]>, chapters: string[]) {
  return Object.fromEntries(Object.entries(topics).filter(([k, t]) => chapters.includes(k) && t.length));
}

async function post<T>(url: string, body: unknown, language: string, kind: string): Promise<Status<T>> {
  try {
    const r = await apiFetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal: AbortSignal.timeout(240_000) });
    const data = await r.json().catch(() => null);
    if (!r.ok) return { state: "message", tone: "error", text: failureText(language, r.status, data) };
    if (data?.kind === kind) return { state: "done", res: data as T };
    return { state: "message", tone: "info", text: data?.message ?? (pick(language, "Nothing could be made for these chapters.", "इन अध्यायों के लिए नहीं बन सका।")) };
  } catch (err) {
    return { state: "message", tone: "error", text: (err as Error)?.name !== "TimeoutError" ? failureText(language, null) : pick(language, "The request took too long. Please try again.", "अनुरोध में बहुत समय लगा। फिर से कोशिश करें।") };
  }
}

function Result<T>({ status, wait, render }: { status: Status<T>; wait: string; render: (res: T) => ReactNode }) {
  if (status.state === "loading") return <Working>{wait}</Working>;
  if (status.state === "message")
    return (
      <p role="alert" className={`arrive p-5 ${status.tone === "error" ? "rounded-card bg-danger-soft text-ink" : "card"}`}>
        {status.text}
      </p>
    );
  if (status.state === "done") return <>{render(status.res)}</>;
  return null;
}

function NoSubjects({ lang }: { lang: string }) {
  return (
    <p className="card p-6">
      {pick(lang, "Add your classes and subjects in", "यहाँ अध्याय चुनने के लिए अपनी कक्षाएँ और विषय")} <Link href="/settings" className="link">{pick(lang, "Settings", "सेटिंग्स")}</Link> {pick(lang, "to pick chapters here.", "में जोड़ें।")}
    </p>
  );
}

const FORMATS = [
  ["mcq", "Multiple choice", "बहुविकल्पी"],
  ["assertion_reason", "Assertion–reason", "अभिकथन–कारण"],
  ["short_answer", "Short answer", "लघु उत्तर"],
  ["long_answer", "Long answer", "दीर्घ उत्तर"],
  ["case_based", "Case-based", "केस आधारित"],
] as const;
type Format = (typeof FORMATS)[number][0];
type Row = { on: boolean; count: number; marks: number; easy: number; challenging: number };

const DEFAULT_MARKS: Record<Format, number> = { mcq: 1, assertion_reason: 1, short_answer: 2, long_answer: 5, case_based: 4 };

/** A starting split for n questions: about 40% easy, 20% challenging, the rest medium. */
function defaultSplit(n: number) {
  const challenging = n >= 3 ? Math.max(1, Math.round(n * 0.2)) : 0;
  const easy = Math.min(n - challenging, Math.round(n * 0.4));
  return { easy, challenging };
}

/** Fill the table with a CBSE-style mix for a total (the kinds that are ticked, or all of them). */
function rowsFor(total: number, current?: Record<Format, Row>): Record<Format, Row> {
  const on = current ? FORMATS.map((f) => f[0]).filter((f) => current[f].on) : [];
  const plan = paperRows(total, (on.length ? on : FORMATS.map((f) => f[0])) as PaperFormat[]);
  const rows = Object.fromEntries(FORMATS.map(([f]) => [f, { on: false, count: 1, marks: DEFAULT_MARKS[f], easy: 1, challenging: 0 }])) as Record<Format, Row>;
  for (const r of plan) rows[r.format as Format] = { on: true, count: r.count, marks: r.marks, ...defaultSplit(r.count) };
  return rows;
}

/** The numbered topics (and subtopics) of each chosen chapter, fetched once per chapter. */
export function useChapterTopics(chapters: string[]): Record<string, { id: string; title: string }[]> {
  const [lists, setLists] = useState<Record<string, { id: string; title: string }[]>>({});
  const asked = useRef(new Set<string>());
  const [round, setRound] = useState(0);
  useEffect(() => {
    let again: ReturnType<typeof setTimeout> | undefined;
    // A list that could not be fetched is asked for again a little later, a few times.
    const failed = (k: string) => {
      asked.current.delete(k);
      if (round < 5) again ??= setTimeout(() => setRound((n) => n + 1), 4000);
    };
    for (const k of chapters) {
      if (asked.current.has(k)) continue;
      asked.current.add(k);
      apiFetch(`/api/chapter-topics?chapter=${encodeURIComponent(k)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d: { topics?: { id: string; title: string }[] }) => setLists((l) => ({ ...l, [k]: d.topics ?? [] })))
        .catch(() => failed(k));
    }
    return () => clearTimeout(again);
  }, [chapters, round]);
  return lists;
}

/** One row of the "questions by topic" table: a topic or subtopic (empty = the whole chapter) and how many of each kind. */
type TopicRow = { chapter: string; topic: string; counts: Partial<Record<Format, number>> };

/**
 * Questions by topic: rows are topics or subtopics of the chosen chapters, columns the kinds that are on;
 * each cell is how many of that kind to set on that topic. What is not assigned comes from any chosen topic.
 */
function TopicPlan({
  groups,
  chapters,
  picked,
  kinds,
  rows,
  onChange,
  language,
}: {
  groups: ChapterGroup[];
  chapters: string[];
  picked: Record<string, string[]>;
  kinds: { f: Format; name: string; count: number }[];
  rows: TopicRow[];
  onChange: (rows: TopicRow[]) => void;
  language: string;
}) {
  const L = (en: string, h: string) => pick(language, en, h);
  const lists = useChapterTopics(chapters);
  const titleOf = (k: string) => groups.flatMap((g) => g.chapters).find((c) => c.key === k)?.title ?? k;
  const labelOf = (r: { chapter: string; topic: string }) => {
    if (!r.topic) return `${titleOf(r.chapter)} · ${L("whole chapter", "पूरा अध्याय")}`;
    const t = lists[r.chapter]?.find((x) => x.id === r.topic);
    return t ? `${t.id} ${t.title}` : r.topic;
  };
  const [pending, setPending] = useState("");
  const typing = useRef(false);
  const add = (choice: string) => {
    setPending("");
    const [chapter, topic] = choice.split("|");
    if (chapter) onChange([...rows, { chapter, topic: topic ?? "", counts: {} }]);
  };
  const used = new Set(rows.map((r) => `${r.chapter}|${r.topic}`));
  // Topics offered: the ones picked in the chapter list (with their subtopics), or every topic of the chapter.
  const offered = (k: string) => {
    const all = lists[k] ?? [];
    const only = picked[k] ?? [];
    return only.length ? all.filter((t) => only.some((id) => t.id === id || t.id.startsWith(`${id}.`))) : all;
  };
  const assigned = (f: Format, except = -1) => rows.reduce((n, r, i) => n + (i === except ? 0 : (r.counts[f] ?? 0)), 0);
  const setCount = (i: number, f: Format, n: number) => onChange(rows.map((r, j) => (j === i ? { ...r, counts: { ...r.counts, [f]: n } } : r)));
  return (
    <FormSection card title={L("Questions by topic (optional)", "टॉपिक के अनुसार प्रश्न (वैकल्पिक)")}>
      <p className="-mt-1 max-w-[75ch] text-[0.9375rem] text-muted">
        {L(
          "Pick a topic or subtopic and say how many questions of each kind come from it. Questions you don't assign come from any chosen topic.",
          "कोई टॉपिक या उप-टॉपिक चुनें और बताएँ कि उससे हर प्रकार के कितने प्रश्न आएँ। जो प्रश्न किसी टॉपिक को नहीं दिए, वे किसी भी चुने गए टॉपिक से आएँगे।",
        )}
      </p>
      {!chapters.length ? (
        <p className="inset mt-4 px-4 py-3 text-muted">{L("Choose chapters first.", "पहले अध्याय चुनें।")}</p>
      ) : (
        <>
          <select
            value={pending}
            // Typing in the closed list goes through its entries one by one: the row is added on Enter or on leaving it.
            onPointerDown={() => (typing.current = false)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (pending) e.preventDefault();
                add(pending);
              } else typing.current = true;
            }}
            onBlur={() => add(pending)}
            onChange={(e) => (typing.current ? setPending(e.target.value) : add(e.target.value))}
            className="field mt-4 sm:max-w-md"
            aria-label={L("Add a topic", "टॉपिक जोड़ें")}
          >
            <option value="">{L("Choose a topic or subtopic…", "टॉपिक या उप-टॉपिक चुनें…")}</option>
            {chapters.map((k) => (
              <optgroup key={k} label={titleOf(k)}>
                {!used.has(`${k}|`) && <option value={`${k}|`}>{L("Whole chapter", "पूरा अध्याय")}</option>}
                {offered(k)
                  .filter((t) => !used.has(`${k}|${t.id}`))
                  .map((t) => (
                    <option key={t.id} value={`${k}|${t.id}`}>
                      {"\u00a0\u00a0".repeat(Math.max(0, t.id.split(".").length - 2))}
                      {t.id} {t.title}
                    </option>
                  ))}
                {lists[k] === undefined && <option disabled>{L("Loading topics…", "टॉपिक लोड हो रहे हैं…")}</option>}
              </optgroup>
            ))}
          </select>
          {rows.length > 0 && (
            <div className="scroll-x -mx-5 mt-4 px-5 sm:-mx-7 sm:px-7">
              <table className="w-full min-w-[36rem] border-collapse text-[0.9375rem]" aria-label={L("Questions by topic", "टॉपिक के अनुसार प्रश्न")}>
                <thead>
                  <tr className="border-b border-line">
                    <th className={`${TH} text-left`}>{L("Topic", "टॉपिक")}</th>
                    {kinds.map((k) => (
                      <th key={k.f} className={`${TH} text-center`}>
                        {k.name}
                      </th>
                    ))}
                    <th className="w-10" />
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r, i) => (
                    <tr key={`${r.chapter}|${r.topic}`} className="h-14 border-b border-line align-middle">
                      <td className="pr-3 font-medium leading-snug text-ink">{labelOf(r)}</td>
                      {kinds.map((k) => (
                        <td key={k.f} className="px-1 text-center">
                          <Stepper compact value={r.counts[k.f] ?? 0} min={0} max={Math.max(0, k.count - assigned(k.f, i))} label={`${labelOf(r)}: ${k.name}`} onChange={(n) => setCount(i, k.f, n)} />
                        </td>
                      ))}
                      <td className="text-right">
                        <button type="button" onClick={() => onChange(rows.filter((_, j) => j !== i))} className="btn h-9 min-h-9 w-9 p-0 text-muted hover:text-danger" aria-label={`${L("Remove", "हटाएँ")} ${labelOf(r)}`}>
                          <Icon name="close" size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="h-11 align-middle text-sm text-muted">
                    <td>{L("Left for any topic", "किसी भी टॉपिक से")}</td>
                    {kinds.map((k) => {
                      const left = k.count - assigned(k.f);
                      return (
                        <td key={k.f} className={`num px-1 text-center font-semibold ${left < 0 ? "text-danger" : ""}`} data-left={left}>
                          {left}
                        </td>
                      );
                    })}
                    <td />
                  </tr>
                </tfoot>
              </table>
            </div>
          )}
        </>
      )}
    </FormSection>
  );
}

const TH = "px-1 py-2 text-sm font-medium text-muted first:pl-0 last:pr-0";

/** Test generator: chapters (and topics), each kind of question with its count, marks and easy/challenging split, time, language. */
export function TestGenerator({ groups, defaultLanguage }: { groups: ChapterGroup[]; defaultLanguage: "en" | "hi" | "ta" }) {
  // Another set of subjects or language (Settings) starts a new form.
  const work = `test:${defaultLanguage}:${groups.map((g) => g.label).join("|")}`;
  const [chapters, setChapters] = useKept<string[]>(`${work}:chapters`, []);
  const [topics, setTopics] = useKept<Record<string, string[]>>(`${work}:topics`, {});
  const [rows, setRows] = useKept<Record<Format, Row>>(`${work}:rows`, () => rowsFor(20));
  const [topicRows, setTopicRows] = useKept<TopicRow[]>(`${work}:topicRows`, []);
  // The language comes from Settings (or sign-in); there is no picker here.
  const language = defaultLanguage;
  const [status, setStatus] = useKept<Status<TestResponse>>(`${work}:status`, { state: "idle" });
  const L = (en: string, h: string, ta?: string) => pick(language, en, h, ta);
  if (!groups.length) return <NoSubjects lang={language} />;

  const chosen = FORMATS.map(([f]) => [f, rows[f]] as const).filter(([, r]) => r.on);
  const total = chosen.reduce((a, [, r]) => a + r.count * r.marks, 0);
  const setRow = (f: Format, patch: Partial<Row>) =>
    setRows((rs) => {
      const r = { ...rs[f], ...patch };
      // Keep the split inside the row's total: trim challenging first, then easy.
      r.challenging = Math.min(r.challenging, r.count);
      r.easy = Math.min(r.easy, r.count - r.challenging);
      return { ...rs, [f]: r };
    });
  // Questions by topic, for the chosen chapters and the kinds that are on.
  const plan = topicRows.filter((r) => chapters.includes(r.chapter));
  const overAssigned = chosen.some(([f, r]) => plan.reduce((n, t) => n + (t.counts[f] ?? 0), 0) > r.count);
  const canSubmit = chapters.length > 0 && chosen.length > 0 && total <= 100 && !overAssigned && status.state !== "loading";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSubmit) return;
    setStatus({ state: "loading" });
    void loadTestView().catch(() => {});
    const sections = chosen.map(([format, r]) => {
      const topics = plan.filter((t) => (t.counts[format] ?? 0) > 0).map((t) => ({ chapter: t.chapter, ...(t.topic ? { topic: t.topic } : {}), count: t.counts[format]! }));
      return { format, count: r.count, marks: r.marks, easy: r.easy, challenging: r.challenging, ...(topics.length ? { topics } : {}) };
    });
    setStatus(await post<TestResponse>("/api/test", { chapters, sections, topics: chosenTopics(topics, chapters), language }, language, "test"));
  };

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={submit} aria-label={L("Make a test", "परीक्षा बनाइए")} className="flex flex-col gap-4 print:hidden">
        <FormSection card title={L("Chapters", "अध्याय")}>
          <ChapterPicker groups={groups} value={chapters} onChange={setChapters} topics={topics} onTopicsChange={setTopics} max={6} lang={language} />
        </FormSection>

        <FormSection card title={L("Kinds of question (CBSE pattern)", "प्रश्नों के प्रकार (CBSE पैटर्न)")}>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="text-[0.9375rem] text-muted">{L("Quick fill:", "जल्दी भरें:")}</span>
            <Segmented kind="button" label={L("Quick fill:", "जल्दी भरें:")} options={[10, 20, 25, 40, 80].map((m) => ({ value: m, label: `${m} ${L("marks", "अंक")}` }))} value={total} onChange={(m) => setRows((rs) => rowsFor(m, rs))} />
          </div>
          <p className="mt-3 text-sm text-muted sm:hidden">{L("Swipe the table sideways to see every column.", "सभी कॉलम देखने के लिए तालिका को बगल में खिसकाएँ।")}</p>
          <div className="scroll-x -mx-5 mt-3 px-5 sm:-mx-7 sm:px-7">
            <table className={`w-full table-fixed border-collapse text-[0.9375rem] ${language === "ta" ? "min-w-[56rem]" : "min-w-[46rem]"}`}>
              <colgroup>
                <col className="w-[11.5rem]" />
                <col />
                <col />
                <col />
                <col className="w-[5rem]" />
                <col />
                <col className={language === "ta" ? "w-[8rem]" : "w-[5.5rem]"} />
              </colgroup>
              <thead>
                <tr className="border-b border-line">
                  <th className={`${TH} text-left`}>{L("Kind", "प्रकार")}</th>
                  <th className={`${TH} text-center`}>{L("Questions", "प्रश्न")}</th>
                  <th className={`${TH} text-center`}>{L("Marks each", "प्रति प्रश्न अंक")}</th>
                  <th className={`${TH} text-center`}>{L("Easy", "आसान")}</th>
                  <th className={`${TH} text-center`}>{L("Medium", "मध्यम")}</th>
                  <th className={`${TH} text-center`}>{L("Challenging", "कठिन")}</th>
                  <th className={`${TH} text-right`}>{L("Marks", "अंक")}</th>
                </tr>
              </thead>
              <tbody>
                {FORMATS.map(([f, en, h]) => {
                  const r = rows[f];
                  const name = pick(language, en, h);
                  return (
                    <tr key={f} className={`h-14 border-b border-line align-middle ${r.on ? "" : "text-muted"}`}>
                      <td>
                        <label className={`flex min-h-11 items-center gap-2.5 font-medium leading-tight ${r.on ? "text-ink" : ""}`}>
                          <input type="checkbox" checked={r.on} onChange={(e) => setRow(f, { on: e.target.checked })} className="shrink-0" />
                          <span className="min-w-0 wrap-anywhere">{name}</span>
                        </label>
                      </td>
                      {r.on ? (
                        <>
                          <td className="px-1 text-center">
                            <Stepper compact value={r.count} min={1} max={MAX_PER_KIND} label={`${name}: ${L("questions", "प्रश्न")}`} onChange={(n) => setRow(f, { count: n })} />
                          </td>
                          <td className="px-1 text-center">
                            <Stepper compact value={r.marks} min={1} max={10} label={`${name}: ${L("marks each", "प्रति प्रश्न अंक")}`} onChange={(n) => setRow(f, { marks: n })} />
                          </td>
                          <td className="px-1 text-center">
                            <Stepper compact value={r.easy} min={0} max={r.count - r.challenging} label={`${name}: ${L("easy", "आसान")}`} onChange={(n) => setRow(f, { easy: n })} />
                          </td>
                          <td className="num px-1 text-center font-semibold text-ink" aria-label={`${name}: ${L("medium", "मध्यम")}`}>
                            {r.count - r.easy - r.challenging}
                          </td>
                          <td className="px-1 text-center">
                            <Stepper compact value={r.challenging} min={0} max={r.count - r.easy} label={`${name}: ${L("challenging", "कठिन")}`} onChange={(n) => setRow(f, { challenging: n })} />
                          </td>
                          <td className="num text-right font-semibold text-ink">{r.count * r.marks}</td>
                        </>
                      ) : (
                        <td colSpan={6} className="px-2 text-center text-sm">{L("Not in this paper", "इस प्रश्नपत्र में नहीं")}</td>
                      )}
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="h-14 align-middle">
                  <td className="font-semibold text-ink">{L("Total", "कुल")}</td>
                  <td className="num whitespace-nowrap px-1 text-center font-semibold">
                    {chosen.reduce((a, [, r]) => a + r.count, 0)} {L("questions", "प्रश्न")}
                  </td>
                  <td colSpan={3} />
                  <td colSpan={2} className={`num text-right text-xl font-bold tracking-tight ${total > 100 ? "text-danger" : "text-tint"}`} aria-live="polite" data-total-marks={total}>
                    {total} {L("marks", "अंक")}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
          {total > 100 && <p className="mt-1 text-sm text-danger">{L("Keep the paper at 100 marks or less.", "प्रश्नपत्र 100 अंक या उससे कम रखें।")}</p>}
        </FormSection>

        <TopicPlan
          groups={groups}
          chapters={chapters}
          picked={topics}
          kinds={chosen.map(([f, r]) => ({ f, name: pick(language, FORMATS.find((x) => x[0] === f)![1], FORMATS.find((x) => x[0] === f)![2]), count: r.count }))}
          rows={plan}
          onChange={setTopicRows}
          language={language}
        />
        {overAssigned && <p className="note note-bad text-sm">{L("More questions are assigned to topics than that kind has. Lower a topic's count or raise the kind's.", "किसी एक प्रकार में जितने प्रश्न हैं, टॉपिकों को उससे अधिक दे दिए गए हैं। किसी टॉपिक की संख्या घटाएँ या उस प्रकार की संख्या बढ़ाएँ।")}</p>}

        <div className="flex flex-wrap items-center gap-4 py-1">
          <button type="submit" disabled={!canSubmit} className="btn btn-primary w-full sm:w-auto sm:px-8">
            {status.state === "loading" ? L("Making the test…", "परीक्षा बन रही है…") : L("Make the test", "परीक्षा बनाइए")}
          </button>
          <p className="min-w-[min(15rem,100%)] flex-1 text-[0.9375rem] text-muted">{L("Exactly the questions, marks and difficulty you set; answer key and marking scheme checked against the book; blueprint by chapter, difficulty and thinking level.", "आपके तय किए प्रश्न, अंक और कठिनाई; उत्तर कुंजी और अंक योजना पुस्तक से जाँची गई; अध्याय, कठिनाई और चिंतन स्तर के अनुसार ब्लूप्रिंट।")}</p>
        </div>
      </form>
      <Result status={status} wait={L("Reading the chapters, writing the paper and checking every answer against the book… about 10–40 seconds.", "अध्याय पढ़कर प्रश्नपत्र लिखा जा रहा है और हर उत्तर पुस्तक से जाँचा जा रहा है… लगभग 10–40 सेकंड।")} render={(res) => <TestView key={res.meta.ms} res={res} />} />
    </div>
  );
}
