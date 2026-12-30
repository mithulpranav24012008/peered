import { cachedBookTitle, loadBooks } from "../lib/syllabus/catalog";
import { many } from "../lib/db";
import { listBooks } from "../lib/search/db";
import { hintsToFilters } from "../lib/search/hints";
import { search } from "../lib/search/hybrid";
import type { SearchFilters, SearchHit } from "../lib/search/types";
import { CRAFT_WORDS, type Understanding } from "./understand";
import type { SourceRef } from "./types";
import { chapterPdfUrl } from "../lib/syllabus/pdf";
import { pairedChapter } from "../lib/syllabus/editions";
import { cleanBookText } from "../lib/text/clean";

export interface Retrieved {
  hits: SearchHit[];
  filters: SearchFilters;
  mode: string;
}

/** Search with the teacher's picks plus hints from the question; keeps hits with their text. */
export async function retrieve(query: string, u: Understanding, base: SearchFilters, limit = 8): Promise<Retrieved> {
  // With chapters already chosen, a number inside a chapter's name ("अध्याय 1 (Amines)") is not a hint.
  const filters = base.chapter_keys?.length ? { ...base } : hintsToFilters(u.hints, base, await listBooks());
  // "My students get bored in X, how do I hook them?": the sentence is mostly about the lesson, which pulls
  // the meaning-based search off the topic. Search with the topic words only.
  if (CRAFT_WORDS.test(query) && u.terms.length) query = u.terms.join(" ");
  // The books have no Tamil edition and Tamil material is written from the English one: a Tamil question is matched by
  // meaning, which the scanned Hindi pages confuse.
  if (u.language === "ta" && !filters.media && !filters.book_codes?.length && !filters.chapter_keys?.length) filters.media = ["en"];
  let hits = await search(query, { filters, limit, withText: true });
  // "Class 10 probability" with both classes in scope: when the class named has it, keep to that class.
  const named = u.hints.classes.length === 1 ? u.hints.classes[0] : null;
  if (named != null && (filters.classes?.length ?? 2) > 1 && hits.some((h) => h.class === named) && hits.some((h) => h.class !== named)) {
    hits = await search(query, { filters: { ...filters, classes: [named] }, limit, withText: true });
  }
  // A chapter number the book does not have ("Chemistry chapter 14"): keep the class and subject.
  if (hits.length === 0 && u.hints.chapter != null && !base.chapter_keys?.length) {
    hits = await search(query, { filters: hintsToFilters({ ...u.hints, chapter: null }, base, await listBooks()), limit, withText: true });
  }
  // If the subject/chapter hint was too narrow (e.g. a wrong guess), retry with the teacher's picks only.
  if (hits.length === 0 && (filters.subjects || filters.media || filters.chapter != null || filters.chapter_keys)) {
    hits = await search(query, { filters: base, limit, withText: true });
  }
  return { hits, filters, mode: hits.some((h) => h.ranks.vector) ? "hybrid" : "keyword" };
}

/** Best chunks of one chapter (used to add the other-language edition, or to keep a follow-up on the same chapter). */
export async function chapterChunks(book_code: string, chapter: number, limit = 4): Promise<SearchHit[]> {
  await loadBooks().catch(() => []);
  const rows = await many<Omit<SearchHit, "score" | "ranks">>(
    `SELECT id, book_code, class, subject, medium, part, chapter, chapter_title, section, page_start, page_end,
            quality, pair_book_code, text
     FROM chunks WHERE book_code = $1 AND chapter = $2 ORDER BY id LIMIT $3`,
    [book_code, chapter, limit],
  );
  return rows.map((r) => ({ ...r, score: 0, ranks: {} }));
}

/** `limit` chunks spread evenly through a chapter (start, middle and end), for homework and tests that cover it all. */
export async function spreadChunks(book_code: string, chapter: number, limit = 6): Promise<SearchHit[]> {
  await loadBooks().catch(() => []);
  const ids = (await many<{ id: string }>("SELECT id FROM chunks WHERE book_code = $1 AND chapter = $2 ORDER BY id", [book_code, chapter])).map((r) => r.id);
  if (!ids.length) return [];
  const pick = ids.length <= limit ? ids : Array.from({ length: limit }, (_, i) => ids[Math.round((i * (ids.length - 1)) / (limit - 1))]);
  const rows = await many<Omit<SearchHit, "score" | "ranks">>(
    `SELECT id, book_code, class, subject, medium, part, chapter, chapter_title, section, page_start, page_end,
            quality, pair_book_code, text
     FROM chunks WHERE id = ANY($1::text[]) ORDER BY id`,
    [pick],
  );
  return rows.map((r) => ({ ...r, score: 0, ranks: {} }));
}

/**
 * Add a few chunks from the other-language edition of the top chapter (Hindi ↔ English).
 * Target-language chunks give the right terminology; the English edition often has cleaner text
 * than the OCR'd Hindi pages, which helps grounding. Chunks in the kit's language come first.
 */
export async function addPairLanguage(hits: SearchHit[], target: "en" | "hi", max = 3): Promise<SearchHit[]> {
  const top = hits.find((h) => h.chapter != null);
  const other = top?.pair_book_code ? pairedChapter(top.book_code, top.chapter!) : null;
  if (!top?.pair_book_code || other == null) return hits;
  const have = new Set(hits.map((h) => h.id));
  const extra = (await chapterChunks(top.pair_book_code, other, max)).filter((h) => !have.has(h.id));
  const all = [...hits, ...extra];
  return [...all.filter((h) => h.medium === target), ...all.filter((h) => h.medium !== target)];
}

/** Distinct chapters among the hits, in rank order. */
export function chaptersOf(hits: SearchHit[]): { book_code: string; chapter: number; title: string; class: number; subject: string; count: number }[] {
  const map = new Map<string, { book_code: string; chapter: number; title: string; class: number; subject: string; count: number }>();
  for (const h of hits) {
    if (h.chapter == null) continue;
    // Treat the two language editions of a chapter as one.
    const other = h.pair_book_code ? pairedChapter(h.book_code, h.chapter) : null;
    const key = [`${h.book_code}:${h.chapter}`, ...(other != null ? [`${h.pair_book_code}:${other}`] : [])].sort()[0];
    const e = map.get(key) ?? { book_code: h.book_code, chapter: h.chapter, title: h.chapter_title, class: h.class, subject: h.subject, count: 0 };
    e.count++;
    map.set(key, e);
  }
  return [...map.values()];
}

export function toSourceRef(h: SearchHit): SourceRef {
  const pages = h.page_start == null ? "" : h.page_end && h.page_end !== h.page_start ? `${h.page_start}–${h.page_end}` : `${h.page_start}`;
  return {
    id: h.id,
    book_code: h.book_code,
    book_title: bookTitle(h.book_code),
    class: h.class,
    subject: h.subject,
    medium: h.medium,
    chapter: h.chapter,
    chapter_title: h.chapter_title,
    section: h.section,
    pages,
    // #page=N opens the chapter PDF at the cited page (page numbers are positions in the chapter PDF).
    source_url: chapterPdfUrl(h.book_code, h.chapter, h.page_start),
    quality: h.quality,
  };
}

/** Book title from the catalog (loaded by search and the chunk helpers before sources are shown). */
export function bookTitle(book_code: string): string {
  return cachedBookTitle(book_code) ?? book_code;
}

/** SOURCE blocks for the prompt. */
export function sourceBlocks(hits: SearchHit[]): string {
  return hits
    .map((h) => {
      const pages = h.page_start == null ? "" : ` · pages ${h.page_start}${h.page_end && h.page_end !== h.page_start ? `–${h.page_end}` : ""}`;
      return `<SOURCE id="${h.id}">\nClass ${h.class} · ${h.subject} · ${bookTitle(h.book_code)} · ${h.chapter_title}${pages}\n${cleanBookText(h.text ?? "").trim()}\n</SOURCE>`;
    })
    .join("\n\n");
}
