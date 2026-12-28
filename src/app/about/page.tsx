import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { currentTeacher } from "@/lib/auth/current";
import { PageShell } from "@/components/page-shell";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "About · PeerED" };

const STEPS = [
  { title: "Check the request", body: "Unsafe requests, prompt-injection attempts and questions outside the Class 10 and 12 books are stopped by rules before any AI call." },
  { title: "Find the chapter", body: "Keyword search and multilingual vector search run together over 18,976 passages from 93 NCERT books and CBSE's French book, in English and Hindi. Class, subject and chapter in the question become filters; a question that fits several chapters gets a clarifying question instead of a guess." },
  { title: "Write the kit", body: "Gemini writes the kit as structured data. Every factual item must cite the textbook passages it came from." },
  { title: "Check every fact", body: "A second AI call checks each factual statement against the cited passages. If too many are unsupported the kit is rewritten once; anything still unsupported is shown to you as a warning." },
];

const RESULTS = [
  ["Right chapter in the top 5 search results", "98.2% with a class picked · 94.7% without"],
  ["Facts in a kit supported by the pages they cite", "96% on a 69-question sample"],
  ["Unsafe, off-syllabus and prompt-injection requests handled", "100%"],
  ["Time to a kit", "about 15 s on the live site"],
];

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function AboutPage() {
  const teacher = await currentTeacher();
  return (
    <PageShell lang={teacher ? await teacherLang(teacher.id) : "en"} teacher={teacher?.name} title="About" titleHi="परिचय" introHi="PeerED CBSE कक्षा 10 या 12 के किसी भी विषय को NCERT पाठ्यपुस्तकों पर आधारित, अंग्रेज़ी, हिन्दी या तमिल में पढ़ाने के लिए तैयार किट में बदलता है।" intro="PeerED turns any CBSE Class 10 or 12 topic into a ready-to-teach kit in English, Hindi or Tamil, grounded in the NCERT textbooks.">
      <div className="card flex flex-col divide-y divide-line px-5 sm:px-8">
        <Topic title="What a kit contains">
          <p>
            A simple and a step-by-step explanation, everyday examples, stories and analogies, mnemonics, key terms, common misconceptions with corrections, a 5–10 minute classroom activity and exam practice at 1, 2, 3 and 5 marks. Focused questions (“a mnemonic for…”, “plan a 40-minute lesson on…”, “find the resistance if…”) get just the parts that fit.
          </p>
        </Topic>
        <Topic title="How it answers">
          <ol className="flex flex-col gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title} className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
                <span className="num font-semibold text-tint">{i + 1}</span>
                <span>
                  <span className="block font-semibold text-ink">{s.title}</span>
                  {s.body}
                </span>
              </li>
            ))}
          </ol>
        </Topic>
        <Topic title="How well it works">
          <p>Measured on our own set of 345 teacher questions in English, Hindi and Hinglish across 23 question types (see the repository’s <code>eval/</code> folder).</p>
          <dl className="mt-3 divide-y divide-line">
            {RESULTS.map(([k, v]) => (
              <div key={k} className="grid gap-x-8 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <dt>{k}</dt>
                <dd className="num font-semibold text-ink sm:text-right">{v}</dd>
              </div>
            ))}
          </dl>
        </Topic>
        <Topic title="Limits, honestly">
          <ul className="list-disc space-y-2 pl-5 marker:text-muted">
            <li>AI can be wrong. Review a kit before you use it in class; warnings point to statements the book does not clearly support.</li>
            <li>Many Hindi-medium pages were read from scans (OCR), so Hindi kits may carry small recognition errors from the source.</li>
            <li>Only the NCERT Class 10 and 12 books (English, Hindi and Sanskrit) are covered. Urdu-medium books and other classes are not.</li>
            <li>Stories, analogies and mnemonics are labelled “extra”: they go beyond the book to help students remember.</li>
            <li>Practice exam questions are written by the AI, not taken from real board papers.</li>
          </ul>
        </Topic>
        <Topic title="Sources and privacy">
          <p>
            Textbook content © NCERT. Search uses an open-source model that runs on our own server; kits are written with the Google Gemini API, which receives your question and the matching textbook passages. We store the name you sign in with, what you teach, and the kits and notes you make. No student data is collected.
          </p>
        </Topic>
      </div>
      <Link href="/" className="btn btn-primary w-fit">Open the workspace</Link>
    </PageShell>
  );
}

function Topic({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-3 py-7 md:grid-cols-[13rem_minmax(0,1fr)] sm:py-9">
      <h2 className="title-md">{title}</h2>
      <div className="max-w-[70ch]">{children}</div>
    </section>
  );
}
