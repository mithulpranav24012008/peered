import { appChapter, hasPrintedOffset } from "../syllabus/printed-chapter";
import type { SearchFilters } from "./types";

/**
 * Read class, subject, chapter number and book part from a teacher's question,
 * e.g. "Summarise Chapter 1 of Class 12 Physics Part 1" or "कक्षा 10 विज्ञान का अध्याय 13".
 */
export interface QueryHints {
  classes: number[];
  /** Subject names as stored in the index, per class. */
  subjects: { 10?: string; 12?: string }[];
  chapter: number | null;
  part: number | null;
  /** Class 10 Social Science is four books: the number of the one named (history, geography…), if any. */
  socialBook?: number;
}

/** Class 10 Social Science: jess1 Geography, jess2 Economics, jess3 History, jess4 Political Science (Hindi: jhss1…). */
const SOCIAL_BOOKS: [RegExp, number][] = [
  [/geography|भूगोल/i, 1],
  [/economics|अर्थशास्त्र/i, 2],
  [/\bhistory\b|इतिहास/i, 3],
  [/political science|civics|राजनीति/i, 4],
];

type SubjectMap = { 10?: string; 12?: string };

/**
 * Order matters: multi-word and more specific names first. Each match is removed before the next
 * pattern runs, so "राजनीति विज्ञान" does not also count as "विज्ञान" (science).
 * English and Hindi (the language subjects) are left out on purpose: "now in English" is a
 * language request, not a subject.
 */
const SUBJECT_PATTERNS: [RegExp, SubjectMap][] = [
  [/informatics practices|\binformatics\b/i, { 12: "Informatics Practices" }],
  [/physical education|शारीरिक शिक्षा|உடற்கல்வி/i, { 10: "Health and Physical Education" }],
  [/\bsanskrit\b|संस्कृत(?![\p{L}\p{M}])/iu, { 10: "Sanskrit", 12: "Sanskrit" }],
  [/\bfrench (book|class|chapter|lesson)\b|class 10 french/i, { 10: "French" }],
  [/political science|civics|राजनीति(?:\s*विज्ञान)?|அரசியல் அறிவியல்/i, { 10: "Social Science", 12: "Political Science" }],
  [/computer science|कंप्यूटर विज्ञान|கணினி அறிவியல்/i, { 12: "Computer Science" }],
  [/social science|सामाजिक\s*विज्ञान|சமூக அறிவியல்/i, { 10: "Social Science" }],
  [/business studies|व्यवसाय\s*अध्ययन|வணிகவியல்/i, { 12: "Business Studies" }],
  [/home science|गृह\s*विज्ञान/i, { 12: "Home Science" }],
  [/physics|भौतिकी|भौतिक\s*विज्ञान|இயற்பியல்/i, { 10: "Science", 12: "Physics" }],
  [/chemistry|रसायन|வேதியியல்/i, { 10: "Science", 12: "Chemistry" }],
  [/biology|जीव\s*विज्ञान|உயிரியல்/i, { 10: "Science", 12: "Biology" }],
  [/psychology|मनोविज्ञान|உளவியல்/i, { 12: "Psychology" }],
  [/\bscience\b|विज्ञान|அறிவியல்/i, { 10: "Science" }],
  [/\bmaths?\b|mathematics|गणित|கணிதம்/i, { 10: "Mathematics", 12: "Mathematics" }],
  [/\bhistory\b|इतिहास|வரலாறு/i, { 10: "Social Science", 12: "History" }],
  [/geography|भूगोल|புவியியல்/i, { 10: "Social Science", 12: "Geography" }],
  [/economics|अर्थशास्त्र|பொருளியல்|பொருளாதாரம்/i, { 10: "Social Science", 12: "Economics" }],
  [/sociology|समाजशास्त्र|சமூகவியல்/i, { 12: "Sociology" }],
  [/accountancy|\baccounts\b|लेखाशास्त्र|लेखांकन|கணக்குப்பதிவியல்|கணக்கியல்/i, { 12: "Accountancy" }],
  [/fine art/i, { 12: "Fine Art" }],
];

const DEVANAGARI_DIGITS = "०१२३४५६७८९";
const toAscii = (s: string) => s.replace(/[०-९]/g, (d) => String(DEVANAGARI_DIGITS.indexOf(d)));

const NUMBER_WORDS = "one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen".split(" ");
/** A subject's name inside a topic's: "national income accounting" is Economics, "history of trade" can be any subject. */
const TOPIC_NOT_SUBJECT = /national income accounting|राष्ट्रीय आय (?:का |के )?(?:लेखांकन|लेखाशास्त्र)|\b(?:the )?history of (?!india|class)[a-z]+(?: (?!class|chapter|ch\b|part|for\b|in\b)[a-z]+)?|\bhistory behind\b/gi;

export function parseHints(query: string): QueryHints {
  let q = toAscii(query).replace(TOPIC_NOT_SUBJECT, " ");
  const classes = [...q.matchAll(/(?:\bclass|कक्षा|வகுப்பு)\s*(10|12|x|xii)(?:th|\s?-?[a-f])?\b|\b(10|12)th\s*(?:class|std|standard|grade)\b/gi)]
    .map((m) => ({ "10": 10, "12": 12, x: 10, xii: 12 })[(m[1] ?? m[2]).toLowerCase()] as number)
    .filter((c, i, a) => a.indexOf(c) === i);

  const subjects: SubjectMap[] = [];
  for (const [re, map] of SUBJECT_PATTERNS) {
    if (re.test(q)) {
      subjects.push(map);
      q = q.replace(new RegExp(re.source, re.flags + "g"), " ");
    }
  }

  const ch = q.match(/(?:\bchapter|\btheme|\bch\.?|\blesson|\badhya+y?a?|अध्याय|पाठ|அத்தியாயம்|பாடம்)\s*(?:no\b\.?|number\b|नंबर|संख्या|क्रमांक|எண்)?\s*[-–:#.]?\s*(\d{1,2}(?!\d)|(?:one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve|thirteen|fourteen|fifteen)\b)(?!\s*-?\s*(?:periods?|days?|min(?:ute)?s?|hours?|hrs?|weeks?|class(?:es)?|parts?|marks?|मिनट|कालांश|दिन|घंटे|நிமிட\S*|நாள்\S*)(?![\p{L}\p{M}]))/iu);
  const part = q.match(/\bpart\s*(1|2|3|i{1,3})\b|भाग\s*(1|2|3)/i);
  const partNum = part ? ({ "1": 1, "2": 2, "3": 3, i: 1, ii: 2, iii: 3 } as Record<string, number>)[(part[1] ?? part[2]).toLowerCase()] : /macro[- ]?economics|समष्टि अर्थशास्त्र/i.test(query) ? 1 : /micro[- ]?economics|व्यष्टि अर्थशास्त्र/i.test(query) ? 2 : null;
  const socialBook = SOCIAL_BOOKS.find(([re]) => re.test(query))?.[1];
  return { classes, subjects, chapter: ch ? Number(ch[1]) || NUMBER_WORDS.indexOf(ch[1].toLowerCase()) + 1 : null, part: partNum ?? null, ...(socialBook ? { socialBook } : {}) };
}

export interface BookRef {
  book_code: string;
  class: number;
  subject: string;
}

/**
 * Merge hints into search filters for the classes in scope (from the UI picker, or from the question).
 * A chapter number is only used together with a subject, since "chapter 2" alone is ambiguous. It is the number
 * printed in the book: Class 12 Physics chapter 9 is the first chapter of Part II.
 */
export function hintsToFilters(hints: QueryHints, base: SearchFilters, books: BookRef[]): SearchFilters {
  // A class named in the question narrows the teacher's classes; it never goes outside the ones picked.
  const named = hints.classes.filter((c) => !base.classes?.length || base.classes.includes(c));
  const classes = named.length ? named : base.classes?.length ? base.classes : [10, 12];
  const filters: SearchFilters = { ...base };
  // A subject named in the question narrows the teacher's subjects ("any chapter" sends all of them); one that was
  // picked on its own is kept.
  const several = (base.subjects?.length ?? 0) > 1;
  if (hints.subjects.length && (!base.subjects?.length || several)) {
    const subs = new Set<string>();
    for (const map of hints.subjects) for (const c of classes) if (map[c as 10 | 12]) subs.add(map[c as 10 | 12]!);
    const found = [...subs].filter((s) => !several || base.subjects!.includes(s));
    if (found.length) filters.subjects = found;
  }
  // Without a subject in the question, "chapter 4" of several subjects is only a guess: it narrows a single one.
  const oneSubject = hints.subjects.length > 0 || filters.subjects?.length === 1;
  if (filters.subjects?.length && oneSubject && hints.chapter != null && base.chapter == null) {
    if (named.length) filters.classes = named;
    filters.chapter = hints.chapter;
    if (hints.part != null && !base.book_codes?.length) {
      const codes = books
        .filter((b) => classes.includes(b.class) && filters.subjects!.includes(b.subject) && b.book_code.endsWith(String(hints.part)))
        .map((b) => b.book_code);
      if (codes.length) filters.book_codes = codes;
    }
    if (hints.socialBook && !filters.book_codes?.length && classes.includes(10) && filters.subjects.includes("Social Science")) {
      // "Chapter 3 of Class 10 Geography": only the Geography book of Social Science (and the other class's own subject).
      const codes = books.filter((b) => classes.includes(b.class) && filters.subjects!.includes(b.subject) && (b.subject !== "Social Science" || b.book_code.endsWith(String(hints.socialBook)))).map((b) => b.book_code);
      if (codes.length) filters.book_codes = codes;
    }
    const scope = books.filter((b) => classes.includes(b.class) && filters.subjects!.includes(b.subject) && (!filters.book_codes?.length || filters.book_codes.includes(b.book_code)));
    if (scope.some((b) => hasPrintedOffset(b.book_code))) {
      const keys = scope.flatMap((b) => {
        // "Physics Part 2, chapter 1": with the part named, a number below the printed ones counts from its start.
        const n = appChapter(b.book_code, hints.chapter!) ?? (hints.part != null ? hints.chapter : null);
        return n == null ? [] : [`${b.book_code}:${n}`];
      });
      if (keys.length) {
        delete filters.chapter;
        filters.chapter_keys = keys;
      }
    }
  }
  return filters;
}
