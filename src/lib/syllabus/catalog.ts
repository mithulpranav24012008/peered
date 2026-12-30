import { many } from "../db";
import { pairedChapter } from "./editions";
import type { BookEntry, Medium } from "./types";

export interface CatalogChapter {
  chapter: number;
  title: string;
  pair_title: string | null;
}

export interface CatalogBook {
  book_code: string;
  title: string;
  medium: Medium;
  pair_book_code: string | null;
  chapters: CatalogChapter[];
}

export interface CatalogSubject {
  name: string;
  books: CatalogBook[];
}

export type Catalog = Record<"10" | "12", CatalogSubject[]>;

let cache: { at: number; catalog: Catalog; books: BookEntry[] } | null = null;
const TTL_MS = 10 * 60_000;

/** A book's title from the catalog once it has been loaded (null before that). */
export function cachedBookTitle(bookCode: string): string | null {
  return cache?.books.find((b) => b.book_code === bookCode)?.title ?? null;
}

/** Every book entry as in data/processed/books.json, from the catalog_books table (cached for 10 minutes). */
export async function loadBooks(): Promise<BookEntry[]> {
  return (await load()).books;
}

/** Classes → subjects → books → chapters, from the catalog_books table (loaded by scripts/db/load-content.ts). */
export async function loadCatalog(): Promise<Catalog> {
  return (await load()).catalog;
}

/** Chapters ("jesc1:11") with the same chapter of the other-language edition, and each one's title. Unknown ones are left out. */
export async function bothEditions(keys: string[]): Promise<{ key: string; title: string }[]> {
  if (!keys.length) return [];
  const books = Object.values(await loadCatalog()).flatMap((subjects) => subjects.flatMap((s) => s.books));
  const out = new Map<string, string>();
  for (const key of keys) {
    const [code, n] = key.split(":");
    const book = books.find((b) => b.book_code === code);
    const chapter = book?.chapters.find((c) => c.chapter === Number(n));
    if (!book || !chapter) continue;
    out.set(key, chapter.title);
    const pair = books.find((b) => b.book_code === book.pair_book_code);
    // The topic names the ticked edition's title, so the pair goes by that title too.
    const other = pairedChapter(code, Number(n));
    if (pair?.chapters.some((c) => c.chapter === other)) out.set(`${pair.book_code}:${other}`, chapter.title);
  }
  return [...out].map(([key, title]) => ({ key, title }));
}

let names: { at: number; list: string[] } | null = null;

/** Chapter names in every edition, longest first ("अध्याय 9 (Heredity)" gives "Heredity"). Empty if the catalog is not loaded. */
export async function chapterNames(): Promise<string[]> {
  const c = await load().catch(() => null);
  if (!c || !cache) return [];
  if (names?.at === cache.at) return names.list;
  const all = Object.values(c.catalog).flatMap((subjects) => subjects.flatMap((s) => s.books.flatMap((b) => b.chapters.flatMap((ch) => [ch.title, ch.pair_title ?? ""]))));
  const list = [...new Set(all.map((t) => (t.match(/^(?:अध्याय|Chapter)\s*\d+\s*\((.+)\)$/)?.[1] ?? t).trim()))].filter((t) => t.length >= 6).sort((a, b) => b.length - a.length);
  names = { at: cache.at, list };
  return list;
}

async function load(): Promise<{ catalog: Catalog; books: BookEntry[] }> {
  if (cache && Date.now() - cache.at < TTL_MS) return cache;
  const books = (await many<{ entry: BookEntry | string }>("SELECT entry FROM catalog_books ORDER BY sort")).map((r) =>
    typeof r.entry === "string" ? (JSON.parse(r.entry) as BookEntry) : r.entry,
  );
  if (!books.length) throw new Error("The book catalog is empty: run `npm run db:load`.");
  // The stored title is that of the same number in the other edition; a few chapters have another number there.
  const pairTitle = (b: BookEntry, chapter: number, stored: string | null) => {
    const other = pairedChapter(b.book_code, chapter);
    if (other === chapter) return stored;
    return books.find((x) => x.book_code === b.pair_book_code)?.chapters.find((c) => c.chapter === other && c.part === "chapter")?.title ?? null;
  };
  const catalog: Catalog = { "10": [], "12": [] };
  for (const cls of ["10", "12"] as const) {
    const subjects = new Map<string, CatalogBook[]>();
    for (const b of books.filter((x) => String(x.class) === cls)) {
      const chapters = b.chapters
        .filter((c) => c.part === "chapter" && c.chapter != null)
        .map((c) => ({ chapter: c.chapter!, title: c.title, pair_title: pairTitle(b, c.chapter!, c.pair_title) }))
        .sort((a, z) => a.chapter - z.chapter);
      if (!chapters.length) continue;
      const list = subjects.get(b.subject) ?? [];
      list.push({ book_code: b.book_code, title: b.title, medium: b.medium, pair_book_code: b.pair_book_code, chapters });
      subjects.set(b.subject, list);
    }
    catalog[cls] = [...subjects.entries()]
      .map(([name, list]) => ({ name, books: list.sort((a, z) => a.medium.localeCompare(z.medium) || a.book_code.localeCompare(z.book_code)) }))
      .sort((a, z) => a.name.localeCompare(z.name));
  }
  cache = { at: Date.now(), catalog, books };
  return cache;
}
