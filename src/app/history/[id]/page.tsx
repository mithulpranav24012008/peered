import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { getKit } from "@/lib/history";
import { PageShell } from "@/components/page-shell";
import { SavedKit } from "@/components/saved-kit";
import { teacherLang } from "@/lib/profile";
import { pick } from "@/lib/ui-text";

export const metadata: Metadata = { title: "Saved kit · PeerED" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** One saved kit, shown exactly as it was generated. */
export default async function SavedKitPage({ params }: { params: Promise<{ id: string }> }) {
  const teacher = await requireTeacher("/history");
  await connection();
  const { id } = await params;
  const kit = await getKit(teacher.id, id);
  if (!kit) notFound();
  const lang = await teacherLang(teacher.id);
  const when = new Date(`${kit.created_at}Z`).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  return (
    <PageShell
      lang={lang}
      teacher={teacher.name}
      title={{ plan: "Saved class plan", homework: "Saved homework", test: "Saved test" }[kit.response.kind as string] ?? "Saved kit"}
      titleHi={{ plan: "सहेजी गई कक्षा योजना", homework: "सहेजा गया गृहकार्य", test: "सहेजी गई परीक्षा" }[kit.response.kind as string] ?? "सहेजी गई किट"}
      intro={
        <>
          {pick(lang, "You asked", "आपने पूछा")}: “{kit.query}” · {when}. <Link href="/history" className="link">{pick(lang, "Back to history", "इतिहास पर वापस")}</Link>
        </>
      }
    >
      <SavedKit id={kit.id} res={kit.response} pageLang={lang} rating={kit.rating} query={kit.query} />
    </PageShell>
  );
}
