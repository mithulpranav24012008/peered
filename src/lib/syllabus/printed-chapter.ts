/**
 * Class 12 later parts (science, maths, history) carry on the chapter numbering of Part I, but the app
 * numbers each book's chapters from 1. These offsets turn the app's number into the printed one
 * (Physics Part II chapter 1 is printed as chapter 9).
 */
const PRINTED_OFFSET: Record<string, number> = {
  lemh2: 6, // Mathematics Part II starts at chapter 7, Integrals
  lhmh2: 6,
  leph2: 8, // Physics Part II starts at chapter 9, Ray Optics
  lhph2: 8,
  lech2: 5, // Chemistry Part II starts at chapter 6, Haloalkanes and Haloarenes
  lhch2: 5,
  lehs2: 4, // History Part II has themes 5 to 8, Part III 9 to 12
  lhhs2: 4,
  lehs3: 8,
  lhhs3: 8,
};

/** Does this book print other chapter numbers than the app's? */
export const hasPrintedOffset = (bookCode: string) => bookCode in PRINTED_OFFSET;

/** The app's chapter number for a printed one, or null when that chapter is in an earlier part (Physics "chapter 2" is not in Part II). */
export function appChapter(bookCode: string, printed: number): number | null {
  const n = printed - (PRINTED_OFFSET[bookCode] ?? 0);
  return n >= 1 ? n : null;
}

/** The chapter number as printed in the book. */
export function printedChapter(bookCode: string, chapter: number): number;
export function printedChapter(bookCode: string, chapter: number | null): number | null;
export function printedChapter(bookCode: string, chapter: number | null): number | null {
  return chapter == null ? null : chapter + (PRINTED_OFFSET[bookCode] ?? 0);
}
