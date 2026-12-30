import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { listKits } from "@/lib/history";
import { PageShell } from "@/components/page-shell";
import { Icon } from "@/components/ui/icon";
import { teacherLang } from "@/lib/profile";
import { pick } from "@/lib/ui-text";

export const metadata: Metadata = { title: "History · PeerED" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const LANG_LABEL: Record<string, string> = { en: "English", hi: "हिन्दी", ta: "தமிழ்", both: "English + हिन्दी", "en+ta": "English + தமிழ்", "hi+ta": "हिन्दी + தமிழ்" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** The teacher's saved kits, newest first, with a search box. */
export default async function HistoryPage({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher("/history");
  await connection();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").slice(0, 100);
  // 50 at a time ("Show more" asks for 50 more), so the page stays light however much is saved.
  const shown = Math.min(500, Math.max(50, Math.trunc(Number(sp.show)) || 50));
  const [found, lang] = await Promise.all([listKits(teacher.id, q, shown + 1), teacherLang(teacher.id)]);
  const items = found.slice(0, shown);
  const L = (en: string, hi: string) => pick(lang, en, hi);

  return (
    <PageShell lang={lang} teacher={teacher.name} title="History" titleHi="इतिहास" introHi="आपकी बनाई हर टीचिंग किट यहाँ सहेजी जाती है, ताकि आप उसे कक्षा में फिर खोल सकें।" intro="Every teaching kit you make is saved here, so you can open it again in class.">
      <form role="search" className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input id="history-search" name="q" type="search" aria-label={L("Search your kits", "अपनी किट खोजें")} defaultValue={q} placeholder={L("Search by topic, question or chapter", "टॉपिक, प्रश्न या अध्याय से खोजें")} className="field min-h-12 rounded-full pl-12" />
        </div>
        <button type="submit" className="btn btn-gray min-h-12">{L("Search", "खोजें")}</button>
      </form>

      {items.length === 0 ? (
        <div className="card flex flex-col items-start gap-1 p-6 sm:p-8">
          <p className="title-md">{q ? <>{L("No saved kits match your search", "इस खोज से कोई सहेजी किट नहीं मिली")}: “{q}”</> : L("No kits yet.", "अभी कोई किट नहीं।")}</p>
          <p className="text-muted">{q ? L("Try another word.", "कोई दूसरा शब्द आज़माएँ।") : L("Make your first teaching kit in the workspace.", "कार्यक्षेत्र में अपनी पहली टीचिंग किट बनाइए।")}</p>
          <Link href="/" className="btn btn-primary mt-4">{L("Open the workspace", "कार्यक्षेत्र खोलें")}</Link>
        </div>
      ) : (
        <ul className="card divide-y divide-line overflow-hidden">
          {items.map((k) => (
            <li key={k.id}>
              <Link href={`/history/${k.id}`} className="press flex min-h-18 items-center gap-4 px-5 py-3 no-underline sm:px-7">
                <span className="min-w-0 flex-1">
                  <span className="block truncate font-semibold text-ink">{k.topic}</span>
                  <span className="block truncate text-[0.9375rem] text-muted">“{k.query}”</span>
                  <span className="num mt-0.5 block text-sm text-muted sm:hidden">{when(k.created_at)}</span>
                </span>
                <span className="num hidden shrink-0 text-right text-[0.9375rem] text-muted sm:block">
                  {[k.class ? `${L("Class", "कक्षा")} ${k.class}` : null, k.subject].filter(Boolean).join(" · ")}
                  <span className="block text-sm">
                    {LANG_LABEL[k.language] ?? k.language} · {when(k.created_at)}
                  </span>
                </span>
                <Icon name="chevron" size={16} className="text-muted" />
              </Link>
            </li>
          ))}
        </ul>
      )}
      {found.length > shown && shown < 500 && (
        <Link href={`/history?${new URLSearchParams({ ...(q ? { q } : {}), show: String(shown + 50) })}`} scroll={false} className="btn btn-gray self-center px-8">
          {L("Show more", "और दिखाएँ")}
        </Link>
      )}
    </PageShell>
  );
}

const when = (t: string) => new Date(`${t}Z`).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
