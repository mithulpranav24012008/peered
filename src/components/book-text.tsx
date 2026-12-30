import type { ReactNode } from "react";
import { cleanBookText } from "@/lib/text/clean";

/** Inline markup from the extracted text: x^{2} → superscript, H_{2}O → subscript, **bold**. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = [];
  const re = /\^\{([^}]*)\}|_\{([^}]*)\}|\*\*([^*]+)\*\*/g;
  let last = 0;
  let m: RegExpExecArray | null;
  let k = 0;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push(text.slice(last, m.index));
    if (m[1] != null) out.push(<sup key={k++}>{m[1]}</sup>);
    else if (m[2] != null) out.push(<sub key={k++}>{m[2]}</sub>);
    else out.push(<strong key={k++}>{m[3]}</strong>);
    last = re.lastIndex;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

/** Renders a passage of book text: "## headings", bullet lines and paragraphs. */
export function BookText({ text }: { text: string }) {
  const blocks = cleanBookText(text)
    // Scanned Hindi pages kept heading marks in the middle of a line.
    .replace(/[ \t]+#{1,4}[ \t]+(?=\S)/g, "\n\n")
    .replace(/[ \t]+#{1,4}[ \t]*$/gm, "")
    // The word printed above the chapter number is not part of the text.
    .replace(/^#*\s*CHAPTER[ \t]*$/gm, "")
    // A heading always starts its own block, and one set in capitals over two lines is a single heading.
    .replace(/\n+(?=#{1,4}\s)/g, "\n\n")
    .replace(/^(#{1,4}\s+[^a-z\n]*[A-Z][^a-z\n]*)\n(?=[A-Z][A-Z ,’'()&–-]{2,}(?:\n|$))/gm, "$1 ")
    .split(/\n{2,}/)
    .map((b) => b.trim())
    .filter(Boolean);
  return (
    <>
      {blocks.map((b, i) => {
        // A heading is only the first line of a block; anything after it is a paragraph.
        const h = b.match(/^(#{1,4})\s+([^\n]*)(?:\n+([\s\S]*))?$/);
        // A one- or two-letter "heading" is a drop cap from the scanned page: join it back to its word.
        if (h && [...h[2].trim()].length <= 2 && h[3]?.trim()) {
          return <p key={i} className="my-3 whitespace-pre-line leading-relaxed">{inline(`${h[2].trim()}${h[3].trim()}`)}</p>;
        }
        if (h) {
          const level = h[1].length;
          const cls = level <= 2 ? "title-md mt-8" : "title-sm mt-6";
          const heading = level <= 2 ? <h3 className={cls}>{inline(h[2])}</h3> : <h4 className={cls}>{inline(h[2])}</h4>;
          return (
            <div key={i}>
              {heading}
              {h[3]?.trim() && <p className="my-3 whitespace-pre-line leading-relaxed">{inline(h[3].trim())}</p>}
            </div>
          );
        }
        const lines = b.split("\n");
        if (lines.every((l) => /^\s*[-•]\s+/.test(l))) {
          return (
            <ul key={i} className="my-3 list-disc space-y-1 pl-6">
              {lines.map((l, j) => <li key={j}>{inline(l.replace(/^\s*[-•]\s+/, ""))}</li>)}
            </ul>
          );
        }
        return <p key={i} className="my-3 whitespace-pre-line leading-relaxed">{inline(b)}</p>;
      })}
    </>
  );
}
