/**
 * Which edition of each book to offer for the teacher's language. Most NCERT books come in an English and
 * a Hindi edition of the same chapters; the pickers show only the one in the teacher's language (Hindi →
 * Hindi edition; English, Tamil or "both" → English edition, since Tamil kits are written from the English
 * book). A book is still shown when its counterpart in that language does not exist (e.g. Computerised
 * Accounting has no Hindi edition, and the Hindi and Sanskrit language books have no English one).
 */
export function editionMedium(language: string | undefined | null): "en" | "hi" {
  return language === "hi" ? "hi" : "en";
}

/** Chapters whose number differs between the two editions: the Hindi Accountancy II has no "Financial Statements" split, so it runs one behind. */
const OTHER_NUMBER: Record<string, Record<number, number | null>> = {
  lhac2: { 4: 5, 5: 6 },
  leac2: { 4: null, 5: 4, 6: 5 },
};

/** The same chapter's number in the other-language edition, or null when that edition does not have it. */
export function pairedChapter(bookCode: string, chapter: number): number | null {
  const n = OTHER_NUMBER[bookCode]?.[chapter];
  return n === undefined ? chapter : n;
}

export function booksForLanguage<B extends { book_code: string; medium: string; pair_book_code: string | null }>(books: B[], language: string | undefined | null): B[] {
  const want = editionMedium(language);
  const codes = new Set(books.map((b) => b.book_code));
  return books.filter((b) => {
    if (b.medium === want) return true;
    if (b.medium !== "en" && b.medium !== "hi") return true; // Sanskrit, French…: one edition only
    // The other edition: drop it only if its counterpart in the wanted language is here.
    const pairInWanted = books.some((o) => o.medium === want && (o.pair_book_code === b.book_code || (b.pair_book_code != null && o.book_code === b.pair_book_code)));
    return !(pairInWanted && codes.size > 1);
  });
}
