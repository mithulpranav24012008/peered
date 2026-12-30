/** The PDF's Symbol font, by character code (what is not here, such as pieces of tall brackets, becomes a space). */
const SYMBOL_FONT: Record<number, string> = {
  0x2b: "+", 0x2d: "−", 0x3d: "=", 0x3c: "<", 0x3e: ">", 0x28: "(", 0x29: ")", 0x5b: "[", 0x5d: "]", 0x2f: "/", 0x2c: ",", 0x2e: ".",
  0x44: "Δ", 0x57: "Ω", 0x53: "Σ", 0x61: "α", 0x62: "β", 0x64: "δ", 0x65: "ε", 0x66: "φ", 0x67: "γ", 0x6c: "λ", 0x6d: "μ", 0x70: "π", 0x71: "θ", 0x72: "ρ", 0x73: "σ", 0x77: "ω",
  0x5e: "⊥", 0x5c: "∴", 0x40: "≅", 0x7e: "~", 0xa3: "≤", 0xa5: "∞", 0xae: "→", 0xab: "↔", 0xb0: "°", 0xb1: "±", 0xb3: "≥", 0xb4: "×", 0xb7: "•", 0xb8: "÷", 0xb9: "≠", 0xba: "≡", 0xbb: "≈",
  0xc7: "∩", 0xc8: "∪", 0xcc: "⊂", 0xce: "∈", 0xcf: "∉", 0xd0: "∠", 0xd6: "√", 0xd7: "⋅", 0xde: "⇒", 0xdb: "⇔", 0xf2: "∫",
};

/**
 * Marks the PDF text got wrong: a symbol-font arrow read as "®", a bullet read as "¾", and a word set in small
 * capitals read as a superscript ("E^{XAMPLE}").
 */
export function cleanBookText(text: string): string {
  // Some pages have their ordinary text in a private font: whole words, each letter moved up by 0xF000 (Class 12
  // Geography, "Human Development"). In a page like that the codes are letters, not symbols.
  if ((text.match(/[\uF061-\uF07A]{4,}/g)?.length ?? 0) >= 3) text = text.replace(/[\uF020-\uF07E]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xf000));
  return text
    .replace(/[\uF000-\uF0FF]/g, (c) => SYMBOL_FONT[c.charCodeAt(0) - 0xf000] ?? " ")
    .replace(/(?:¾\s*)+®/g, "→")
    .replace(/([\s\d)}])®(?=\s)/g, "$1→")
    .replace(/(^|[\s;:])(?:¾\s+)+(?=\p{L}\S*\s)/gmu, (m, before: string, at: number, all: string) => (/^\s*of\b/.test(all.slice(at + m.length)) ? m : `${before}• `))
    .replace(/(^|\n|[.;:]\s+)(?:¾\s+)+(?=\d)/g, "$1• ")
    .replace(/(\p{Lu})\^\{([A-Z]{3,})\}/gu, "$1$2");
}
