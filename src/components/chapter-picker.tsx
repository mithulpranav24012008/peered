"use client";

import { motion } from "motion/react";
import { pick } from "@/lib/ui-text";
import { useEffect, useState } from "react";
import { apiFetch } from "@/lib/client/api";
import type { ChapterGroup } from "@/lib/profile";
import { Icon } from "./ui/icon";
import { Disclosure } from "./ui/motion";

type TopicList = { id: string; title: string }[];

/**
 * Pick up to `max` chapters from the teacher's own books (grouped by class, subject and book), then, for each
 * chosen chapter, optionally the topics inside it. No topics ticked means the whole chapter.
 */
export function ChapterPicker({
  groups,
  value,
  onChange,
  topics,
  onTopicsChange,
  max,
  lang,
}: {
  groups: ChapterGroup[];
  value: string[];
  onChange: (v: string[]) => void;
  topics: Record<string, string[]>;
  onTopicsChange: (t: Record<string, string[]>) => void;
  max: number;
  lang: string;
}) {
  const [open, setOpen] = useState<string | null>(groups[0]?.label ?? null);
  const [lists, setLists] = useState<Record<string, TopicList | "loading" | "error">>({});
  const [topicsOpen, setTopicsOpen] = useState<string | null>(null);
  const titleOf = (key: string) => groups.flatMap((g) => g.chapters).find((c) => c.key === key)?.title ?? key;

  // Load the topics of each newly chosen chapter once.
  useEffect(() => {
    for (const key of value) {
      if (lists[key]) continue;
      setLists((l) => ({ ...l, [key]: "loading" }));
      apiFetch(`/api/chapter-topics?chapter=${encodeURIComponent(key)}`)
        .then((r) => (r.ok ? r.json() : Promise.reject()))
        .then((d: { topics: TopicList }) => setLists((l) => ({ ...l, [key]: d.topics })))
        .catch(() => setLists((l) => ({ ...l, [key]: "error" })));
    }
  }, [value, lists]);

  const toggleChapter = (key: string) => {
    if (value.includes(key)) {
      onChange(value.filter((k) => k !== key));
      const { [key]: _removed, ...rest } = topics;
      void _removed;
      onTopicsChange(rest);
    } else if (value.length < max) onChange([...value, key]);
  };
  const toggleTopic = (key: string, id: string) => {
    const cur = topics[key] ?? [];
    onTopicsChange({ ...topics, [key]: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id] });
  };

  return (
    <div className="flex flex-col gap-3">
      {value.length > 0 && (
        <ul className="flex flex-col gap-2" aria-label={pick(lang, "Chosen chapters", "चुने गए अध्याय")}>
          {value.map((k) => {
            const list = lists[k];
            const chosen = topics[k] ?? [];
            const isOpen = topicsOpen === k;
            return (
              <li key={k} className="arrive rounded-[14px] bg-tint-soft px-4 py-2">
                <div className="flex min-h-10 flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="font-semibold text-ink">{titleOf(k)}</span>
                  {Array.isArray(list) && list.length > 0 && (
                    <button
                      type="button"
                      aria-expanded={isOpen}
                      onClick={() => setTopicsOpen(isOpen ? null : k)}
                      className="btn btn-sm bg-card text-tint"
                      aria-label={`${pick(lang, "Choose topics", "टॉपिक चुनें")}: ${titleOf(k)}`}
                    >
                      {chosen.length ? pick(lang, `${chosen.length} topic${chosen.length > 1 ? "s" : ""}`, `${chosen.length} टॉपिक`) : pick(lang, "Whole chapter", "पूरा अध्याय")}
                      <Turn open={isOpen} />
                    </button>
                  )}
                  {Array.isArray(list) && list.length === 0 && <span className="text-sm text-muted">{pick(lang, "No separate topics in this chapter", "इस अध्याय में अलग टॉपिक नहीं हैं")}</span>}
                  {list === "loading" && <span className="text-sm text-muted">{pick(lang, "Loading topics…", "टॉपिक लोड हो रहे हैं…")}</span>}
                  {list === "error" && (
                    <button type="button" onClick={() => setLists(({ [k]: _gone, ...rest }) => (void _gone, rest))} className="btn btn-sm bg-card text-tint">
                      {pick(lang, "Topics did not load. Try again", "टॉपिक लोड नहीं हुए। फिर से कोशिश करें")}
                    </button>
                  )}
                  <button type="button" onClick={() => toggleChapter(k)} className="btn -mr-2 ml-auto h-9 min-h-9 w-9 p-0 text-muted hover:text-danger" aria-label={`${pick(lang, "Remove", "हटाएँ")} ${titleOf(k)}`}>
                    <Icon name="close" size={15} />
                  </button>
                </div>
                <Disclosure open={isOpen && Array.isArray(list) && list.length > 0} className="pb-2 pt-2">
                  <p className="mb-2 text-sm text-muted">{pick(lang, "Leave all unticked for the whole chapter.", "कोई विषय न चुनें तो पूरा अध्याय लिया जाएगा।")}</p>
                  <ul className="grid rounded-xl bg-card px-4 py-2 sm:grid-cols-2 sm:gap-x-6">
                    {Array.isArray(list) &&
                      list.map((t) => (
                        <li key={t.id}>
                          <label className={`flex items-start gap-2.5 py-1.5 text-[0.9375rem] ${t.id.split(".").length > 2 ? "pl-6" : ""}`}>
                            <input type="checkbox" checked={chosen.includes(t.id)} onChange={() => toggleTopic(k, t.id)} className="mt-0.5 shrink-0" />
                            <span>
                              <span className="num text-muted">{t.id}</span> {t.title}
                            </span>
                          </label>
                        </li>
                      ))}
                  </ul>
                </Disclosure>
                {chosen.length > 0 && !isOpen && Array.isArray(list) && (
                  <p className="pb-1.5 text-sm text-muted">{list.filter((t) => chosen.includes(t.id)).map((t) => `${t.id} ${t.title}`).join(" · ")}</p>
                )}
              </li>
            );
          })}
        </ul>
      )}
      <div className="inset divide-y divide-line">
        {groups.map((g) => (
          <div key={g.label}>
            <button type="button" onClick={() => setOpen(open === g.label ? null : g.label)} aria-expanded={open === g.label} className="flex min-h-12 w-full items-center justify-between gap-3 px-4 py-2 text-left font-semibold text-ink active:opacity-70">
              {g.label}
              <Turn open={open === g.label} />
            </button>
            <Disclosure open={open === g.label}>
              <ul className="grid gap-x-6 px-4 pb-3 sm:grid-cols-2" lang={g.medium}>
                {g.chapters.map((c) => {
                  const full = !value.includes(c.key) && value.length >= max;
                  return (
                    <li key={c.key}>
                      <label className={`flex items-start gap-2.5 py-1.5 text-[0.9375rem] ${full ? "opacity-50" : ""}`}>
                        <input type="checkbox" checked={value.includes(c.key)} onChange={() => toggleChapter(c.key)} disabled={full} className="mt-0.5 shrink-0" />
                        {c.title}
                      </label>
                    </li>
                  );
                })}
              </ul>
            </Disclosure>
          </div>
        ))}
      </div>
      <p className="text-sm text-muted">{pick(lang, `Up to ${max} chapters. For each one you can pick specific topics.`, `अधिकतम ${max} अध्याय। हर अध्याय में चाहें तो विशेष टॉपिक चुनें।`)}</p>
    </div>
  );
}

function Turn({ open }: { open: boolean }) {
  return (
    <motion.span animate={{ rotate: open ? 180 : 0 }} initial={false} className="flex text-muted" aria-hidden>
      <Icon name="down" size={16} />
    </motion.span>
  );
}
