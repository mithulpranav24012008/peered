import type { ReactNode } from "react";

const MARK = /\^\{([^}]{1,20})\}|\^\(([^()]{1,20})\)|\^([-+]?(?:\d{1,4}|[a-zA-Z]{1,4}))|_\{([^}]{1,20})\}|_\(([^()]{1,20})\)|_(\d{1,3}(?!\d)|[0-9a-zA-Z]{1,3}(?![0-9a-zA-Z_]))/g;

/**
 * Is a bare underscore here a subscript? Yes after one letter, a digit or a bracket ("a_n", ")_2"), or before a number
 * after a short word ("SO_4", "log_10"). Inside a longer name it is part of the name ("read_csv", "my_list_2").
 * (No lookbehind in the patterns: iPhones before iOS 16.4 cannot run it.)
 */
function isSubscript(before: string, sub: string): boolean {
  const word = before.match(/[A-Za-z_]*$/)![0];
  if (word.includes("_")) return false;
  return word.length <= 1 ? before !== "" : word.length <= 4 && /^\d+$/.test(sub);
}

/** Maths as written by the model ("x^2", "a_{n}", "x^{3}") shown with real superscripts and subscripts. */
export function MathText({ text }: { text: string }) {
  const out: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(MARK)) {
    const [whole, supBraced, supBracket, sup, subBraced, subBracket, sub] = m;
    const plain = sub ?? subBracket;
    if (plain !== undefined && !isSubscript(text.slice(0, m.index), plain)) continue;
    if (m.index > last) out.push(text.slice(last, m.index));
    const up = supBraced ?? supBracket ?? sup;
    out.push(up !== undefined ? <sup key={m.index}>{up}</sup> : <sub key={m.index}>{subBraced ?? plain}</sub>);
    last = m.index + whole.length;
  }
  if (last < text.length) out.push(text.slice(last));
  return <>{out}</>;
}
