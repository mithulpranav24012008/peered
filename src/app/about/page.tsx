import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { currentTeacher } from "@/lib/auth/current";
import { PageShell } from "@/components/page-shell";
import { teacherLang } from "@/lib/profile";
import { lbl, pick } from "@/lib/ui-text";
import { HEADINGS, KIT, LIMITS, MEASURED, PRIVACY, RESULTS, STEPS } from "./text";

export const metadata: Metadata = { title: "About · PeerED" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

export default async function AboutPage() {
  const teacher = await currentTeacher();
  const lang = teacher ? await teacherLang(teacher.id) : "en";
  return (
    <PageShell lang={lang} teacher={teacher?.name} title="About" titleHi="परिचय" introHi="PeerED CBSE कक्षा 10 या 12 के किसी भी विषय को NCERT पाठ्यपुस्तकों पर आधारित, अंग्रेज़ी, हिन्दी या तमिल में पढ़ाने के लिए तैयार किट में बदलता है।" intro="PeerED turns any CBSE Class 10 or 12 topic into a ready-to-teach kit in English, Hindi or Tamil, grounded in the NCERT textbooks.">
      <div className="card flex flex-col divide-y divide-line px-5 sm:px-8">
        <Topic title={lbl(HEADINGS.kit, lang)}>
          <p>{lbl(KIT, lang)}</p>
        </Topic>
        <Topic title={lbl(HEADINGS.how, lang)}>
          <ol className="flex flex-col gap-4">
            {STEPS.map((s, i) => (
              <li key={s.title.en} className="grid grid-cols-[1.75rem_minmax(0,1fr)]">
                <span className="num font-semibold text-tint">{i + 1}</span>
                <span>
                  <span className="block font-semibold text-ink">{lbl(s.title, lang)}</span>
                  {lbl(s.body, lang)}
                </span>
              </li>
            ))}
          </ol>
        </Topic>
        <Topic title={lbl(HEADINGS.well, lang)}>
          <p>{lbl(MEASURED, lang)}</p>
          <dl className="mt-3 divide-y divide-line">
            {RESULTS.map(([k, v]) => (
              <div key={k.en} className="grid gap-x-8 py-3 sm:grid-cols-[minmax(0,1fr)_auto]">
                <dt>{lbl(k, lang)}</dt>
                <dd className="num font-semibold text-ink sm:text-right">{lbl(v, lang)}</dd>
              </div>
            ))}
          </dl>
        </Topic>
        <Topic title={lbl(HEADINGS.limits, lang)}>
          <ul className="list-disc space-y-2 pl-5 marker:text-muted">
            {LIMITS.map((x) => (
              <li key={x.en}>{lbl(x, lang)}</li>
            ))}
          </ul>
        </Topic>
        <Topic title={lbl(HEADINGS.privacy, lang)}>
          <p>{lbl(PRIVACY, lang)}</p>
        </Topic>
      </div>
      <Link href="/" className="btn btn-primary w-fit">{pick(lang, "Open the workspace", "कार्यक्षेत्र खोलें")}</Link>
    </PageShell>
  );
}

function Topic({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="grid grid-cols-[minmax(0,1fr)] gap-x-10 gap-y-3 py-7 md:grid-cols-[13rem_minmax(0,1fr)] sm:py-9">
      <h2 className="title-md">{title}</h2>
      <div className="max-w-[70ch] wrap-anywhere">{children}</div>
    </section>
  );
}
