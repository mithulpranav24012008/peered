import { after } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { warmSearchModel } from "@/lib/search/local-embed";
import { Workspace, type WorkspaceInitial } from "@/components/workspace";
import { getProfile } from "@/lib/profile";
import { listKits } from "@/lib/history";
import { profileDefaults, subjectsFor } from "@/lib/profile-schema";
import { pick } from "@/lib/ui-text";
import { loadCatalog, type Catalog } from "@/lib/syllabus/catalog";
import { booksForLanguage } from "@/lib/syllabus/editions";

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** The teaching workspace. Links from the syllabus and history pages can pre-fill it: /?class=10&subject=Science&chapter=jesc1:9 */
export default async function Home({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher("/");
  if (process.env.VERCEL) after(warmSearchModel); // ready by the time the question is typed
  const sp = await searchParams;
  // Links (syllabus, history) can set class, subject and chapter; otherwise start from what the teacher teaches.
  const profile = await getProfile(teacher.id);
  const d = profileDefaults(profile);
  const cls = one(sp.class) === "12" ? 12 : one(sp.class) === "10" ? 10 : d.cls;
  const chapter = /^[a-z]{4,5}\d:\d{1,2}$/.test(one(sp.chapter)) ? one(sp.chapter) : "";
  const lang = one(sp.lang);
  const mySubjects = { "10": subjectsFor(profile, 10), "12": subjectsFor(profile, 12) };
  const language = lang === "hi" ? "hi" : lang === "ta" ? "ta" : lang === "both" ? "both" : lang === "en" ? "en" : d.language;
  // Only the books this page shows: the teacher's subjects in their language, and the book of a linked chapter.
  const linkedBook = chapter.split(":")[0];
  const all = await loadCatalog();
  const books = (c: "10" | "12") =>
    all[c]
      .map((s) => ({ name: s.name, books: s.books.filter((b) => b.book_code === linkedBook || (mySubjects[c].includes(s.name) && booksForLanguage(s.books, language).includes(b))) }))
      .filter((s) => s.books.length);
  const catalog: Catalog = { "10": books("10"), "12": books("12") };
  const initial: WorkspaceInitial = {
    cls,
    subject: one(sp.subject) ? one(sp.subject).slice(0, 60) : one(sp.class) ? (subjectsFor(profile, cls).length === 1 ? subjectsFor(profile, cls)[0] : "") : d.subject,
    chapterKey: chapter,
    query: one(sp.q).slice(0, 500),
    language,
    mySubjects,
    catalog,
  };
  const recent = (await listKits(teacher.id, "", 5)).map((k) => ({
    id: k.id,
    topic: k.topic,
    detail: [k.class ? `${pick(initial.language, "Class", "कक्षा")} ${k.class}` : null, k.subject, k.chapter_title].filter(Boolean).join(" · "),
  }));
  // Next.js keeps this page alive between visits. A link with another chapter, or a change in Settings, starts it afresh;
  // coming back with nothing changed keeps the kit on screen.
  const start = [initial.cls, initial.subject, initial.chapterKey, initial.query, language, ...(profile?.subjects ?? [])].join("|");
  return <Workspace key={start} teacher={teacher.name} initial={initial} recent={recent} />;
}
