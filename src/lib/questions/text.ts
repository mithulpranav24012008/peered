/**
 * A book question's text as paragraphs. The text comes from the textbook PDFs, where a heading inside a question
 * ("### Column A") kept its marks and some bullets became control characters.
 */
export function questionParagraphs(text: string): string[] {
  return text
    .replace(/[\u0000-\u0008\u000B-\u001F\u007F\uFFFD]/g, " ")
    .split(/(?:^|\s)#{1,4}\s+|\n+/)
    .map((p) => p.replace(/[ \t]{2,}/g, " ").trim())
    .filter(Boolean);
}
