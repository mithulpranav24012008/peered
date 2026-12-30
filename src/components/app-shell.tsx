"use client";

import { forgetWork } from "@/lib/client/keep";
import { motion } from "motion/react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { pick, type UiLang } from "@/lib/ui-text";
import { Brand, Mark } from "./brand";
import { ThemeToggle } from "./theme-toggle";
import { Icon, type IconName } from "./ui/icon";
import { SPRING } from "./ui/motion";
import { Sheet } from "./ui/sheet";

type NavItem = { href: string; icon: IconName; label: { en: string; hi: string } };

const GROUPS: { label: { en: string; hi: string }; items: NavItem[] }[] = [
  {
    label: { en: "Teach", hi: "पढ़ाएँ" },
    items: [
      { href: "/", icon: "kit", label: { en: "Workspace", hi: "कार्यक्षेत्र" } },
      { href: "/plan", icon: "plan", label: { en: "Planner", hi: "कक्षा योजना" } },
      { href: "/test", icon: "test", label: { en: "Test generator", hi: "परीक्षा निर्माता" } },
    ],
  },
  {
    label: { en: "Books", hi: "पुस्तकें" },
    items: [
      { href: "/syllabus", icon: "syllabus", label: { en: "Syllabus", hi: "पाठ्यक्रम" } },
      { href: "/questions", icon: "questions", label: { en: "Book questions", hi: "पुस्तक के प्रश्न" } },
    ],
  },
  {
    label: { en: "Saved", hi: "सहेजा हुआ" },
    items: [
      { href: "/history", icon: "history", label: { en: "History", hi: "इतिहास" } },
      { href: "/notes", icon: "notes", label: { en: "Notes", hi: "नोट्स" } },
    ],
  },
];
const EXTRA: NavItem[] = [
  { href: "/settings", icon: "settings", label: { en: "Settings", hi: "सेटिंग्स" } },
  { href: "/about", icon: "about", label: { en: "About", hi: "परिचय" } },
];

/** The phone's tab bar: the four places used most, with short names, and "More" for the rest. */
const TABS: NavItem[] = [
  { href: "/", icon: "kit", label: { en: "Kit", hi: "किट" } },
  { href: "/plan", icon: "plan", label: { en: "Plan", hi: "योजना" } },
  { href: "/test", icon: "test", label: { en: "Test", hi: "परीक्षा" } },
  { href: "/questions", icon: "questions", label: { en: "Questions", hi: "प्रश्न" } },
];
const MORE = [...GROUPS.flatMap((g) => g.items), ...EXTRA].filter((i) => !TABS.some((t) => t.href === i.href));

const isActive = (path: string, href: string) => (href === "/" ? path === "/" : path === href || path.startsWith(`${href}/`));

function SideLink({ item, path, lang }: { item: NavItem; path: string; lang: UiLang }) {
  const on = isActive(path, item.href);
  return (
    <Link
      href={item.href}
      aria-current={on ? "page" : undefined}
      className={`relative flex h-9 items-center gap-2.5 rounded-[10px] px-2.5 text-[0.9375rem] no-underline transition-colors active:opacity-70 ${on ? "font-semibold text-ink" : "text-text hover:bg-fill/60"}`}
    >
      {on && <motion.span layoutId="side-thumb" transition={SPRING} className="absolute inset-0 bg-fill-strong/70" style={{ borderRadius: 10 }} aria-hidden />}
      <Icon name={item.icon} size={19} className={`relative ${on ? "text-tint" : "text-muted"}`} />
      <span className="relative truncate">{pick(lang, item.label.en, item.label.hi)}</span>
    </Link>
  );
}

/**
 * The frame around every signed-in page: a sidebar on wide screens; a title bar and a tab bar on phones and
 * tablets. The bars are translucent and the page scrolls under them; the page's title moves into the top bar
 * once its large heading has scrolled away.
 */
export function AppShell({ teacher, lang = "en", title, children }: { teacher?: string | null; lang?: UiLang; title: string; children: ReactNode }) {
  const path = usePathname();
  const router = useRouter();
  const [more, setMore] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const sentinel = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = sentinel.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setScrolled(!e.isIntersecting));
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const signOut = async () => {
    const r = await fetch("/api/auth/sign-out", { method: "POST" }).catch(() => null);
    if (!r?.ok) return; // offline: still signed in
    forgetWork();
    router.replace("/sign-in");
    router.refresh();
  };
  const signOutLabel = pick(lang, "Sign out", "साइन आउट");

  return (
    <div lang={lang} className="relative min-h-full flex-1 lg:pl-64 print:pl-0">
      <motion.aside layoutRoot className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-line px-3 pb-3 pt-4 lg:flex print:hidden">
        <div className="px-2">
          <Brand />
        </div>
        <nav aria-label={pick(lang, "Main menu", "मुख्य मेन्यू")} className="mt-6 flex flex-1 flex-col gap-5 overflow-y-auto">
          {GROUPS.map((g) => (
            <div key={g.label.en} className="flex flex-col gap-0.5">
              <p className="px-2.5 pb-1 text-[0.8125rem] font-medium text-muted">{pick(lang, g.label.en, g.label.hi)}</p>
              {g.items.map((i) => (
                <SideLink key={i.href} item={i} path={path} lang={lang} />
              ))}
            </div>
          ))}
          <div className="mt-auto flex flex-col gap-0.5">
            {EXTRA.map((i) => (
              <SideLink key={i.href} item={i} path={path} lang={lang} />
            ))}
          </div>
        </nav>
        <div className="mt-3 flex items-center gap-1 border-t border-line pt-3">
          {teacher ? (
            <>
              <span className="min-w-0 flex-1 truncate px-2.5 text-sm font-medium text-ink" title={teacher}>{teacher}</span>
              <button type="button" onClick={signOut} className="btn btn-quiet btn-sm px-2.5">{signOutLabel}</button>
            </>
          ) : (
            <Link href="/sign-in" className="btn btn-quiet btn-sm mr-auto">{pick(lang, "Sign in", "साइन इन")}</Link>
          )}
          <ThemeToggle lang={lang} />
        </div>
      </motion.aside>

      <header className={`sticky top-0 z-20 pt-[env(safe-area-inset-top)] transition-[border-color] duration-200 lg:pointer-events-none lg:fixed lg:left-64 lg:right-0 print:hidden`}>
        <div className={`material absolute inset-0 border-b border-line transition-opacity duration-200 ${scrolled ? "opacity-100" : "opacity-0"}`} aria-hidden />
        <div className="relative flex h-12 items-center gap-2 px-4 lg:justify-center">
          <Link href="/" className="rounded-lg lg:hidden" aria-label="PeerED">
            <Mark size={28} />
          </Link>
          <p
            className={`min-w-0 flex-1 truncate text-center text-[0.9375rem] font-semibold text-ink transition-[opacity,transform] duration-300 lg:flex-none ${scrolled ? "opacity-100" : "translate-y-1.5 opacity-0"}`}
            style={{ transitionTimingFunction: "var(--spring)" }}
            aria-hidden
          >
            {title}
          </p>
          <span className="lg:hidden">
            <ThemeToggle lang={lang} />
          </span>
        </div>
      </header>

      <main className="arrive mx-auto flex w-full max-w-6xl flex-col gap-6 px-4 pb-32 pt-3 sm:px-8 lg:pb-16 lg:pt-12 print:max-w-none print:p-0">
        {children}
      </main>
      {/* When this leaves the screen, the large title is under the top bar. */}
      <span ref={sentinel} className="pointer-events-none absolute left-0 top-0 h-14 w-px lg:h-20" aria-hidden />

      <motion.nav layoutRoot aria-label={pick(lang, "Main menu", "मुख्य मेन्यू")} className="material fixed inset-x-0 bottom-0 z-30 border-t border-line pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        <div className="mx-auto flex max-w-xl">
          {TABS.map((i) => {
            const on = isActive(path, i.href);
            return (
              <Link key={i.href} href={i.href} aria-current={on ? "page" : undefined} className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold no-underline transition-[color,transform] active:scale-95 ${on ? "text-tint" : "text-muted"}`}>
                <Icon name={i.icon} size={23} />
                {pick(lang, i.label.en, i.label.hi)}
              </Link>
            );
          })}
          <button
            type="button"
            onClick={() => setMore(true)}
            aria-haspopup="dialog"
            aria-expanded={more}
            className={`flex min-h-14 flex-1 flex-col items-center justify-center gap-0.5 text-[0.6875rem] font-semibold transition-[color,transform] active:scale-95 ${MORE.some((i) => isActive(path, i.href)) ? "text-tint" : "text-muted"}`}
          >
            <Icon name="more" size={23} />
            {pick(lang, "More", "और")}
          </button>
        </div>
      </motion.nav>

      <Sheet open={more} onClose={() => setMore(false)} title={pick(lang, "More", "और")} closeLabel={pick(lang, "Close", "बंद करें")}>
        <ul className="mt-2 divide-y divide-line">
          {MORE.map((i) => (
            <li key={i.href}>
              <Link href={i.href} onClick={() => setMore(false)} aria-current={isActive(path, i.href) ? "page" : undefined} className="press flex min-h-13 items-center gap-3 rounded-lg px-1 text-[1.0625rem] text-ink no-underline">
                <Icon name={i.icon} size={22} className="text-tint" />
                {pick(lang, i.label.en, i.label.hi)}
                <Icon name="chevron" size={16} className="ml-auto text-muted" />
              </Link>
            </li>
          ))}
        </ul>
        {teacher && (
          <div className="mt-4 flex items-center justify-between gap-3 border-t border-line pt-4">
            <span className="min-w-0 truncate text-muted">{teacher}</span>
            <button type="button" onClick={signOut} className="btn btn-gray">{signOutLabel}</button>
          </div>
        )}
      </Sheet>
    </div>
  );
}
