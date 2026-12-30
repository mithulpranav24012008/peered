import { many } from "../lib/db";
import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { errorStatus, gemini, models, withRetry, QUICK_RETRY } from "../lib/gemini/client";
import type { SearchHit } from "../lib/search/types";
import { HomeworkSchema, TestSchema, homeworkClaims, testClaims, totalMarks, type BlueprintRow, type Homework, type TestPaper } from "./assess-schema";
import { sourceBlocks, spreadChunks, toSourceRef } from "./retrieve";
import { cachedTopics, chapterTopics } from "../lib/syllabus/topics";
import { pairedChapter } from "../lib/syllabus/editions";
import { editionFor, outputLanguageLine } from "../lib/lang";
import { pick } from "../lib/ui-text";
import type { SourceRef, Warning } from "./types";
import { checkGrounding, dropBadIds, within } from "./verify";

/**
 * Homework and test generators: the teacher picks chapters (from their own subjects), we sample each
 * chapter from start to end, Gemini writes the sheet or paper, and every answer is fact-checked against
 * the pages, with one retry if more than a quarter is unsupported.
 */

const MAX_UNSUPPORTED = 0.25;
/** No second draft when the first took this long: the teacher's page stops waiting. */
const SECOND_DRAFT_MS = 80_000;
/** ...and the first is shown if the second is not ready by now (the page waits 240 s). */
const GIVE_UP_MS = 170_000;
const TIMEOUT_MS = Number(process.env.ASSESS_TIMEOUT_MS ?? 60_000);

export interface HomeworkRequest {
  chapters: string[];
  /** Total number of questions; `easy` and `challenging` of them at those levels, the rest medium. */
  questions: number;
  easy: number;
  challenging: number;
  include_review: boolean;
  /** Chosen topics per chapter; a chapter left out (or with an empty list) means the whole chapter. */
  topics?: Record<string, string[]>;
  language: "en" | "hi" | "ta";
}

export interface TestSectionRequest {
  format: "mcq" | "assertion_reason" | "short_answer" | "long_answer" | "case_based";
  count: number;
  marks: number;
  easy: number;
  challenging: number;
  /** Optional: how many of these questions to set on a topic or subtopic (no topic = anywhere in that chapter). */
  topics?: { chapter: string; topic?: string; count: number }[];
}

export interface TestRequest {
  chapters: string[];
  /** The kinds of question, in paper order: how many, marks each, and the easy/challenging split (the rest medium). */
  sections: TestSectionRequest[];
  /** Optional: printed in the paper's header when given. */
  minutes?: number;
  topics?: Record<string, string[]>;
  language: "en" | "hi" | "ta";
}

export function requestMarks(req: TestRequest): number {
  return req.sections.reduce((a, s) => a + s.count * s.marks, 0);
}

interface Meta {
  model: string;
  ms: number;
  /** `topics` lists the chosen topics ("11.4 Ohm's Law; …"); empty means the whole chapter. */
  chapters: { key: string; title: string; class: number; subject: string; topics?: string }[];
  grounding: { claims: number; unsupported: number | null };
}

export interface HomeworkResponse {
  kind: "homework";
  homework: Homework;
  request: HomeworkRequest;
  sources: SourceRef[];
  warnings: Warning[];
  /** Questions whose key an independent check disagreed with (numbered from 1). */
  answer_flags?: { id: number; problem: string }[];
  meta: Meta;
}

export interface TestResponse {
  kind: "test";
  test: TestPaper;
  request: TestRequest;
  sources: SourceRef[];
  warnings: Warning[];
  /** Questions whose key an independent check disagreed with (numbered from 1 through the paper). */
  answer_flags?: { id: number; problem: string }[];
  meta: Meta;
}

export interface AssessError {
  kind: "not_found";
  message: string;
}

/** The passages of the chosen topics of a chapter (with their subtopics), spread evenly if there are more than `limit`. */
async function topicChunks(key: string, topicIds: string[], limit: number): Promise<SearchHit[]> {
  const ids = (await chapterTopics(key))
    .filter((t) => topicIds.some((id) => t.id === id || t.id.startsWith(`${id}.`)))
    .flatMap((t) => t.chunkIds);
  const unique = [...new Set(ids)];
  if (!unique.length) return [];
  const pick = unique.length <= limit ? unique : Array.from({ length: limit }, (_, i) => unique[Math.round((i * (unique.length - 1)) / (limit - 1))]);
  const rows = await many<Omit<SearchHit, "score" | "ranks">>(
    `SELECT id, book_code, class, subject, medium, part, chapter, chapter_title, section, page_start, page_end,
            quality, pair_book_code, text
     FROM chunks WHERE id = ANY($1::text[]) ORDER BY id`,
    [pick],
  );
  return rows.map((r) => ({ ...r, score: 0, ranks: {} }));
}

/** "11.4 Ohm's Law; 11.6.1 Resistors in Series" for the chosen topics of a chapter, or "" for the whole chapter. */
export function topicNames(key: string, topicIds: string[] | undefined): string {
  if (!topicIds?.length) return "";
  return cachedTopics(key)
    .filter((t) => topicIds.includes(t.id))
    .map((t) => `${t.id} ${t.title}`)
    .join("; ");
}

/**
 * Chunks for each chosen chapter: only the chosen topics' pages when topics are picked, otherwise spread
 * through the whole chapter; plus a few from the other-language edition for Hindi output.
 */
export async function chapterSources(keys: string[], language: "en" | "hi" | "ta", perChapter: number, topics: Record<string, string[]> = {}): Promise<SearchHit[]> {
  const out: SearchHit[] = [];
  for (const key of keys) {
    const [book, ch] = key.split(":");
    const chosen = topics[key]?.length ? await topicChunks(key, topics[key], perChapter + 2) : [];
    const hits = chosen.length ? chosen : await spreadChunks(book, Number(ch), perChapter);
    out.push(...hits);
    const pair = hits[0]?.pair_book_code;
    const wrongMedium = hits[0] && hits[0].medium !== editionFor(language);
    const other = pairedChapter(book, Number(ch));
    if (pair && wrongMedium && other != null) out.push(...(await spreadChunks(pair, other, Math.ceil(perChapter / 2))));
  }
  return out;
}

const prompts = new Map<string, string>();
function systemPrompt(name: "homework" | "test") {
  if (!prompts.has(name)) prompts.set(name, fs.readFileSync(path.join(process.cwd(), "prompts", "system", `${name}.md`), "utf8"));
  return prompts.get(name)!;
}

/** `read` parses the reply inside the try, so a broken one goes to the other model like a failed call. */
async function callModel<T>(name: "homework" | "test", schema: z.ZodType, message: string, read: (text: string) => T): Promise<{ doc: T; model: string }> {
  const run = async (model: string, timeout: number) => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeout);
    try {
      const res = await withRetry(
        () =>
          gemini().models.generateContent({
            model,
            contents: message,
            config: {
              systemInstruction: systemPrompt(name),
              responseMimeType: "application/json",
              responseJsonSchema: z.toJSONSchema(schema, { target: "draft-7" }),
              temperature: 0.5,
              abortSignal: controller.signal,
            },
          }),
        QUICK_RETRY,
      );
      return read(res.text ?? "");
    } finally {
      clearTimeout(timer);
    }
  };
  try {
    return { doc: await run(models.generate, TIMEOUT_MS), model: models.generate };
  } catch (err) {
    const fallback = models.fallback !== models.generate ? models.fallback : models.fast;
    console.warn(`[${name}] ${models.generate} failed (${errorStatus(err) ?? (err as Error)?.name}); falling back to ${fallback}`);
    return { doc: await run(fallback, TIMEOUT_MS + 20_000), model: fallback };
  }
}

/** A question whose answer can be checked by solving it: one with options, a numerical or a fill-in. */
export interface KeyItem {
  id: number;
  question: string;
  options: string[];
  answer: string;
}

const KeyVerdicts = z.object({ results: z.array(z.object({ id: z.number(), my_answer: z.string(), ok: z.boolean(), problem: z.string() })) });

/**
 * Solve the objective questions independently and compare with the key. The grounding check only shows
 * that the facts are in the book; this catches wrong keys and questions with two correct options.
 * Returns the problems (empty when the key is right); `skipped` when some or all questions got no verdict.
 */
export async function checkAnswerKey(items: KeyItem[]): Promise<{ problems: { id: number; problem: string }[]; skipped: boolean }> {
  if (!items.length) return { problems: [], skipped: false };
  answerCheckPrompt ??= fs.readFileSync(path.join(process.cwd(), "prompts", "system", "answer-check.md"), "utf8");
  const list = items
    .map((q) => `#${q.id}\nQUESTION: ${q.question}${q.options.length ? `\nOPTIONS: ${q.options.map((o, i) => `(${"abcde"[i]}) ${o}`).join("  ")}` : ""}\nGIVEN ANSWER: ${q.answer}`)
    .join("\n\n");
  const ask = (model: string, timeoutMs: number) =>
    withRetry(
      () =>
        gemini().models.generateContent({
          model,
          contents: list,
          config: {
            systemInstruction: answerCheckPrompt!,
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(KeyVerdicts, { target: "draft-7" }),
            temperature: 0,
            abortSignal: AbortSignal.timeout(timeoutMs),
          },
        }),
      QUICK_RETRY,
    );
  try {
    // It runs beside the fact check: a stalled call must not hold up the paper.
    const res = await ask(models.generate, 15_000).catch((err) => {
      console.warn(`[answer-check] ${models.generate} did not answer (${(err as Error)?.name}); asking ${models.fallback}`);
      return ask(models.fallback, 20_000);
    });
    const verdicts = KeyVerdicts.parse(JSON.parse(res.text ?? "{}")).results;
    const saysCorrect = (p: string) => /\b(given answer|answer) (is|are) correct\b|which is correct\b/i.test(p) && !/\b(but|however|also|both|more than one|multiple|no (given|other )?(answer|option)|no given|none|neither|not|incorrect|wrong)\b/i.test(p) && !/\b(but|however|also)\b.*\b(correct|quadratic|true)\b.*\b(option|too|as well)\b/i.test(p);
    const problems = verdicts
      .filter((v) => !v.ok && items.some((q) => q.id === v.id) && !saysCorrect(v.problem))
      .map((v) => ({ id: v.id, problem: v.problem || `Expected ${v.my_answer}` }));
    return { problems, skipped: items.some((q) => !verdicts.some((v) => v.id === q.id)) };
  } catch (err) {
    console.warn(`[answer-check] skipped: ${(err as Error)?.message?.slice(0, 100)}`);
    return { problems: [], skipped: true };
  }
}
let answerCheckPrompt: string | null = null;

const OBJECTIVE_HW = new Set(["mcq", "numerical", "fill_blank"]);
const OBJECTIVE_TEST = new Set(["mcq", "assertion_reason"]);

export function homeworkKeyItems(h: Homework): KeyItem[] {
  return h.questions.flatMap((q, i) => (OBJECTIVE_HW.has(q.type) ? [{ id: i + 1, question: q.question, options: q.options, answer: q.answer.text }] : []));
}

export function testKeyItems(t: TestPaper): KeyItem[] {
  let n = 0;
  return t.sections.flatMap((s) =>
    s.questions.flatMap((q) => {
      n++;
      const numeric = /\d/.test(q.question) && /(calculate|compute|find|solve|ज्ञात|हल|गणना|கணக்கிடு|காண்க|கண்டுபிடி|கண்டறி|தீர்)/i.test(q.question);
      return OBJECTIVE_TEST.has(s.format) || numeric ? [{ id: n, question: q.question, options: q.options, answer: q.answer.text }] : [];
    }),
  );
}

/** Questions that cannot be used as they are: a choice question without its options, or no answer. Numbered like the key check. */
export function brokenQuestions(questions: { choice: boolean; options: string[]; answer: { text: string } }[]): { id: number; problem: string }[] {
  return questions.flatMap((q, i) => {
    const options = q.options.map((o) => o.trim()).filter(Boolean);
    if (q.choice && options.length < 4) return [{ id: i + 1, problem: `It needs 4 options and has ${options.length}.` }];
    if (q.choice && new Set(options.map((o) => o.toLowerCase())).size < options.length) return [{ id: i + 1, problem: "Two of its options are the same." }];
    return q.answer.text.trim() ? [] : [{ id: i + 1, problem: "It has no answer." }];
  });
}

const parse = <T>(schema: z.ZodType<T>, text: string, language: "en" | "hi" | "ta"): T => {
  const json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  json.language = language;
  return schema.parse(json);
};

function chapterList(sources: SearchHit[], keys: string[]) {
  return keys.map((key) => {
    const [book, ch] = key.split(":");
    const h = sources.find((s) => s.book_code === book && s.chapter === Number(ch));
    return { key, title: h?.chapter_title ?? key, class: h?.class ?? 0, subject: h?.subject ?? "" };
  });
}

function groundingWarnings(check: Awaited<ReturnType<typeof checkGrounding>>, language: "en" | "hi" | "ta"): Warning[] {
  const w: Warning[] = [];
  if (check.unsupported.length) {
    w.push({
      code: check.unsupportedRatio > MAX_UNSUPPORTED ? "partial" : "unsupported_claims",
      message:
        pick(
          language,
          `Answers not fully supported by the textbook: ${check.unsupported.length}. Check them before handing out.`,
          `पुस्तक से पूरी तरह पुष्ट न होने वाले उत्तर: ${check.unsupported.length}। देने से पहले जाँच लें।`,
          `நூலால் முழுமையாக உறுதிப்படுத்தப்படாத விடைகள்: ${check.unsupported.length}. வழங்கும் முன் சரிபாருங்கள்.`,
        ),
      details: check.unsupported.map((x) => `${x.claim.text.slice(0, 200)} — ${x.reason}`),
    });
  }
  if (check.skipped) w.push({ code: "partial", message: pick(language, "The answer check could not run (busy or quota), so the answers were not fully checked.", "उत्तरों की जाँच नहीं हो सकी (सेवा व्यस्त या सीमा पूरी), इसलिए उत्तर पूरी तरह जाँचे नहीं गए।") });
  return w;
}

async function generateChecked<T>(
  name: "homework" | "test",
  schema: z.ZodType<T>,
  claimsOf: (x: T) => ReturnType<typeof homeworkClaims>,
  baseMessage: string,
  sources: SearchHit[],
  language: "en" | "hi" | "ta",
  keyItems: (x: T) => KeyItem[],
  /** Problems seen without asking a model. */
  broken: (x: T) => { id: number; problem: string }[],
  prepare: (x: T) => T = (x) => x,
) {
  const t0 = Date.now();
  const read = (text: string) => prepare(parse(schema, text, language));
  const message = (feedback?: string[]) =>
    [baseMessage, ...(feedback?.length ? ["A CHECK OF YOUR LAST ANSWER FOUND THESE PROBLEMS. Fix them, using only the SOURCES:", ...feedback.map((f) => `- ${f}`)] : []), "", "SOURCES:", sourceBlocks(sources)].join("\n");
  let gen = await callModel(name, schema, message(), read);
  let doc = gen.doc;
  const ids = new Set(sources.map((s) => s.id));
  // Made-up source ids are removed first, so an answer left without a source counts as unsupported.
  const checkDoc = async (d: T) => {
    const badIds = dropBadIds(d as object, ids);
    const [facts, key] = await Promise.all([checkGrounding(claimsOf(d), sources, badIds), checkAnswerKey(keyItems(d))]);
    const seen = broken(d);
    return { check: { ...facts, skipped: facts.skipped || key.skipped }, keyProblems: [...seen, ...key.problems.filter((k) => !seen.some((b) => b.id === k.id))].sort((a, b) => a.id - b.id) };
  };
  let { check, keyProblems } = await checkDoc(doc);
  if ((check.unsupportedRatio > MAX_UNSUPPORTED || keyProblems.length) && (doc as { in_syllabus: boolean }).in_syllabus && Date.now() - t0 < SECOND_DRAFT_MS) {
    const feedback = [
      ...keyProblems.map((k) => `Question ${k.id}: the answer key is wrong or the question has more than one correct answer — ${k.problem}. Rewrite this question so exactly one answer is correct, and give that answer.`),
      ...check.unsupported.slice(0, 8).map((x) => `"${x.claim.text.slice(0, 160)}" — ${x.reason}`),
    ];
    // If the second attempt fails (quota, a busy model, bad JSON), the first draft is kept, with its warnings.
    try {
      const { again, second } = await within(GIVE_UP_MS - (Date.now() - t0), async () => {
        const again = await callModel(name, schema, message(feedback), read);
        return { again, second: await checkDoc(again.doc) };
      });
      const fewer = second.check.unsupported.length + second.keyProblems.length <= check.unsupported.length + keyProblems.length;
      if ((again.doc as { in_syllabus: boolean }).in_syllabus && !second.check.skipped && fewer) {
        ({ check, keyProblems } = second);
        gen = again;
        doc = again.doc;
      }
    } catch (err) {
      console.warn(`[${name}] second attempt failed, keeping the first: ${(err as Error)?.message?.slice(0, 100)}`);
    }
  }
  return { doc, check, keyProblems, model: gen.model };
}

/** How many questions of each difficulty a sheet has. */
export function difficultyCounts(h: Homework) {
  const c = { easy: 0, medium: 0, challenging: 0 };
  for (const q of h.questions) c[q.difficulty] = (c[q.difficulty] ?? 0) + 1;
  return c;
}

export async function runHomework(req: HomeworkRequest): Promise<HomeworkResponse | AssessError> {
  const t0 = Date.now();
  await Promise.all(req.chapters.map((k) => chapterTopics(k))); // topic names for the prompt and the result
  const sources = await chapterSources(req.chapters, req.language, req.chapters.length > 2 ? 5 : 7, req.topics);
  if (!sources.length) return { kind: "not_found", message: pick(req.language, "Those chapters are not in the books.", "ये अध्याय पुस्तकों में नहीं हैं।") };
  const message = [
    `CHAPTERS: ${chapterList(sources, req.chapters).map((c) => `${c.title} (Class ${c.class} ${c.subject})${topicNames(c.key, req.topics?.[c.key]) ? ` — ONLY these topics: ${topicNames(c.key, req.topics?.[c.key])}` : ""}`).join("; ")}`,
    ...(Object.values(req.topics ?? {}).some((t) => t.length) ? ["Set questions only on the topics listed for each chapter (the whole chapter where none are listed)."] : []),
    `NUMBER OF QUESTIONS: exactly ${req.questions} — ${req.easy} easy, ${req.questions - req.easy - req.challenging} medium, ${req.challenging} challenging (label each question's difficulty)`,
    `REVIEW QUESTIONS FROM EARLIER IDEAS: ${req.include_review ? "yes, 1-2" : "no"}`,
    `OUTPUT LANGUAGE: ${outputLanguageLine(req.language)}`,
  ].join("\n");
  const { doc, check, keyProblems, model } = await generateChecked("homework", HomeworkSchema, homeworkClaims, message, sources, req.language, homeworkKeyItems, (h) => brokenQuestions(h.questions.map((q) => ({ ...q, choice: q.type === "mcq" }))));
  if (!doc.in_syllabus) return { kind: "not_found", message: pick(req.language, "The books do not cover these chapters well enough for homework.", "पुस्तकों में इन अध्यायों की सामग्री गृहकार्य के लिए पर्याप्त नहीं है।") };
  const warnings = [...groundingWarnings(check, req.language), ...keyWarnings(keyProblems, req.language), ...tamilNote(req.language)];
  const counts = difficultyCounts(doc);
  const wanted = { easy: req.easy, medium: req.questions - req.easy - req.challenging, challenging: req.challenging };
  if (doc.questions.length !== req.questions || counts.easy !== wanted.easy || counts.challenging !== wanted.challenging) {
    warnings.push({
      code: "partial",
      message:
        req.language === "hi"
          ? `गृहकार्य में ${doc.questions.length} प्रश्न हैं (${counts.easy} आसान, ${counts.medium} मध्यम, ${counts.challenging} कठिन); आपने ${req.questions} माँगे थे (${wanted.easy}, ${wanted.medium}, ${wanted.challenging})।`
          : req.language === "ta"
          ? `இந்த வீட்டுப்பாடத்தில் ${doc.questions.length} வினாக்கள் (${counts.easy} எளிது, ${counts.medium} நடுத்தரம், ${counts.challenging} கடினம்); நீங்கள் கேட்டது ${req.questions} (${wanted.easy}, ${wanted.medium}, ${wanted.challenging}).`
          : `This homework has ${doc.questions.length} questions (${counts.easy} easy, ${counts.medium} medium, ${counts.challenging} challenging); you asked for ${req.questions} (${wanted.easy}, ${wanted.medium}, ${wanted.challenging}).`,
    });
  }
  return { kind: "homework", homework: doc, request: req, sources: citedFirst(sources, doc), warnings, answer_flags: keyProblems, meta: meta(model, t0, sources, req.chapters, check, req.topics) };
}

const FORMAT_NAMES: Record<BlueprintRow["format"], string> = {
  mcq: "multiple choice",
  assertion_reason: "assertion–reason",
  short_answer: "short answer",
  long_answer: "long answer",
  case_based: "case-based",
};

/**
 * Give every question the marks from the blueprint. Sections are matched to blueprint rows by kind (the model
 * sometimes writes them in another order) and put in the asked order; the rest are matched in order.
 * Returns how many sections did not have the planned number of questions, and which row each section answers.
 */
export function applyBlueprint(t: TestPaper, plan: BlueprintRow[]): { test: TestPaper; mismatched: number; rows: (number | null)[] } {
  let mismatched = Math.abs(t.sections.length - plan.length);
  const left = new Set(t.sections.map((_, i) => i));
  const match = plan.map((row, i) => (t.sections[i]?.format === row.format && left.delete(i) ? i : -1));
  const take = (ok: (s: TestPaper["sections"][number]) => boolean) => [...left].find((i) => ok(t.sections[i]) && left.delete(i)) ?? -1;
  plan.forEach((row, r) => {
    if (match[r] < 0) match[r] = take((s) => s.format === row.format && s.questions.length === row.count);
    if (match[r] < 0) match[r] = take((s) => s.format === row.format);
  });
  plan.forEach((_, r) => {
    if (match[r] < 0) match[r] = take(() => true);
  });
  const order = [...match.map((i, r) => ({ i, row: plan[r] as BlueprintRow | undefined })), ...[...left].map((i) => ({ i, row: undefined }))].filter((x) => x.i >= 0);
  const rows = order.map((x) => (x.row ? plan.indexOf(x.row) : null));
  const sections = order.map(({ i, row }, at) => {
    const s = { ...t.sections[i], name: t.sections[at].name }; // "Section A" stays first
    if (!row) return s;
    if (s.questions.length !== row.count) mismatched++;
    return { ...s, format: row.format, questions: s.questions.map((q) => ({ ...q, marks: row.marks })) };
  });
  return { test: { ...t, sections }, mismatched, rows };
}

/** "Chemical Reactions and Equations — 1.2 Types of Chemical Reactions" (or the chapter title alone). */
export function topicLabel(key: string, topic: string | undefined, chapterTitle: string): string {
  if (!topic) return chapterTitle;
  const t = cachedTopics(key).find((x) => x.id === topic);
  return t ? `${t.id} ${t.title}` : chapterTitle;
}

/** The "from topics" part of a section line in the paper structure. */
function topicLine(s: TestSectionRequest, titles: Map<string, string>): string {
  if (!s.topics?.length) return "";
  const named = s.topics.map((a) => `${a.count} on "${topicLabel(a.chapter, a.topic, titles.get(a.chapter) ?? a.chapter)}"${a.topic ? "" : " (anywhere in that chapter)"}`);
  const rest = s.count - s.topics.reduce((n, a) => n + a.count, 0);
  return `; BY TOPIC: ${named.join(", ")}${rest > 0 ? `; the other ${rest} on any chosen topic` : ""}`;
}

/** Sections where fewer questions carry an assigned topic than asked, for the teacher. */
export function topicMismatches(t: TestPaper, sections: (TestSectionRequest | undefined)[], labels: (a: { chapter: string; topic?: string }) => string): string[] {
  return t.sections.flatMap((s, i) => {
    const want = sections[i]?.topics ?? [];
    return want.flatMap((a) => {
      const label = labels(a);
      const [id, ...name] = label.split(" ");
      // The number must be the topic's own ("11.2" is not "1.2"); a question with no topic noted may be from anywhere in the chapter.
      const on = (topic: string) => (a.topic ? topic.match(/\d+(?:\.\d+)*/)?.[0] === id || (name.length > 0 && topic.includes(name.join(" "))) : !topic || topic.includes(label));
      const got = s.questions.filter((q) => on((q.topic ?? "").trim())).length;
      return got < a.count ? [`${s.name}: ${label} – ${got}/${a.count}`] : [];
    });
  });
}

export async function runTest(req: TestRequest): Promise<TestResponse | AssessError> {
  const t0 = Date.now();
  await Promise.all(req.chapters.map((k) => chapterTopics(k))); // topic names for the prompt and the result
  const order: TestSectionRequest["format"][] = ["mcq", "assertion_reason", "short_answer", "long_answer", "case_based"];
  const sections = [...req.sections].sort((a, b) => order.indexOf(a.format) - order.indexOf(b.format));
  const plan: BlueprintRow[] = sections.map((s) => ({ format: s.format, count: s.count, marks: s.marks }));
  const total = requestMarks(req);
  const base = await chapterSources(req.chapters, req.language, req.chapters.length > 3 ? 5 : 8, req.topics);
  // Make sure every topic a question is assigned to has its own pages among the sources.
  const seen = new Set(base.map((h) => h.id));
  const sources = [...base];
  for (const a of sections.flatMap((s) => s.topics ?? [])) {
    const extra = a.topic ? await topicChunks(a.chapter, [a.topic], 4) : [];
    for (const h of extra) {
      if (seen.has(h.id)) continue;
      seen.add(h.id);
      sources.push(h);
    }
  }
  if (!sources.length) return { kind: "not_found", message: pick(req.language, "Those chapters are not in the books.", "ये अध्याय पुस्तकों में नहीं हैं।") };
  const titles = new Map(chapterList(sources, req.chapters).map((c) => [c.key, c.title] as const));
  const byTopic = sections.some((s) => s.topics?.length);
  const message = [
    `CHAPTERS: ${chapterList(sources, req.chapters).map((c) => `${c.title} (Class ${c.class} ${c.subject})${topicNames(c.key, req.topics?.[c.key]) ? ` — ONLY these topics: ${topicNames(c.key, req.topics?.[c.key])}` : ""}`).join("; ")}`,
    ...(Object.values(req.topics ?? {}).some((t) => t.length) ? ["Set questions only on the topics listed for each chapter (the whole chapter where none are listed)."] : []),
    `TOTAL MARKS: ${total}`,
    ...(req.minutes ? [`DURATION: ${req.minutes} minutes`] : []),
    `PAPER STRUCTURE (follow exactly: one section per line, in this order, with exactly this many questions and exactly this difficulty split; label each question's difficulty; the marks are set from this):`,
    ...sections.map(
      (s, i) =>
        `- Section ${String.fromCharCode(65 + i)}: ${s.count} × ${FORMAT_NAMES[s.format]} of ${s.marks} mark${s.marks > 1 ? "s" : ""} each (format: ${s.format}) — ${s.easy} easy, ${s.count - s.easy - s.challenging} medium, ${s.challenging} challenging${topicLine(s, titles)}`,
    ),
    ...(byTopic
      ? ["Where a section lists BY TOPIC, set exactly that many of its questions on each named topic, using that topic's pages in the SOURCES, and copy the topic's name into the question's `topic` field. Leave `topic` empty for questions not assigned to a topic."]
      : []),
    `OUTPUT LANGUAGE: ${outputLanguageLine(req.language)}`,
  ].join("\n");
  const gen = await generateChecked("test", TestSchema, testClaims, message, sources, req.language, testKeyItems, (t) => brokenQuestions(t.sections.flatMap((s) => s.questions.map((q) => ({ ...q, choice: OBJECTIVE_TEST.has(s.format) })))), (t) => applyBlueprint(t, plan).test);
  const { doc, check, keyProblems, model } = gen;
  if (!doc.in_syllabus) return { kind: "not_found", message: pick(req.language, "The books do not cover these chapters well enough for a test.", "पुस्तकों में इन अध्यायों की सामग्री परीक्षा के लिए पर्याप्त नहीं है।") };
  const warnings = [...groundingWarnings(check, req.language), ...keyWarnings(keyProblems, req.language), ...tamilNote(req.language)];
  const sum = totalMarks(doc);
  if (sum !== total) {
    warnings.push({ code: "partial", message: pick(req.language, `The questions add up to ${sum} marks, not ${total}: a section has a different number of questions than asked. Check it before printing.`, `प्रश्नों के कुल अंक ${sum} हैं, ${total} नहीं: किसी खंड में माँगी गई संख्या से अलग प्रश्न हैं। छापने से पहले जाँच लें।`) });
  }
  // A section the model left out must not shift the comparison of the ones after it.
  const asked = applyBlueprint(doc, plan).rows.map((r) => (r === null ? undefined : sections[r]));
  const strays = topicMismatches(doc, asked, (a) => topicLabel(a.chapter, a.topic, titles.get(a.chapter) ?? a.chapter));
  if (strays.length) {
    warnings.push({ code: "partial", message: pick(req.language, `Fewer questions than asked are on these topics: ${strays.join("; ")}. Check them before printing.`, `इन टॉपिक पर माँगे से कम प्रश्न हैं: ${strays.join("; ")}। छापने से पहले जाँच लें।`, `இந்தத் தலைப்புகளில் கேட்டதைவிடக் குறைவான வினாக்கள் உள்ளன: ${strays.join("; ")}. அச்சிடும் முன் சரிபாருங்கள்.`) });
  }
  const off = splitMismatches(doc, asked);
  if (off.length) {
    warnings.push({ code: "partial", message: pick(req.language, `The easy / medium / challenging split differs from what you asked (made → asked): ${off.join("; ")}.`, `आसान / मध्यम / कठिन का बँटवारा आपकी माँग से अलग है (बना → माँगा): ${off.join("; ")}।`, `எளிது / நடுத்தரம் / கடினம் பிரிவு நீங்கள் கேட்டதிலிருந்து வேறுபடுகிறது (உள்ளது → கேட்டது): ${off.join("; ")}.`) });
  }
  return { kind: "test", test: doc, request: req, sources: citedFirst(sources, doc), warnings, answer_flags: keyProblems, meta: meta(model, t0, sources, req.chapters, check, req.topics) };
}

/** Sections whose difficulty split differs from the request, described for the teacher. */
export function splitMismatches(t: TestPaper, sections: (TestSectionRequest | undefined)[]): string[] {
  return t.sections.flatMap((s, i) => {
    const want = sections[i];
    if (!want) return [];
    const got = { easy: 0, medium: 0, challenging: 0 };
    for (const q of s.questions) if (q.difficulty) got[q.difficulty]++;
    const wantMedium = want.count - want.easy - want.challenging;
    return got.easy === want.easy && got.challenging === want.challenging && got.medium === wantMedium
      ? []
      : [`${s.name} (${got.easy}/${got.medium}/${got.challenging} → ${want.easy}/${wantMedium}/${want.challenging})`];
  });
}

function tamilNote(language: "en" | "hi" | "ta"): Warning[] {
  return language === "ta" ? [{ code: "translated_from_english", message: "NCERT தமிழ்ப் பதிப்பு இல்லை. எனவே இது ஆங்கிலப் பதிப்பின் பக்கங்களிலிருந்து தமிழில் எழுதப்பட்டு, அவற்றுடன் சரிபார்க்கப்பட்டது. தமிழ்ச் சொற்களை உங்கள் மாநிலப் பாடநூலுடன் ஒப்பிட்டுப் பாருங்கள்." }] : [];
}

function keyWarnings(problems: { id: number; problem: string }[], language: "en" | "hi" | "ta"): Warning[] {
  if (!problems.length) return [];
  return [
    {
      code: "unsupported_claims",
      message:
        language === "hi"
          ? `प्रश्न ${problems.map((p) => p.id).join(", ")} की उत्तर कुंजी पर संदेह है। देने से पहले जाँच लें।`
          : language === "ta"
          ? `வினா ${problems.map((p) => p.id).join(", ")}-இன் விடைக் குறிப்பைச் சரிபாருங்கள்: தனியான சரிபார்ப்பு அதனுடன் ஒத்துப்போகவில்லை.`
          : `Check the answer key for question${problems.length > 1 ? "s" : ""} ${problems.map((p) => p.id).join(", ")}: an independent check did not agree with it.`,
      details: problems.map((p) => `Q${p.id}: ${p.problem}`),
    },
  ];
}

function citedFirst(sources: SearchHit[], doc: object): SourceRef[] {
  const cited = new Set(JSON.stringify(doc).match(/"[a-z]{4,5}\d-[a-z0-9-]+-\d{3}"/g)?.map((s) => s.slice(1, -1)) ?? []);
  return [...sources.filter((s) => cited.has(s.id)), ...sources.filter((s) => !cited.has(s.id))].slice(0, 12).map(toSourceRef);
}

function meta(model: string, t0: number, sources: SearchHit[], keys: string[], check: Awaited<ReturnType<typeof checkGrounding>>, topics?: Record<string, string[]>): Meta {
  return {
    model,
    ms: Date.now() - t0,
    chapters: chapterList(sources, keys).map((c) => ({ ...c, topics: topicNames(c.key, topics?.[c.key]) })),
    grounding: { claims: check.claims.length, unsupported: check.skipped ? null : check.unsupported.length },
  };
}
