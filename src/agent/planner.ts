import fs from "node:fs";
import path from "node:path";
import { errorStatus, gemini, models, withRetry, QUICK_RETRY } from "../lib/gemini/client";
import { misconceptionsFor, researchBlock } from "../lib/pedagogy/misconceptions";
import type { Finding } from "../lib/pedagogy/research-library";
import { findingsBlock, findingsFor } from "../lib/pedagogy/research-search";
import type { ResourceLevel } from "../lib/pedagogy/levels";
import type { SearchHit } from "../lib/search/types";
import { fixTimeline, planClaims, planJsonSchema, SessionPlanSchema, type SessionPlan } from "./plan-schema";
import { addPairLanguage, retrieve, sourceBlocks, spreadChunks, toSourceRef } from "./retrieve";
import { bothEditions } from "../lib/syllabus/catalog";
import { editionFor, outputLanguageLine, uiFor } from "../lib/lang";
import { pick } from "../lib/ui-text";
import { preCheck, refusal } from "./router";
import type { RefusalResponse, SourceRef, Warning } from "./types";
import { understand } from "./understand";
import { checkGrounding, dropBadIds, noWorse, within } from "./verify";

/**
 * The session planner: "I have 40 minutes for Ohm's law and resistors in series" → a minute-by-minute
 * class plan. Same safeguards as kits: rule checks first, NCERT retrieval for every topic, research
 * findings for engagement, a grounding check on everything the teacher will say, one retry if too much
 * is unsupported.
 */

export interface PlanRequest {
  topics: string[];
  minutes: number;
  cls: 10 | 12;
  subject?: string;
  /** The teacher's subjects for this class (from Settings), used when no single subject is given. */
  chapters?: string[];
  topic_ids?: Record<string, string[]>;
  subjects?: string[];
  language: "en" | "hi" | "ta";
  /** What the teacher has in class; defaults to the blackboard only. */
  resources?: ResourceLevel;
  /** Extra things the teacher says they have, e.g. "a torch and two cells". */
  resources_note?: string;
}

const RESOURCE_TEXT: Record<ResourceLevel, string> = {
  board:
    "ONLY a blackboard and chalk, and the students' notebooks. No equipment, chemicals, charts, projector or objects. Do not plan any demonstration or activity that needs objects. Make it interactive with the board and the students themselves: board drawings built up step by step, thought experiments ('imagine you…'), students acting it out (e.g. students as charges moving in a circuit), predictions answered with fingers or in notebooks, describing the NCERT activity and its result from the SOURCES so students predict before you reveal, stories, quick sketches in notebooks, and pair talk.",
  everyday:
    "A blackboard plus everyday things any classroom or home has: paper, a water bottle and water, coins, chalk, a ruler, a pencil, a steel tumbler, a comb, string, a mobile phone torch. No lab equipment or chemicals. Use only such things, and say how to manage if even these are missing.",
  lab: "A blackboard plus the school's science lab equipment for this topic (as in the NCERT activities). Still give a blackboard-only way for every part that uses equipment, in case something is missing or broken.",
};

export interface PlanResponse {
  kind: "plan";
  plan: SessionPlan;
  sources: SourceRef[];
  warnings: Warning[];
  meta: {
    model: string;
    ms: number;
    minutes: number;
    topics: string[];
    /** The ticked chapters and topics, when the plan was made from the picker (used for its homework). */
    chapters?: string[];
    topic_ids?: Record<string, string[]>;
    resources?: ResourceLevel;
    grounding: { claims: number; unsupported: number | null };
  };
}

export interface PlanNotFound {
  kind: "not_found";
  topics: string[];
  message: string;
}

const MAX_UNSUPPORTED = 0.25;
/** No second draft when the first took this long: the teacher's page stops waiting. */
const SECOND_DRAFT_MS = 60_000;
/** ...and the first is shown if the second is not ready by now (the page waits 200 s). */
const GIVE_UP_MS = 130_000;
const PRIMARY_TIMEOUT_MS = Number(process.env.PLAN_TIMEOUT_MS ?? 45_000);
const FALLBACK_TIMEOUT_MS = 75_000;

let systemPrompt: string | null = null;

export function buildPlanMessage(req: PlanRequest, sources: SearchHit[], findings: Finding[], feedback?: string[]): string {
  const lines = [
    `CLASS LENGTH: ${req.minutes} minutes (the segments must run from minute 0 to minute ${req.minutes})`,
    `TODAY'S TOPICS, in the teacher's order: ${req.topics.map((t, i) => `${i + 1}. ${t}`).join("  ")}`,
    `CLASS: ${req.cls}${req.subject ? ` · SUBJECT: ${req.subject}` : req.subjects?.length ? ` · SUBJECTS: ${req.subjects.join(", ")}` : ""}`,
    `OUTPUT LANGUAGE: ${outputLanguageLine(req.language)}`,
    `CLASSROOM RESOURCES: ${RESOURCE_TEXT[req.resources ?? "board"]}${req.resources_note ? ` The teacher also has: ${req.resources_note}.` : ""}`,
  ];
  const research = researchBlock(misconceptionsFor(sources));
  if (research) lines.push(research);
  if (findings.length) lines.push(findingsBlock(findings).replace("put the ids you used in `research_ids`", "put the ids you used in each part's and the plan's `research_ids`"));
  if (feedback?.length) {
    lines.push("A CHECK OF YOUR LAST PLAN FOUND THESE PROBLEMS. Fix them: remove or correct anything not supported by the SOURCES, and cite correct source ids.", ...feedback.map((f) => `- ${f}`));
  }
  lines.push("", "SOURCES:", sourceBlocks(sources));
  return lines.join("\n");
}

async function callModel(model: string, message: string, timeoutMs: number): Promise<string> {
  systemPrompt ??= fs.readFileSync(path.join(process.cwd(), "prompts", "system", "plan.md"), "utf8");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await withRetry(
      () =>
        gemini().models.generateContent({
          model,
          contents: message,
          config: {
            systemInstruction: systemPrompt!,
            responseMimeType: "application/json",
            responseJsonSchema: planJsonSchema(),
            temperature: 0.5,
            abortSignal: controller.signal,
          },
        }),
      QUICK_RETRY,
    );
    return res.text ?? "";
  } finally {
    clearTimeout(timer);
  }
}

/** Parse, then make the plan safe to show: language from the request, valid research ids, a timeline that adds up. */
export function cleanPlan(text: string, req: PlanRequest, findings: Finding[]): { plan: SessionPlan; moved: number } {
  const json = JSON.parse(text.replace(/^```(?:json)?\s*|\s*```$/g, ""));
  json.language = req.language;
  const plan = SessionPlanSchema.parse(json);
  const given = new Set(findings.map((f) => f.id));
  const keep = (ids: string[]) => [...new Set(ids)].filter((id) => given.has(id));
  const { segments, moved } = fixTimeline(
    plan.segments.map((s) => ({ ...s, research_ids: keep(s.research_ids) })),
    req.minutes,
  );
  const allIds = keep([...plan.research_ids, ...segments.flatMap((s) => s.research_ids)]);
  return { plan: { ...plan, segments, research_ids: allIds }, moved };
}

async function generate(req: PlanRequest, sources: SearchHit[], findings: Finding[], feedback?: string[]) {
  const message = buildPlanMessage(req, sources, findings, feedback);
  try {
    const text = await callModel(models.generate, message, PRIMARY_TIMEOUT_MS);
    return { ...cleanPlan(text, req, findings), model: models.generate };
  } catch (err) {
    const status = errorStatus(err);
    const fallback = models.fallback !== models.generate ? models.fallback : models.fast;
    console.warn(`[plan] ${models.generate} failed (${status ? `HTTP ${status}` : (err as Error)?.name}); falling back to ${fallback}`);
    const text = await callModel(fallback, message, FALLBACK_TIMEOUT_MS);
    return { ...cleanPlan(text, req, findings), model: fallback };
  }
}

export async function runPlanner(req: PlanRequest): Promise<PlanResponse | RefusalResponse | PlanNotFound> {
  const t0 = Date.now();
  const lang = req.language;
  const msg = uiFor(lang);

  // 1. Rule checks on every topic (unsafe, prompt injection, out of syllabus).
  for (const topic of req.topics) {
    const pre = preCheck(topic, msg);
    if (pre) return pre.response;
  }

  // 2. Textbook sources for every topic, within the chosen class (and subject).
  const scope = req.subject ? [req.subject] : (req.subjects ?? []);
  const base = { classes: [req.cls], ...(scope.length ? { subjects: scope } : {}) };
  // Ticked chapters: only their pages, in either edition (a topic name alone can match another chapter).
  const chapterKeys = await bothEditions(req.chapters ?? []);
  const perTopic = await Promise.all(
    req.topics.map(async (topic) => {
      const u = understand(topic);
      if (!chapterKeys.length) return (await retrieve(topic, u, base, 5)).hits;
      // "Ohm's Law (Electricity)" belongs to Electricity; its own chapter first, then the other ticked ones.
      const own = chapterKeys.filter((k) => k.title && topic.toLowerCase().includes(k.title.toLowerCase()));
      const keys = (own.length ? own : chapterKeys).map((k) => k.key);
      const { hits } = await retrieve(topic, u, { ...base, chapter_keys: keys }, 5);
      return hits.length ? hits : (await Promise.all(keys.slice(0, 2).map((k) => spreadChunks(k.split(":")[0], Number(k.split(":")[1]), 5)))).flat().slice(0, 5);
    }),
  );
  const missing = req.topics.filter((_, i) => perTopic[i].length === 0);
  if (missing.length) {
    return {
      kind: "not_found",
      topics: missing,
      message:
        pick(
          msg,
          `These topics were not found in the Class ${req.cls} NCERT books: ${missing.join(", ")}. Check the names or the class and subject.`,
          `ये टॉपिक कक्षा ${req.cls} की NCERT पुस्तकों में नहीं मिले: ${missing.join(", ")}। नाम या कक्षा/विषय जाँचें।`,
          `இந்தத் தலைப்புகள் வகுப்பு ${req.cls} NCERT நூல்களில் கிடைக்கவில்லை: ${missing.join(", ")}. பெயர்களையோ வகுப்பு, பாடத்தையோ சரிபாருங்கள்.`,
        ),
    };
  }
  const seen = new Set<string>();
  // Interleave so every topic keeps its best passages if the total is capped.
  const merged: SearchHit[] = [];
  for (let rank = 0; rank < 5; rank++) {
    for (const hits of perTopic) {
      const h = hits[rank];
      if (!h || seen.has(h.id)) continue;
      seen.add(h.id);
      merged.push(h);
    }
  }
  const sources = await addPairLanguage(merged.slice(0, 16), editionFor(lang));

  // 3. Research findings for a whole lesson on these topics.
  const findings = await findingsFor(req.topics.join("; "), "lesson_plan", 6);

  // 4. Generate, check the facts the teacher will say, retry once if too much is unsupported.
  let gen = await generate(req, sources, findings);
  const badIds = dropBadIds(gen.plan, new Set(sources.map((s) => s.id)));
  let check = await checkGrounding(planClaims(gen.plan), sources, badIds);
  if (check.unsupportedRatio > MAX_UNSUPPORTED && gen.plan.in_syllabus && Date.now() - t0 < SECOND_DRAFT_MS) {
    const feedback = check.unsupported.slice(0, 8).map((x) => `"${x.claim.text.slice(0, 160)}" — ${x.reason}`);
    // If the second attempt fails, the first plan is kept, with its warnings.
    try {
      const { again, checkAgain } = await within(GIVE_UP_MS - (Date.now() - t0), async () => {
        const again = await generate(req, sources, findings, feedback);
        const badAgain = dropBadIds(again.plan, new Set(sources.map((s) => s.id)));
        return { again, checkAgain: await checkGrounding(planClaims(again.plan), sources, badAgain) };
      });
      if (noWorse(check, checkAgain, again.plan.in_syllabus)) {
        check = checkAgain;
        gen = again;
      }
    } catch (err) {
      console.warn(`[plan] second attempt failed, keeping the first: ${(err as Error)?.message?.slice(0, 100)}`);
    }
  }
  if (!gen.plan.in_syllabus) return refusal("not_in_books", msg);

  const warnings: Warning[] = [];
  if (check.unsupported.length) {
    warnings.push({
      code: check.unsupportedRatio > MAX_UNSUPPORTED ? "partial" : "unsupported_claims",
      message:
        pick(
          lang,
          `Statements not fully supported by the textbook: ${check.unsupported.length}. Check them before class.`,
          `पुस्तक से पूरी तरह पुष्ट न होने वाले कथन: ${check.unsupported.length}। कक्षा से पहले जाँच लें।`,
          `நூலால் முழுமையாக உறுதிப்படுத்தப்படாத கூற்றுகள்: ${check.unsupported.length}. வகுப்புக்கு முன் சரிபாருங்கள்.`,
        ),
      details: check.unsupported.map((x) => `${x.claim.text.slice(0, 200)} — ${x.reason}`),
    });
  }
  if (check.skipped) warnings.push({ code: "partial", message: pick(lang, "The grounding check could not run (busy or quota), so this plan was not fully checked.", "पुस्तक से जाँच नहीं हो सकी (सेवा व्यस्त या सीमा पूरी), इसलिए यह योजना पूरी तरह जाँची नहीं गई।") });
  if (lang === "ta") {
    warnings.push({ code: "translated_from_english", message: "NCERT தமிழ்ப் பதிப்பு இல்லை. எனவே இந்தத் திட்டம் ஆங்கிலப் பதிப்பின் பக்கங்களிலிருந்து தமிழில் எழுதப்பட்டது. தமிழ்ச் சொற்களை உங்கள் மாநிலப் பாடநூலுடன் ஒப்பிட்டுப் பாருங்கள்." });
  }
  if (lang === "hi" && !sources.some((s) => s.medium === "hi")) {
    warnings.push({ code: "translated_from_english", message: "इन विषयों की हिन्दी माध्यम पुस्तक उपलब्ध नहीं है; योजना अंग्रेज़ी पुस्तक के आधार पर हिन्दी में लिखी गई है।" });
  }
  if (gen.moved > 2) warnings.push({ code: "partial", message: pick(lang, `The timings were adjusted by up to ${gen.moved} minutes so the plan fits exactly ${req.minutes} minutes.`, `योजना ठीक ${req.minutes} मिनट की रहे, इसलिए समय में ${gen.moved} मिनट तक का बदलाव किया गया।`, `திட்டம் சரியாக ${req.minutes} நிமிடங்களுக்குப் பொருந்த, நேரங்கள் ${gen.moved} நிமிடம் வரை சரிசெய்யப்பட்டன.`) });

  const cited = new Set(gen.plan.segments.flatMap((s) => s.say_this.flatMap((l) => l.source_ids)));
  const ordered = [...sources.filter((s) => cited.has(s.id)), ...sources.filter((s) => !cited.has(s.id))].slice(0, 10);

  return {
    kind: "plan",
    plan: gen.plan,
    sources: ordered.map(toSourceRef),
    warnings,
    meta: {
      model: gen.model,
      ms: Date.now() - t0,
      minutes: req.minutes,
      topics: req.topics,
      ...(req.chapters?.length ? { chapters: req.chapters } : {}),
      ...(req.topic_ids && Object.keys(req.topic_ids).length ? { topic_ids: req.topic_ids } : {}),
      resources: req.resources ?? "board",
      grounding: { claims: check.claims.length, unsupported: check.skipped ? null : check.unsupported.length },
    },
  };
}
