"use client";

import { forgetWork } from "@/lib/client/keep";
import { AnimatePresence, motion } from "motion/react";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { failureText } from "@/lib/client/api";
import { pick } from "@/lib/ui-text";
import { Segmented } from "./ui/segmented";

const LANGS = [
  { value: "en", label: "English" },
  { value: "hi", label: "हिन्दी", lang: "hi" },
  { value: "ta", label: "தமிழ்", lang: "ta" },
] as const;
type Lang = (typeof LANGS)[number]["value"];

/** A sample 40-minute lesson, drawn to scale like the planner's own timeline. */
const LESSON = [
  { en: "Hook", hi: "जिज्ञासा", min: 5, bg: "#fdb813", fg: "#2b1d00" },
  { en: "Explain", hi: "व्याख्या", min: 12, bg: "#0047ab", fg: "#ffffff" },
  { en: "Activity", hi: "गतिविधि", min: 14, bg: "#56697c", fg: "#ffffff" },
  { en: "Check", hi: "जाँच", ta: "சரிபார்ப்பு", min: 9, bg: "#82c8e5", fg: "#06222e" },
];

/** The sign-in page: what the app makes, shown in the language the teacher picks, and the sign-in form. */
export function SignIn() {
  const router = useRouter();
  const [name, setName] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  // The kit language; the card's own text follows it.
  const [language, setLanguage] = useState<Lang>("en");
  const [picked, setPicked] = useState(false);
  const L = (en: string, hi: string) => pick(language, en, hi);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    try {
      const r = await fetch("/api/auth/demo", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ name, language, language_picked: picked }) });
      if (!r.ok) throw new Error(failureText(language, r.status, await r.json().catch(() => null)));
      forgetWork();
      router.replace("/");
      router.refresh();
    } catch (err) {
      setError(err instanceof TypeError ? failureText(language, null) : (err as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="grid flex-1 items-center gap-x-16 gap-y-12 py-8 lg:grid-cols-[minmax(0,1fr)_26rem] lg:py-12" lang={language}>
      <section className="arrive flex min-w-0 flex-col gap-8">
        <div>
          <h1 className="text-balance text-[clamp(2.25rem,1.2rem+3.6vw,4rem)] font-bold leading-[1.06] tracking-[-0.032em] text-ink lang-roomy">{L("Teaching kits, straight from the NCERT book.", "सीधे NCERT पुस्तक से बनी टीचिंग किट।")}</h1>
          <p className="mt-5 max-w-[58ch] text-lg leading-relaxed text-muted">
            {L(
              "Ask for any CBSE Class 10 or 12 topic and get an explanation, examples, an activity, questions with answers and a lesson plan. Every fact links to its page in the book.",
              "CBSE कक्षा 10 या 12 का कोई भी टॉपिक पूछें और पाएँ व्याख्या, उदाहरण, गतिविधि, उत्तर सहित प्रश्न और पाठ योजना। हर तथ्य पुस्तक के अपने पृष्ठ से जुड़ा है।",
            )}
          </p>
        </div>
        <Sample language={language} />
      </section>

      <div className="arrive" style={{ animationDelay: "80ms" }}>
        <form onSubmit={submit} className="card flex flex-col gap-6 p-6 sm:p-8">
          <div>
            <h2 className="title-lg">{L("Sign in", "साइन इन")}</h2>
            <p className="mt-1 text-muted">{L("Start planning in under a minute. Your saved kits stay in this browser.", "एक मिनट से कम में तैयारी शुरू करें। आपकी सहेजी किट इसी ब्राउज़र में रहती हैं।")}</p>
          </div>
          <div className="flex flex-col gap-1.5">
            <span className="label">{L("Language", "भाषा")}</span>
            <Segmented fill label={L("Language", "भाषा")} options={LANGS} value={language} onChange={(l) => (setLanguage(l), setPicked(true))} />
            <span className="text-sm text-muted">{L("You can change it any time in Settings.", "इसे कभी भी सेटिंग्स में बदल सकते हैं।")}</span>
          </div>
          <label htmlFor="teacher-name" className="flex flex-col gap-1.5">
            <span className="label">
              {L("Your name", "आपका नाम")} <span className="font-normal">{L("(optional, shown only to you)", "(वैकल्पिक, केवल आपको दिखेगा)")}</span>
            </span>
            <input id="teacher-name" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} autoComplete="name" placeholder={L("e.g. Mrs. Sharma", "जैसे श्रीमती शर्मा")} className="field" />
          </label>
          <button type="submit" disabled={busy} className="btn btn-primary min-h-12 text-base">
            {busy ? L("Signing in…", "साइन इन हो रहा है…") : L("Continue as demo teacher", "डेमो शिक्षक के रूप में जारी रखें")}
          </button>
          {error && <p role="alert" className="text-sm text-danger">{error}</p>}
          <p className="text-sm text-muted">
            {L(
              "Demo sign-in has no password. We store the name you enter, what you teach, and the kits and notes you make, and link them to this browser. No student data is collected.",
              "डेमो साइन-इन में पासवर्ड नहीं है। हम आपका लिखा नाम, आप क्या पढ़ाते हैं, और आपकी बनाई किट व नोट्स सहेजते हैं और उन्हें इस ब्राउज़र से जोड़ते हैं। विद्यार्थियों का कोई डेटा नहीं लिया जाता।",
            )}
          </p>
        </form>
      </div>
    </main>
  );
}

/** A piece of a real kit: one cited fact and its lesson strip. It re-renders in the chosen language. */
function Sample({ language }: { language: Lang }) {
  const L = (en: string, hi: string) => pick(language, en, hi);
  return (
    <div className="card overflow-hidden p-5 sm:p-7" role="img" aria-label={L("Part of a sample teaching kit on Ohm's law", "ओम के नियम पर एक नमूना टीचिंग किट का अंश")}>
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.div key={language} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }}>
          <p className="title-md">{L("Ohm's law", "ओम का नियम")}</p>
          <p className="mt-2 max-w-[56ch] text-[1.0625rem] text-ink">
            {L(
              "The potential difference across a metal wire is directly proportional to the current through it, as long as its temperature stays the same.",
              "किसी धातु के तार के सिरों के बीच विभवांतर उसमें बहने वाली विद्युत धारा के अनुक्रमानुपाती होता है, यदि तार का ताप समान रहे।",
            )}
            <span className="num ml-1.5 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-tint-soft px-1.5 align-[0.15em] text-xs font-semibold leading-none text-tint">1</span>
          </p>
          <p className="mt-2 text-[0.9375rem] text-muted">
            <span className="font-semibold text-tint">1</span> {L("NCERT Science, Class 10 · Chapter 11, Electricity", "NCERT विज्ञान, कक्षा 10 · अध्याय 11, विद्युत")}
          </p>
          <div className="mt-6 flex h-14 gap-0.5 overflow-hidden rounded-2xl">
            {LESSON.map((p) => (
              <span key={p.en} className="flex min-w-[4.25rem] flex-col justify-center px-1 text-[0.6875rem] sm:text-[0.8125rem] font-semibold leading-tight sm:px-4" style={{ width: `${(p.min / 40) * 100}%`, background: p.bg, color: p.fg }}>
                <span className="truncate">{pick(language, p.en, p.hi, "ta" in p ? p.ta : undefined)}</span>
                <span className="num font-medium">{p.min}′</span>
              </span>
            ))}
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
