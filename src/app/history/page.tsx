import type { Metadata } from "next";
import Link from "next/link";
import { connection } from "next/server";
import { requireTeacher } from "@/lib/auth/current";
import { listKits } from "@/lib/history";
import { PageShell } from "@/components/page-shell";
import { Icon } from "@/components/ui/icon";
import { teacherLang } from "@/lib/profile";

export const metadata: Metadata = { title: "History · PeerED" };

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

const LANG_LABEL: Record<string, string> = { en: "English", hi: "हिन्दी", ta: "தமிழ்", both: "English + हिन्दी" };

/** Reads the session cookie before rendering (to redirect signed-out visitors), so this route renders per request. */
export const instant = false;

/** The teacher's saved kits, newest first, with a search box. */
export default async function HistoryPage({ searchParams }: { searchParams: SearchParams }) {
  const teacher = await requireTeacher("/history");
  await connection();
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").slice(0, 100);
  const items = await listKits(teacher.id, q);

  return (
    <PageShell lang={await teacherLang(teacher.id)} teacher={teacher.name} title="History" titleHi="इतिहास" introHi="आपकी बनाई हर टीचिंग किट यहाँ सहेजी जाती है, ताकि आप उसे कक्षा में फिर खोल सकें।" intro="Every teaching kit you make is saved here, so you can open it again in class.">
      <form role="search" className="flex gap-2">
        <div className="relative min-w-0 flex-1">
          <Icon name="search" className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-muted" />
          <input id="history-search" name="q" type="search" aria-label="Search your kits" defaultValue={q} placeholder="Search by topic, question or chapter" className="field min-h-12 rounded-full pl-12" />
        </div>
        <button type="submit" className="btn btn-gray min-h-12">Search</button>
      </form>

      {items.length === 0 ? (
        <div className="card flex flex-col items-start gap-1 p-6 sm:p-8">
          <p className="title-md">{q ? `No saved kits match “${q}”.` : "No kits yet."}</p>
          <p className="text-muted">{q ? "Try another word." : "Make your first teaching kit in the workspace."}</p>
          <Link href="/" className="btn btn-primary mt-4">Open the workspace</Link>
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
                  {[k.class ? `Class ${k.class}` : null, k.subject].filter(Boolean).join(" · ")}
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
    </PageShell>
  );
}

const when = (t: string) => new Date(`${t}Z`).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
