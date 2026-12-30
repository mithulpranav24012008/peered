import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { TA } from "@/lib/ta-strings";
import { RUBRIC } from "@/lib/pedagogy/rubric";
import { pick, taOf } from "@/lib/ui-text";
import { t } from "@/components/i18n";

const STR = String.raw`"((?:[^"\\\n]|\\.)*)"`;

/** Every English label that has a Hindi version next to it in the components. */
function englishLabels(): Set<string> {
  const root = path.join(process.cwd(), "src");
  const found = new Set<string>();
  // about/text.ts carries its own Tamil (its type requires it).
  const files = ["components", "app", "lib/client"].flatMap((d) => readdirSync(path.join(root, d), { recursive: true, encoding: "utf8" }).map((f) => path.join(root, d, f)));
  for (const f of files.filter((n) => /\.tsx?$/.test(n) && !n.endsWith(path.join("about", "text.ts")))) {
    const s = readFileSync(f, "utf8");
    for (const m of s.matchAll(new RegExp(String.raw`\b(?:pick\([^,()]+,|[LT]\((?:ui,)?)\s*` + STR, "g"))) found.add(JSON.parse(`"${m[1]}"`));
    for (const m of s.matchAll(new RegExp(String.raw`\b(?:en|label):\s*` + STR + String.raw`\s*,\s*hi:`, "g"))) found.add(JSON.parse(`"${m[1]}"`));
  }
  return new Set([...found].filter((x) => /[A-Za-z]/.test(x) && x !== "s" && x !== "English"));
}

describe("Tamil interface", () => {
  it("has Tamil for every English/Hindi label in the components", () => {
    const missing = [...englishLabels()].filter((en) => taOf(en) === en && TA[en] === undefined);
    expect(missing).toEqual([]);
  });

  it("has Tamil for the rating questions", () => {
    expect(RUBRIC.filter((r) => TA[r.en] === undefined).map((r) => r.en)).toEqual([]);
  });

  it("fills numbers into Tamil text", () => {
    expect(pick("ta", "2 topics", "2 विषय")).toBe("2 தலைப்புகள்");
    expect(pick("ta", "Up to 4 chapters. For each one you can pick specific topics.", "")).toMatch(/^அதிகபட்சம் 4 /);
    expect(pick("hi", "Easy", "आसान")).toBe("आसान");
    expect(pick("en", "Easy", "आसान")).toBe("Easy");
    expect(t("steps", "ta")[0]).toBe("அத்தியாயத்தைத் தேடுகிறோம்");
  });
});

describe("Tamil server messages", () => {
  it("refuses and suggests in Tamil", async () => {
    const { refusal } = await import("@/agent/router");
    const r = refusal("unsafe", "ta", "harm to students");
    expect(r.message).toMatch(/உதவ முடியாது/);
    expect(r.suggestion).toMatch(/மின்கலம்/);
    expect(refusal("not_in_books", "ta").message).not.toMatch(/[A-Za-z]{6,}/);
  });
});
