import type { ReactNode } from "react";
import { pick, type UiLang } from "@/lib/ui-text";
import { AppShell } from "./app-shell";

/**
 * A page inside the app frame: its large title, a line about it, then the content. `lang` is the teacher's
 * saved language (Tamil comes from src/lib/ta-strings.ts).
 */
export function PageShell({
  teacher,
  title,
  titleHi,
  intro,
  introHi,
  lang = "en",
  children,
}: {
  teacher?: string | null;
  title: string;
  titleHi?: string;
  intro?: ReactNode;
  introHi?: string;
  lang?: UiLang;
  children: ReactNode;
}) {
  const heading = pick(lang, title, titleHi ?? title);
  return (
    <AppShell teacher={teacher} lang={lang} title={heading}>
      <div className="page-heading">
        <h1 className="title-xl">{heading}</h1>
        {intro && <div className="mt-2 max-w-[68ch] text-[1.0625rem] leading-relaxed text-muted">{typeof intro === "string" ? pick(lang, intro, introHi ?? intro) : intro}</div>}
      </div>
      {children}
    </AppShell>
  );
}
