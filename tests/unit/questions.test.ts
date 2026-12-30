import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { afterAll, describe, expect, it } from "vitest";

// Reads the real question bank: the local copy loaded by `npm run db:load`.
const local = path.join(process.cwd(), "data", "pglite");
// Work on a copy: a running preview has the original open, and two programs on one PGlite folder damage it.
const copy = fs.mkdtempSync(path.join(os.tmpdir(), "peered-questions-"));
if (fs.existsSync(path.join(local, "PG_VERSION"))) {
  fs.cpSync(local, copy, { recursive: true, mode: fs.constants.COPYFILE_FICLONE });
  fs.rmSync(path.join(copy, "postmaster.pid"), { force: true });
}
process.env.PGLITE_DIR = copy;
import { closeDb } from "@/lib/db";
import { getQuestion, searchQuestions } from "@/lib/questions/store";

afterAll(async () => {
  await closeDb();
  fs.rmSync(copy, { recursive: true, force: true });
});

describe.skipIf(!fs.existsSync(path.join(local, "PG_VERSION")))("book questions index", () => {
  it("finds exercise questions by words, only in the allowed chapters", async () => {
    const { items, total } = await searchQuestions({ q: "resistors parallel", chapters: ["jesc1:11"] });
    expect(total).toBeGreaterThan(0);
    expect(items.every((q) => q.book_code === "jesc1" && q.chapter === 11)).toBe(true);
    expect(items.some((q) => /176/.test(q.text))).toBe(true);
  });

  it("returns nothing without allowed chapters (a teacher sees only their own)", async () => {
    expect((await searchQuestions({ q: "resistors" })).total).toBe(0);
  });

  it("filters worked examples, which carry the book's solution", async () => {
    const { items } = await searchQuestions({ chapters: ["jemh1:2"], kind: "example" });
    expect(items.length).toBeGreaterThan(2);
    expect(items.every((q) => q.kind === "example" && (q.book_solution ?? "").length > 8)).toBe(true);
  });

  it("keeps the page to open and the exercise label", async () => {
    const q = await getQuestion("jesc1-11-x006");
    expect(q).toMatchObject({ kind: "exercise", exercise: "Exercises", number: "10" });
    expect(q?.page).toBeGreaterThan(1);
  });
});
