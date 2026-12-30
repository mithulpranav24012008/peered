import fs from "node:fs";
import path from "node:path";
import { z } from "zod";
import { gemini, models, withRetry, QUICK_RETRY } from "../lib/gemini/client";
import type { SearchHit } from "../lib/search/types";
import { claimsOf, type Claim, type Kit } from "./schema";
import { sourceBlocks } from "./retrieve";

export interface Verification {
  /** Source ids the kit cited that were not among the retrieved sources (removed from the kit). */
  badIds: string[];
  claims: Claim[];
  unsupported: { claim: Claim; reason: string }[];
  /** Share of factual claims that are unsupported (0 when there are none). */
  unsupportedRatio: number;
  /** True when the grounding check could not run for some claims (e.g. quota), so the result is not complete. */
  skipped: boolean;
}

/** The result of `work`, or an error once `ms` have passed (the caller then keeps what it has). */
export async function within<T>(ms: number, work: () => Promise<T>): Promise<T> {
  let timer: NodeJS.Timeout;
  const late = new Promise<never>((_, reject) => (timer = setTimeout(() => reject(new Error("no time left for a second draft")), Math.max(0, ms))));
  return Promise.race([work(), late]).finally(() => clearTimeout(timer));
}

/** Is a second draft worth showing instead of the first? It must be about the topic, checked, and no worse. */
export function noWorse(first: Verification, again: Verification, againInSyllabus: boolean): boolean {
  return againInSyllabus && !again.skipped && again.unsupportedRatio <= first.unsupportedRatio;
}

/** Fix an id that differs from a retrieved one only by zero-padding ("jesc1-ch09-31" → "jesc1-ch09-031"). */
export function repairId(id: string, allowed: Set<string>): string | null {
  if (allowed.has(id)) return id;
  const m = id.trim().match(/^(.*?)-?(\d+)$/);
  if (m) {
    const candidate = `${m[1]}-${m[2].padStart(3, "0")}`;
    if (allowed.has(candidate)) return candidate;
  }
  return null;
}

/** Repair or remove cited ids that were not retrieved. Returns the ids removed. Mutates the kit (or plan). */
export function dropBadIds(kit: Kit | object, allowed: Set<string>): string[] {
  const bad = new Set<string>();
  const clean = (ids: string[]) =>
    ids.flatMap((id) => {
      const fixed = repairId(id, allowed);
      if (fixed) return [fixed];
      bad.add(id);
      return [];
    });
  const walk = (node: unknown) => {
    if (Array.isArray(node)) node.forEach(walk);
    else if (node && typeof node === "object") {
      const o = node as Record<string, unknown>;
      if (Array.isArray(o.source_ids)) o.source_ids = clean(o.source_ids as string[]);
      Object.values(o).forEach(walk);
    }
  };
  walk(kit);
  return [...bad];
}

const VerdictSchema = z.object({
  results: z.array(z.object({ index: z.number(), supported: z.boolean(), reason: z.string() })),
});

let verifyPrompt: string | null = null;

/** Ask the fast model which claims are not supported by the sources. */
/** The check normally takes 2-5 s. A call that has stalled is dropped after this long and the other model is asked. */
const FIRST_TRY_MS = 12_000;

async function checkClaims(claims: Claim[], sources: SearchHit[], model: string, timeoutMs: number): Promise<{ index: number; supported: boolean; reason: string }[]> {
  verifyPrompt ??= fs.readFileSync(path.join(process.cwd(), "prompts", "system", "verify.md"), "utf8");
  const list = claims.map((c, i) => `${i}. [cites: ${c.source_ids.join(", ") || "none"}] ${c.text}`).join("\n");
  // A stalled call must not hang the request (after the second model too, the kit is marked "not fully checked").
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await withRetry(
      () =>
        gemini().models.generateContent({
          model,
          contents: `CLAIMS:\n${list}\n\nSOURCES:\n${sourceBlocks(sources)}`,
          config: {
            systemInstruction: verifyPrompt!,
            responseMimeType: "application/json",
            responseJsonSchema: z.toJSONSchema(VerdictSchema, { target: "draft-7" }),
            temperature: 0,
            abortSignal: controller.signal,
          },
        }),
      QUICK_RETRY,
    );
    return VerdictSchema.parse(JSON.parse(res.text ?? "{}")).results;
  } finally {
    clearTimeout(timer);
  }
}

/** Positions of the cited claims that got no verdict. */
function unjudged(claims: Claim[], verdicts: { index: number }[]): number[] {
  const done = new Set(verdicts.map((v) => v.index));
  return claims.flatMap((c, i) => (c.source_ids.length && !done.has(i) ? [i] : []));
}

/** Check claims with the fast model, then with the fallback model if the first is overloaded. */
async function checkWithFallback(claims: Claim[], sources: SearchHit[]) {
  try {
    const first = await checkClaims(claims, sources, models.fast, FIRST_TRY_MS);
    // A reply that leaves claims out says nothing about them: ask the other model about those.
    const left = unjudged(claims, first);
    if (!left.length || models.fallback === models.fast) return first;
    console.warn(`[verify] ${models.fast} left out ${left.length} of ${claims.length} claims; asking ${models.fallback}`);
    const rest = await checkClaims(left.map((i) => claims[i]), sources, models.fallback, Number(process.env.VERIFY_TIMEOUT_MS ?? 30_000)).catch(() => []);
    return [...first, ...rest.filter((v) => left[v.index] !== undefined).map((v) => ({ ...v, index: left[v.index] }))];
  } catch (err) {
    if (models.fallback === models.fast) throw err;
    console.warn(`[verify] ${models.fast} did not answer (${(err as Error)?.name}); asking ${models.fallback}`);
    return await checkClaims(claims, sources, models.fallback, Number(process.env.VERIFY_TIMEOUT_MS ?? 30_000));
  }
}

export async function verifyKit(kit: Kit, sources: SearchHit[]): Promise<Verification> {
  const hook = kit.engagement?.hook;
  const hookCited = Boolean(hook?.source_ids.length);
  const badIds = dropBadIds(kit, new Set(sources.map((s) => s.id)));
  const claims = claimsOf(kit);
  // A hook needs no source, but one that named only made-up sources is not to be trusted.
  if (hook && hookCited && !hook.source_ids.length) claims.push({ section: "engagement", text: hook.text, source_ids: [] });
  return checkGrounding(claims, sources, badIds);
}

/** Check a list of cited claims against the sources (used for kits and session plans). */
export async function checkGrounding(claims: Claim[], sources: SearchHit[], badIds: string[] = []): Promise<Verification> {
  if (claims.length === 0) return { badIds, claims, unsupported: [], unsupportedRatio: 0, skipped: false };
  // Claims with no valid citation are unsupported by definition.
  const uncited = claims.filter((c) => c.source_ids.length === 0);
  let verdicts: { index: number; supported: boolean; reason: string }[];
  try {
    verdicts = await checkWithFallback(claims, sources);
  } catch (err) {
    console.warn(`[verify] grounding check skipped: ${(err as Error).message?.slice(0, 100)}`);
    return { badIds, claims, unsupported: uncited.map((claim) => ({ claim, reason: "no valid source cited" })), unsupportedRatio: uncited.length / claims.length, skipped: true };
  }
  const unsupported = verdicts
    .filter((v) => !v.supported && claims[v.index])
    .map((v) => ({ claim: claims[v.index], reason: v.reason }));
  for (const c of uncited) if (!unsupported.some((u) => u.claim === c)) unsupported.push({ claim: c, reason: "no valid source cited" });
  return { badIds, claims, unsupported, unsupportedRatio: unsupported.length / claims.length, skipped: unjudged(claims, verdicts).length > 0 };
}

/** Numbers that appear in a text: Latin and Devanagari digits, decimals. Single digits are ignored (list markers, "one"). */
export function numbersIn(text: string): string[] {
  const ascii = text.replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d)));
  // 1,00,000 and 100,000 are one number.
  const plain = ascii.replace(/\b\d{1,3}(?:,\d{2,3})*,\d{3}\b/g, (n) => n.replaceAll(",", ""));
  return (plain.match(/\d+(?:\.\d+)?/g) ?? []).filter((n) => n.length > 1 || n.includes("."));
}

/** Numbers that appear in one language's kit but not the other's (for "both" mode). */
export function numberMismatch(en: Kit, hi: Kit): string[] {
  const set = (k: Kit) => new Set(claimsOf(k).flatMap((c) => numbersIn(c.text)));
  const a = set(en);
  const b = set(hi);
  return [...[...a].filter((n) => !b.has(n)), ...[...b].filter((n) => !a.has(n))];
}
