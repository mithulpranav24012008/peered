import { many, one } from "../db";
import { pairedChapter } from "./editions";
import { cleanBookText } from "../text/clean";

/**
 * Topics inside a chapter, from its numbered headings ("11.4 OHM'S LAW", "2.1 The Aristocracy…"), so a
 * teacher can set homework or a test on part of a chapter. Each topic knows which passages (chunks) it
 * covers, from its heading to the next topic's heading. Activities, figures, exercises, worked solutions and
 * summaries are not topics. When a scanned (OCR) edition has no clean headings, the other-language edition
 * of the same chapter (same numbering) is used for the names and the passages.
 */

export interface Topic {
  id: string;
  title: string;
  chunkIds: string[];
  /** False when the heading ran into body text (a scanned page); used to prefer the other edition's names. */
  clean?: boolean;
}

/** Headings that are not topics: only the word itself, maybe with a number ("Activity 11.2", "Solution :", "EXERCISE 4.1"). */
const SKIP = /^(exercises?|activity|fig\.?|figure|example|solution|summary|what you have learnt|source [a-z]|sources?|discuss|box|table|contents?|index|before you (read|begin)|notes? for the teachers?|in this chapter|let['’]?s (do|find out|discuss|recall)|learning objectives?|key ?words|key terms|glossary|references?|more to do|think about it|क्रियाकलाप|चित्र|उदाहरण|हल|अभ्यास|सारांश|आपने क्या सीखा|प्रश्न)\s*[\d.:—–-]*\s*$/i;

/** Short real words that end a line in capitals ("… OF A") and must keep their space when joined. */
const SHORT_WORDS = new Set(["A", "AN", "AND", "AS", "AT", "BY", "FOR", "IN", "IS", "IT", "OF", "ON", "OR", "THE", "TO", "UP"]);

/** "ELECTRIC CURRENT AND CIRCUIT" → "Electric Current and Circuit" (titles printed in capitals). */
export function tidyTitle(t: string): string {
  const s = t
    .replace(/\s+/g, " ")
    .replace(/[*_#]+/g, "")
    .trim()
    .replace(/[.:]$/, "")
    // Letter spacing in the PDF splits a word printed in capitals: "CHEMIC AL", "ACCUMUL ATION".
    .replace(/\b([A-Z]{4,}) (AL|ALS|ATION|ATIONS|TION|TIONS|ICAL|CAL|ING|LY|MENT)\b/g, "$1$2");
  if (s !== s.toUpperCase() || !/[A-Z]/.test(s)) return s;
  const small = new Set(["a", "an", "and", "as", "at", "by", "for", "in", "of", "on", "or", "the", "to", "with"]);
  return s
    .toLowerCase()
    .split(" ")
    .map((w, i) => (i > 0 && small.has(w) ? w : w.replace(/^(\p{L})/u, (c) => c.toUpperCase())))
    .join(" ")
    .replace(/’s\b/gi, "’s")
    .replace(ACRONYMS, (w) => (/^[mt]rna$/i.test(w) ? `${w[0].toLowerCase()}RNA` : w.toUpperCase()));
}

/** Abbreviations that lose their capitals when a title printed in capitals is tidied. */
const ACRONYMS = /\b(gdp|gnp|gst|lcr|ac|dc|emf|dna|rna|mrna|trna|mtp|pcr|sql|html|http|https|ip|url|rbi|sebi|wto|un|usa|ussr|hiv|aids|ivf|led|csv|oop|ipr|ngo|ngos|upi)\b/gi;

/**
 * Is this a topic's name, not a formula, a table row or a line of a sentence that only looked like a numbered heading?
 * ("+ NULL = NULL because…", "g molt = 0.0417 mol", "7", "has a repetitive column…", "Chcl Ch,-n-ch Chc")
 */
export function isTopicName(title: string): boolean {
  const letters = title.match(/\p{L}/gu)?.length ?? 0;
  if (letters < 3 || /[=\u0000-\u001f\ufffd&→]/.test(title)) return false;
  if (/^[^\p{L}\p{N}"'“‘(]/u.test(title)) return false;
  if (/^(?:[ΩΩ°%]|(?:cm|mm|km|kg|mg|ml|Hz|kHz|kW|eV)\b)/.test(title)) return false; // "20 Ω": a quantity
  if (/^\d+\.\s|\^\{[a-z]{3}/i.test(title)) return false;
  if (SKIP.test(title) || /^(summary\b|chapter \d|what does this show|let['’]?s work|(and|of) the\b)/i.test(title)) return false;
  // An in-text question ("Why does the conductivity decrease with dilution?") is not a section.
  if (/^(calculate|suggest|predict|arrange|consult|determine|state|define|write|explain|find|show that|prove|give|list|name) (?:(the|a|an|any|two|three|how|why|what|some)\b|\()/i.test(title)) return false;
  if (/^how would you\b/i.test(title)) return false;
  if (/\?$/.test(title) && /^(how would|how will|can you|why does|what would)\b/i.test(title)) return false;
  if (/^[a-z]/.test(title) && !/^(pH|[a-z]th|[pn]-[a-z]|[mtr]RNA|try\b)/.test(title)) return false;
  // Scanned chemistry: words with no vowel, or mostly signs.
  const words = title.split(/[\s,–-]+/).filter((w) => /^[A-Za-z]{3,}$/.test(w));
  if (words.some((w) => !/[aeiouy]/i.test(w) && w !== w.toUpperCase() && !/^[a-z]th$/.test(w))) return false;
  return letters / title.replace(/\s/g, "").length > 0.6 || letters > 12;
}

/** Does it go on like a sentence, not a title ("At an airport, a person is…")? */
function isSentence(title: string): boolean {
  const words = title.split(/\s+/).slice(1, 7).filter((w) => /^[a-z]{3,}/i.test(w) && !/^(and|the|for|with|from|its|into|over|under|between|through)$/.test(w));
  return words.length > 0 && words.filter((w) => /^[a-z]/.test(w)).length * 2 > words.length;
}

/** Topics found in a list of chunks (in reading order). Exported for tests. */
export function topicsFromChunks(chunks: { id: string; text: string }[], chapter: number): Topic[] {
  const lines: { chunk: string; text: string; heading: boolean }[] = [];
  for (const c of chunks) {
    for (const raw of cleanBookText(c.text).replace(/[ \t]+(?=#{1,4}\s+\d{1,2}\.\d)/g, "\n").split("\n")) {
      const t = raw.trim();
      if (t) lines.push({ chunk: c.id, text: t.replace(/^#{1,4}\s*/, ""), heading: /^#{1,4}\s/.test(t) });
    }
  }
  // Numbers printed as headings: the same number in a line of text (the chapter's contents list, a question) is not the section.
  const headings = new Set(lines.flatMap((l) => (l.heading ? (l.text.match(/^\d{1,2}(?:\.\d{1,2}){0,2}(?=\.?\s)/)?.[0] ?? []) : [])));
  const headed = [...headings].filter((h) => h.startsWith(`${chapter}.`)).length >= 3;
  // Class 12 History numbers its sections "1. Beginnings"; elsewhere such lines are items of a list.
  const listStyle = /^l[eh]hs\d/.test(chunks[0]?.id ?? "");
  const found: { id: string; title: string; chunk: string; clean: boolean }[] = [];
  for (let i = 0; i < lines.length; i++) {
    const l = lines[i];
    // "11.4 Title" (chapter-numbered) or, in a markdown heading, "2.1 Title" / "1 Title" (section-numbered).
    // The number on a line of its own, the name on the next ("### 12.3" + "### FORCE ON A CONDUCTOR").
    if (l.heading && /^\d{1,2}\.\d{1,2}(?:\.\d{1,2})?$/.test(l.text) && lines[i + 1]?.heading && /^\p{Lu}/u.test(lines[i + 1].text)) {
      lines[i + 1] = { ...lines[i + 1], text: `${l.text} ${lines[i + 1].text}` };
      continue;
    }
    const m = l.text.match(/^(\d{1,2})((?:\.\d{1,2}){0,2})(\.?)\s+(\S.*)$/u);
    if (!m) continue;
    const numbered = Number(m[1]) === chapter && m[2] !== "";
    if (!numbered && (!l.heading || (m[3] && !listStyle))) continue;
    if (!l.heading && headings.has(`${m[1]}${m[2]}`)) continue;
    let title = m[4];
    // In a chapter with real headings, "2.1 How would you determine the standard…" in the text is a question or an example.
    if (!l.heading && headed && m[2].split(".").length === 2 && isSentence(title)) continue;
    if (SKIP.test(title)) continue;
    // Headings broken across lines in the PDF: "11.5 FA" + "CTORS ON WHICH…" + "CONDUCTOR DEPENDS".
    while (lines[i + 1]?.heading && title === title.toUpperCase() && /[A-Z]/.test(title) && lines[i + 1].text === lines[i + 1].text.toUpperCase() && !/^\d/.test(lines[i + 1].text) && title.length < 60) {
      const next = lines[++i].text;
      const last = title.split(" ").at(-1) ?? "";
      title = last.length <= 2 && !SHORT_WORDS.has(last) && /^[A-Z]/.test(next) ? title + next : `${title} ${next}`;
    }
    // A heading run into body text (scans): keep the first few words.
    const clean = l.heading && title.length <= 90;
    if (!clean) title = title.split(/[.।?:;]|\s{2,}/)[0].split(" ").slice(0, 6).join(" ");
    const id = `${m[1]}${m[2]}`;
    if (found.some((f) => f.id === id) || !isTopicName(tidyTitle(title))) continue;
    found.push({ id, title: tidyTitle(title), chunk: l.chunk, clean });
  }
  // No numbered sections (e.g. Geography): use the headings printed in capitals, which are the book's sections.
  if (found.length < 2) {
    found.length = 0;
    for (let i = 0; i < lines.length; i++) {
      const l = lines[i];
      if (!l.heading || l.text !== l.text.toUpperCase() || !/[A-Z]{3}/.test(l.text) || /\d{3,}|^[\d.]+$/.test(l.text) || SKIP.test(l.text)) continue;
      let title = l.text;
      // A one-word line in capitals right after a heading finishes it ("LAND DEGRADATION AND CONSERVATION" + "MEASURES").
      while (
        lines[i + 1]?.heading &&
        /^[A-Z]{3,}$/.test(lines[i + 1].text) &&
        !/^(EXERCISES?|PROJECTS?|ACTIVIT(Y|IES)|GLOSSARY|KEYWORDS|SUMMARY)$/.test(lines[i + 1].text) &&
        title.length < 60
      ) {
        title = `${title} ${lines[++i].text}`;
      }
      if (title.replace(/[^A-Z]/g, "").length < 6 || /\b(EXERCISES?|PROJECT|ACTIVIT(Y|IES)|GLOSSARY|KEYWORDS)\b/.test(title)) continue;
      const key = tidyTitle(title);
      if (!isTopicName(key) || found.some((f) => f.title === key)) continue;
      found.push({ id: String(found.length + 1), title: key, chunk: l.chunk, clean: true });
    }
    if (found.length < 2 || found.length > 20) return [];
  }
  const order = chunks.map((c) => c.id);
  return found.map((f, k) => {
    const from = order.indexOf(f.chunk);
    const to = k + 1 < found.length ? Math.max(from + 1, order.indexOf(found[k + 1].chunk) + 1) : order.length;
    return { id: f.id, title: f.title, chunkIds: order.slice(from, to), clean: f.clean };
  });
}

const cache = new Map<string, Topic[]>();

/** Topics of a chapter already loaded by chapterTopics (empty if not loaded yet). */
export function cachedTopics(key: string): Topic[] {
  return cache.get(key) ?? [];
}

function chunksOf(book: string, chapter: number) {
  return many<{ id: string; text: string }>("SELECT id, text FROM chunks WHERE book_code = $1 AND chapter = $2 ORDER BY id", [book, chapter]);
}

/** Topics of a chapter ("jesc1:11"). Empty when the chapter has no numbered sections (e.g. a story or poem). */
export async function chapterTopics(key: string): Promise<Topic[]> {
  if (cache.has(key)) return cache.get(key)!;
  const [book, ch] = key.split(":");
  const chapter = Number(ch);
  let topics = topicsFromChunks(await chunksOf(book, chapter), chapter);
  // Scanned editions: names run into the text. Borrow the other edition's names and passages if they are cleaner.
  const pair = (await one<{ p: string | null }>("SELECT pair_book_code AS p FROM chunks WHERE book_code = $1 AND chapter = $2 LIMIT 1", [book, chapter]))?.p;
  const looksScanned = topics.length < 2 || topics.filter((t) => t.clean === false).length * 2 > topics.length;
  const other = pairedChapter(book, chapter);
  // An English chapter never takes the scanned Hindi edition's names.
  if (pair && looksScanned && other != null && !/^[jl]e/.test(book)) {
    const fromPair = topicsFromChunks(await chunksOf(pair, other), other);
    if (fromPair.length >= Math.max(2, topics.length)) {
      // Same numbering: keep this edition's passages where a topic was found here, else the pair's.
      topics = fromPair.map((p) => ({ ...p, chunkIds: topics.find((t) => t.id === p.id)?.chunkIds ?? p.chunkIds }));
    }
  }
  cache.set(key, topics);
  return topics;
}
