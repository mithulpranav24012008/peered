"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/client/api";
import type { TeacherProfile } from "@/lib/profile-schema";
import { pick, uiOf } from "@/lib/ui-text";
import { FormSection } from "./ui/form";
import { Segmented } from "./ui/segmented";

type Subjects = Record<"10" | "12", string[]>;

/**
 * What the teacher teaches: classes, subjects for each class, kit language.
 * Shown once after the first sign-in (mode "welcome") and in Settings (mode "settings").
 */
export function ProfileForm({ initial, defaultLanguage, subjects, mode, next = "/" }: { initial: TeacherProfile | null; defaultLanguage?: "en" | "hi" | "ta" | "both"; subjects: Subjects; mode: "welcome" | "settings"; next?: string }) {
  const router = useRouter();
  const [classes, setClasses] = useState<(10 | 12)[]>(initial?.classes ?? []);
  const [picked, setPicked] = useState<Set<string>>(new Set(initial?.subjects ?? []));
  // "Both" is no longer offered; a profile saved with it shows (and saves) English.
  const [language, setLanguage] = useState<"en" | "hi" | "ta" | "both">(
    (initial?.language === "both" ? undefined : initial?.language) ?? (defaultLanguage === "both" ? undefined : defaultLanguage) ?? "en",
  );
  // The form is read in the language picked here, like the sign-in page.
  const ui = uiOf(language);
  const L = (en: string, hi: string) => pick(ui, en, hi);
  const [state, setState] = useState<"idle" | "saving" | "saved" | "error">("idle");
  const [message, setMessage] = useState("");

  const toggleClass = (c: 10 | 12) => {
    setClasses((cs) => (cs.includes(c) ? cs.filter((x) => x !== c) : [...cs, c].sort()));
    setState("idle");
  };
  const toggleSubject = (key: string) => {
    setPicked((p) => {
      const n = new Set(p);
      if (n.has(key)) n.delete(key);
      else n.add(key);
      return n;
    });
    setState("idle");
  };

  // Only subjects of the classes still selected count.
  const chosen = [...picked].filter((k) => classes.includes(Number(k.split(":")[0]) as 10 | 12));
  const missingFor = classes.filter((c) => !chosen.some((k) => k.startsWith(`${c}:`)));
  const canSave = classes.length > 0 && chosen.length > 0 && missingFor.length === 0 && state !== "saving";

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!canSave) return;
    setState("saving");
    const r = await apiFetch("/api/profile", {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ classes, subjects: chosen, language }),
    }).catch(() => null);
    const data = await r?.json().catch(() => null);
    if (!r?.ok) {
      setState("error");
      setMessage(data?.message ?? L("Could not save. Please try again.", "सहेजा नहीं जा सका। फिर से कोशिश करें।"));
      return;
    }
    if (mode === "welcome") {
      router.replace(next);
      router.refresh();
    } else {
      setState("saved");
      router.refresh();
    }
  };

  // Subjects are ticked, so several can be on at once; the chosen ones fill with the tint.
  const chip = (on: boolean) => `btn ${on ? "btn-primary" : "btn-gray"}`;

  return (
    <form onSubmit={submit} className="flex flex-col gap-4" lang={ui} aria-label={L("What you teach", "आप क्या पढ़ाते हैं")}>
      <FormSection card title={L("Which classes do you teach?", "आप कौन-सी कक्षाएँ पढ़ाते हैं?")}>
        <div className="flex gap-2">
          {([10, 12] as const).map((c) => (
            <button key={c} type="button" aria-pressed={classes.includes(c)} onClick={() => toggleClass(c)} className={chip(classes.includes(c))}>
              {L("Class", "कक्षा")} {c}
            </button>
          ))}
        </div>
      </FormSection>

      {classes.map((c) => (
        <div key={c} className="arrive">
          <FormSection card title={pick(ui, `Your Class ${c} subjects`, `कक्षा ${c} के आपके विषय`)}>
            <div className="flex flex-wrap gap-2">
              {subjects[String(c) as "10" | "12"].map((s) => {
                const key = `${c}:${s}`;
                return (
                  <button key={key} type="button" aria-pressed={picked.has(key)} onClick={() => toggleSubject(key)} className={chip(picked.has(key))}>
                    {s}
                  </button>
                );
              })}
            </div>
            {missingFor.includes(c) && <p className="mt-3 text-[0.9375rem] text-muted">{pick(ui, `Pick at least one subject for Class ${c}.`, `कक्षा ${c} के लिए कम से कम एक विषय चुनें।`)}</p>}
          </FormSection>
        </div>
      ))}

      <FormSection card title={L("Languages", "भाषाएँ")}>
        <Segmented
          label={L("Languages", "भाषाएँ")}
          options={[
            { value: "en", label: "English" },
            { value: "hi", label: "हिन्दी", lang: "hi" },
            { value: "ta", label: "தமிழ்", lang: "ta" },
          ]}
          value={language}
          onChange={(v) => setLanguage(v as typeof language)}
        />
      </FormSection>

      <div className="flex flex-wrap items-center gap-4 py-1">
        <button type="submit" disabled={!canSave} className="btn btn-primary w-full sm:w-auto sm:px-8">
          {mode === "welcome" ? L("Save and start", "सहेजें और शुरू करें") : L("Save changes", "बदलाव सहेजें")}
        </button>
        <span role="status" className="text-[0.9375rem] text-muted">
          {state === "saving" ? L("Saving…", "सहेज रहे हैं…") : state === "saved" ? L("Saved ✓ New kits and plans will start from these.", "सहेजा गया ✓ नई किट और योजनाएँ इन्हीं से शुरू होंगी।") : ""}
        </span>
        {state === "error" && <p role="alert" className="text-[0.9375rem] text-danger">{message}</p>}
      </div>
      <p className="max-w-[72ch] text-sm text-muted">
        {mode === "welcome"
          ? L("We ask this once. It sets the classes, subjects and language of your kits, plans and tests. You can change it any time in Settings.", "यह एक ही बार पूछा जाता है। इसी से आपकी किट, योजनाओं और परीक्षाओं की कक्षाएँ, विषय और भाषा तय होती हैं। इसे कभी भी सेटिंग्स में बदल सकते हैं।")
          : L("Your kits, plans, tests and book questions use these classes, subjects and language.", "आपकी किट, योजनाएँ, परीक्षाएँ और पुस्तक के प्रश्न इन्हीं कक्षाओं, विषयों और भाषा में होते हैं।")}
      </p>
    </form>
  );
}
