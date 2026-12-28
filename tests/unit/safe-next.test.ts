import { expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";

it("only goes to paths on this site after sign-in", () => {
  expect(safeNext("/plan?x=1")).toBe("/plan?x=1");
  for (const bad of ["https://evil.example", "//evil.example", "/\\evil.example", "", null, undefined]) expect(safeNext(bad)).toBe("/");
});
