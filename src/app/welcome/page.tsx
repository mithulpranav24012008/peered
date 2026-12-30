import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { requireSignedIn } from "@/lib/auth/current";
import { safeNext } from "@/lib/safe-next";
import { loadCatalog } from "@/lib/syllabus/catalog";
import { ProfileForm } from "@/components/profile-form";
import { cookies } from "next/headers";
import { LANG_COOKIE, getProfile, signInLanguage } from "@/lib/profile";
import { pick, uiOf } from "@/lib/ui-text";
import { Brand } from "@/components/brand";
import { ThemeToggle } from "@/components/theme-toggle";

export const metadata: Metadata = { title: "Welcome · PeerED" };

/** Reads the session cookie, so this route renders per request. */
export const instant = false;

/** Asked once, right after the first sign-in: which classes and subjects the teacher teaches. */
export default async function WelcomePage({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const teacher = await requireSignedIn();
  await connection();
  const next = safeNext((await searchParams).next);
  const language = signInLanguage((await cookies()).get(LANG_COOKIE)?.value);
  // Already answered: this page is not shown again (changes go through Settings).
  if (await getProfile(teacher.id)) redirect(next);
  const catalog = await loadCatalog();
  const subjects = { "10": catalog["10"].map((s) => s.name), "12": catalog["12"].map((s) => s.name) };
  const ui = uiOf(language);
  return (
    <div lang={ui} className="mx-auto flex w-full max-w-3xl flex-1 flex-col px-4 pb-16 sm:px-8">
      <header className="flex h-16 items-center justify-between gap-3">
        <Brand />
        <ThemeToggle lang={ui} />
      </header>
      <main className="arrive flex flex-col gap-8 pt-8 sm:pt-14">
        <div>
          <h1 className="title-xl">{pick(ui, "What do you teach?", "आप क्या पढ़ाते हैं?")}</h1>
          <p className="mt-2 max-w-prose text-[1.0625rem] text-muted">{pick(ui, "Welcome", "स्वागत है")}, {teacher.name}. {pick(ui, "One quick question, so kits and class plans start with your class and subject.", "बस एक सवाल, ताकि किट और कक्षा योजनाएँ आपकी कक्षा और विषय से शुरू हों।")}</p>
        </div>
        <ProfileForm initial={null} defaultLanguage={language} subjects={subjects} mode="welcome" next={next} />
      </main>
    </div>
  );
}
