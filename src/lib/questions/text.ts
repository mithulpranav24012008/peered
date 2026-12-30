import { cleanBookText } from "../text/clean";

/**
 * A book question's text as paragraphs. The text comes from the textbook PDFs, where a heading inside a question
 * ("### Column A") kept its marks and some bullets became control characters.
 */
export function questionParagraphs(text: string): string[] {
  // A numbered section heading after the question is the book going on ("### 5.5. Logarithmic Differentiation").
  const next = text.search(/\s#{1,4}\s+\d{1,2}\.\d{1,2}\.?\s+\p{Lu}|\s(?:#{1,4}\s+)?(?:Miscellaneous Examples?\b|EXERCISE\s+\d|A NOTE TO THE READER\b)/u);
  return cleanBookText(next > 0 ? text.slice(0, next) : text)
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\uFFFD]/g, " ")
    .split(/(?:^|\s)#{1,4}(?:\s+|$)|\n+/)
    .map((p) => p.replace(/[ \t]{2,}/g, " ").trim())
    .filter(Boolean);
}

/**
 * The question's number as the answer gives it. The PDF text often lost the numbers, so one stored question can be
 * several ("11" is Questions 11 to 20) or carry a neighbour's number; its written answer names each one it solves.
 */
export function questionNumber(number: string, steps: { part: string }[] | undefined): string {
  if (/[–-]/.test(number)) return number; // the book's own range
  const solved = (steps ?? []).flatMap((s) => s.part.match(/^Q\.?\s?(\d{1,3})\b/)?.[1] ?? []).map(Number);
  if (!solved.length || !/^\d/.test(number) || Math.max(...solved) < Number.parseInt(number, 10)) return number;
  const [a, b] = [Math.min(...solved), Math.max(...solved)];
  // A few answers in a long run do not make the whole run this question.
  if (new Set(solved).size * 2 < b - a + 1) return number;
  return a === b ? String(a) : `${a}–${b}`;
}
