"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { apiFetch } from "@/lib/client/api";
import type { TeacherProfile } from "@/lib/profile-schema";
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
      setMessage(data?.message ?? "Could not save. Please try again.");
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
    <form onSubmit={submit} className="flex flex-col gap-4" aria-label={mode === "welcome" ? "Tell us what you teach" : "What you teach"}>
      <FormSection card title="Which classes do you teach?">
        <div className="flex gap-2">
          {([10, 12] as const).map((c) => (
            <button key={c} type="button" aria-pressed={classes.includes(c)} onClick={() => toggleClass(c)} className={chip(classes.includes(c))}>
              Class {c}
            </button>
          ))}
        </div>
      </FormSection>

      {classes.map((c) => (
        <div key={c} className="arrive">
          <FormSection card title={`Your Class ${c} subjects`}>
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
            {missingFor.includes(c) && <p className="mt-3 text-[0.9375rem] text-muted">Pick at least one subject for Class {c}.</p>}
          </FormSection>
        </div>
      ))}

      <FormSection card title="Languages">
        <Segmented
          label="Languages"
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
          {mode === "welcome" ? "Save and start" : "Save changes"}
        </button>
        <span role="status" className="text-[0.9375rem] text-muted">
          {state === "saving" ? "Saving…" : state === "saved" ? "Saved ✓ New kits and plans will start from these." : ""}
        </span>
        {state === "error" && <p role="alert" className="text-[0.9375rem] text-danger">{message}</p>}
      </div>
      <p className="max-w-[72ch] text-sm text-muted">
        {mode === "welcome"
          ? "We ask this once. It sets the class, subject and language the workspace and planner start with; you can still pick anything each time, and change these later in Settings."
          : "These are only starting points: you can still choose any class, subject and language for each kit or plan."}
      </p>
    </form>
  );
}
