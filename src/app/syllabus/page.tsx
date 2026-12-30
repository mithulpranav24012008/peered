import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { loadCatalog } from "@/lib/syllabus/catalog";
import { PageShell } from "@/components/page-shell";
import { getProfile, teacherLang } from "@/lib/profile";
import { subjectsFor } from "@/lib/profile-schema";
import { booksForLanguage } from "@/lib/syllabus/editions";
import { printedChapter } from "@/lib/syllabus/printed-chapter";
import { pick } from "@/lib/ui-text";
import { Icon } from "@/components/ui/icon";

export const metadata: Metadata = { title: "Syllabus · PeerED" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/**
 * The books and chapters of the teacher's own subjects (from sign-in / Settings), in the edition of their
 * language; each chapter opens the reader. Only their classes get a tab.
 */
export default async function SyllabusPage({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher("/syllabus");
  await connection();
  const sp = await searchParams;
  const profile = await getProfile(teacher.id);
  const myClasses = (["10", "12"] as const).filter((c) => subjectsFor(profile, Number(c) as 10 | 12).length > 0);
  const classes = myClasses.length ? myClasses : (["10", "12"] as const);
  const asked = sp.class === "12" ? "12" : sp.class === "10" ? "10" : null;
  const cls = asked && (classes as readonly string[]).includes(asked) ? asked : classes[0];
  const catalog = await loadCatalog();
  const mine = subjectsFor(profile, Number(cls) as 10 | 12);
  const subjects = catalog[cls]
    .filter((s) => !mine.length || mine.includes(s.name))
    .map((s) => ({ ...s, books: booksForLanguage(s.books, profile?.language) }));
  const lang = await teacherLang(teacher.id);
  const chapterCount = subjects.reduce((n, s) => n + s.books.reduce((m, b) => m + b.chapters.length, 0), 0);

  return (
    <PageShell
      lang={lang}
      teacher={teacher.name}
      title="Syllabus"
      titleHi="पाठ्यक्रम"
      introHi={`कक्षा ${cls} में आपके विषयों की पुस्तकें: ${subjects.length} विषय, ${chapterCount} अध्याय। कोई अध्याय चुनें, उसे पढ़ें और उसकी टीचिंग किट बनाएँ।`}
      intro={`The books for your subjects in Class ${cls}: ${subjects.length} ${subjects.length === 1 ? "subject" : "subjects"}, ${chapterCount} chapters. Pick a chapter to read it and make a teaching kit for it.`}
    >
      {classes.length > 1 && (
        <nav aria-label={pick(lang, "Class", "कक्षा")} className="inline-flex w-fit rounded-full bg-fill p-1">
          {classes.map((c) => (
            <Link
              key={c}
              href={`/syllabus?class=${c}`}
              aria-current={cls === c ? "page" : undefined}
              className={`flex min-h-9 items-center rounded-full px-5 text-[0.9375rem] font-semibold no-underline transition-colors ${cls === c ? "text-ink" : "text-muted hover:text-ink"}`}
              style={cls === c ? { background: "var(--thumb)", boxShadow: "var(--thumb-shadow)" } : undefined}
            >
              {pick(lang, "Class", "कक्षा")} {c}
            </Link>
          ))}
        </nav>
      )}

      <div className="flex flex-col gap-4">
        {subjects.map((s) => (
          <details key={s.name} className="card" open={subjects.length <= 4}>
            <summary className="flex min-h-16 items-center justify-between gap-3 px-5 py-3 sm:px-7">
              <span className="title-md">{s.name}</span>
              <span className="flex items-center gap-2 text-[0.9375rem] text-muted">
                {s.books.length === 1 ? pick(lang, "1 book", "1 पुस्तक") : pick(lang, `${s.books.length} books`, `${s.books.length} पुस्तकें`)} <Icon name="chevron" size={16} className="chevron" />
              </span>
            </summary>
            <div className="grid gap-x-10 gap-y-7 px-3 pb-5 sm:px-5 lg:grid-cols-2">
              {s.books.map((b) => (
                <section key={b.book_code} className={`min-w-0 ${s.books.length === 1 ? "lg:col-span-2" : ""}`} lang={b.medium} dir={b.medium === "ur" ? "rtl" : undefined}>
                  {(s.books.length > 1 || b.title !== s.name) && <h3 className="label px-2">{b.title}</h3>}
                  <ol className={`mt-1 ${s.books.length === 1 ? "lg:columns-2 lg:gap-10" : ""}`}>
                    {b.chapters.map((c) => (
                      <li key={c.chapter} className="break-inside-avoid">
                        <Link href={`/syllabus/${b.book_code}/${c.chapter}`} className="press flex min-h-11 items-center gap-3 rounded-xl px-2 py-1.5 text-ink no-underline">
                          <span className="num w-6 shrink-0 text-right text-muted">{printedChapter(b.book_code, c.chapter)}</span>
                          <span className="min-w-0">{c.title}</span>
                        </Link>
                      </li>
                    ))}
                  </ol>
                </section>
              ))}
            </div>
          </details>
        ))}
      </div>
    </PageShell>
  );
}
