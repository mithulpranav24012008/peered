import { z } from "zod";
import { BLOOM_LEVELS, QUESTION_FORMATS } from "../lib/pedagogy/levels";
import type { Claim } from "./schema";
export { MAX_PER_KIND, blueprint, paperBlueprint, paperRows, totalMarks, type BlueprintRow, type PaperFormat } from "./paper";

/**
 * Homework sheets and test papers for the chapters a teacher picks.
 * Every answer states facts, so it cites the NCERT chunks it comes from and is checked like kit facts.
 */

const sourceIds = z.array(z.string()).describe('Ids of the SOURCE blocks the answer comes from, e.g. ["jesc1-ch11-004"]');
const Answer = z.object({ text: z.string().describe("The correct answer, complete enough to mark against"), source_ids: sourceIds });

export const HOMEWORK_TYPES = ["short_answer", "long_answer", "numerical", "mcq", "fill_blank", "real_life", "diagram", "activity"] as const;

export const HomeworkSchema = z.object({
  language: z.enum(["en", "hi", "ta"]),
  title: z.string(),
  in_syllabus: z.boolean(),
  instructions: z.string().describe("1-2 sentences for students: how to do it and how long it should take"),
  estimated_minutes: z.number().describe("How long an average student needs for the whole sheet"),
  questions: z
    .array(
      z.object({
        type: z.enum(HOMEWORK_TYPES),
        question: z.string(),
        options: z.array(z.string()).describe("4 options for mcq; empty otherwise"),
        level: z.enum(BLOOM_LEVELS),
        chapter: z.string().describe("Which chosen chapter it is from"),
        is_review: z.boolean().describe("true for a question that brings back an earlier idea (spaced practice)"),
        difficulty: z.enum(["easy", "medium", "challenging"]).describe("As set by the NUMBER OF QUESTIONS split"),
        answer: Answer,
      }),
    )
    .min(1),
  parent_note: z.string().describe("One sentence a parent can read: what this homework practises"),
});
export type Homework = z.infer<typeof HomeworkSchema>;

export const TestSchema = z.object({
  language: z.enum(["en", "hi", "ta"]),
  title: z.string(),
  in_syllabus: z.boolean(),
  general_instructions: z.array(z.string()).min(2),
  sections: z
    .array(
      z.object({
        name: z.string().describe("e.g. 'Section A'"),
        title: z.string().describe("e.g. 'Multiple choice questions'"),
        format: z.enum(QUESTION_FORMATS),
        questions: z
          .array(
            z.object({
              question: z.string().describe("For case_based: the short case, then the sub-questions"),
              options: z.array(z.string()).describe("4 options for mcq; the 4 standard choices for assertion_reason; empty otherwise"),
              marks: z.number(),
              difficulty: z.enum(["easy", "medium", "challenging"]).describe("As set for this section in the PAPER STRUCTURE"),
              level: z.enum(BLOOM_LEVELS),
              chapter: z.string(),
              topic: z.string().describe("The topic it is set on, copied from the PAPER STRUCTURE (e.g. '11.4 Ohm's Law'); empty if its section gave no topics"),
              answer: Answer,
              marking_points: z.array(z.string()).describe("Points to award marks for (one per mark for 2+ mark questions)"),
            }),
          )
          .min(1),
      }),
    )
    .min(1),
});
export type TestPaper = z.infer<typeof TestSchema>;

/** Answers are the factual claims to check. */
export function homeworkClaims(h: Homework): Claim[] {
  return h.questions.filter((q) => q.answer.text.trim()).map((q) => ({ section: "exam" as const, text: `${q.question} → ${q.answer.text}`, source_ids: q.answer.source_ids }));
}
export function testClaims(t: TestPaper): Claim[] {
  return t.sections.flatMap((s) => s.questions.filter((q) => q.answer.text.trim()).map((q) => ({ section: "exam" as const, text: `${q.question} → ${q.answer.text}`, source_ids: q.answer.source_ids })));
}
