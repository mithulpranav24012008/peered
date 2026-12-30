import { devanagariShare } from "../lib/text/tokens";
import { tamilShare } from "../lib/lang";
import { parseHints, type QueryHints } from "../lib/search/hints";
import { queryTerms } from "../lib/search/query-terms";
import type { FollowUp, InputLanguage, Intent } from "./types";

/** Roman-script words that only appear in Hindi, used to tell Hinglish from English. */
const HINGLISH_MARKERS =
  /\b(kya|kyu|kyun|kaise|kab|kahan|kaun|kise|hai|hain|hota|hoti|hote|batao|bataiye|samjhao|samjha|karo|karna|karwaun|kijiye|dijiye|nikalo|mein|ka|ki|ke|ko|aur|bhi|wala|wali|wale|yaad|kahani|matlab|bacchon|baccho|isko|kitna|kitni|tarika|tareeka|do na|lagi|lage)\b/i;

export function detectLanguage(query: string): InputLanguage {
  if (devanagariShare(query) > 0.4) return "hi";
  if (tamilShare(query) > 0.4) return "ta";
  return HINGLISH_MARKERS.test(query) ? "hinglish" : "en";
}

/**
 * Words about the lesson rather than the topic ("make it interesting", "students get bored", "ध्यान भटक जाता है").
 * Every kit has a hook section anyway; this only keeps such words out of the meaning-based search.
 * Avoids subject words like "focus" (optics) and "Hooke".
 */
export const CRAFT_WORDS = /\bhooks?\b|\bhooked\b|engag(e|ing)|interesting|\bbor(ed|ing)\b|distract|attention|curiosity|curious|dhyan|ध्यान (भटक|खींच|बनाए|लगा)|रोचक|रुचि|मज़ेदार|मजेदार|\bmazedar\b|\bdilchasp|दिलचस्प/i;

/** Order matters: the first matching pattern wins, so more specific intents come first. */
const INTENT_PATTERNS: [Intent, RegExp][] = [
  ["lesson_plan", /lesson plan|\bplan\b.{0,30}\blesson|\blesson\b.{0,12}\bplan|पाठ योजना|\b(\d+|one|two|three|four|single|double|ek|class|teaching|full|minutes?)[- ]periods?\b|\bperiods? (plan|ke liye|mein)\b|\b(in|for) (a|one|the|this) period\b|कालांश|பாடத் ?திட்ட/i],
  ["summary", /summar|सारांश|\boverview\b|சுருக்கம்|தொகுப்புரை/i],
  ["exam", /\bquestions?\b|\bmcqs?\b|\bquiz(zes)?\b|\bworksheets?\b|बहुविकल्पीय|क्विज़|பலவுள்|\bexam\b|\bboard (exam|ke liye|paper)\b|\bmarks?\b|case[- ]based|प्रश्न|अंक के|\bpyq\b|வினா(?!டி)|மதிப்பெண்|தேர்வுக்/i],
  ["mnemonic", /mnemonic|yaad|याद|\btrick\b|स्मृति सूत्र|memory aid|நினைவுக் ?குறிப்பு|நினைவில் (வை|கொள்)/i],
  ["story", /\bstor(y|ies)\b|kahani|कहानी|analogy|उपमा|(?<![\p{L}\p{M}])கதை(?=\s|யாக|யை|$|[.?!])/iu],
  ["activity", /\bactivit(y|ies)\b|गतिविधि|role[- ]play|debate|वाद-विवाद|demonstrat|வகுப்புச் செயல்பாடு|செயல்பாடு (ஒன்று|தா|சொல்)|ஒரு செயல்பாடு/i],
  ["diagram", /diagram|\bdraw\b|चित्र|ray diagram|\bmap\b|मानचित्र|labell?ed|வரைபட|படம் வரை/i],
  ["links", /\blinks?\b|\bconnect(ed|ion|ions)?\b|\brelat(e|es|ed|ion|ions|ionship|ionships)\b|संबंध|जोड़|தொடர்புபடுத்/i],
  ["compare", /\bdifferences?\b|\bdiffers?\b|\bdifferent from\b|\b(is|are)\b.{1,60}\bdifferent\s*[?.]?$|\bdifferentiate\b.{1,60}\b(and|from|between)\b|\bcompar(e|ed|ison|ing)\b|\bvs\.?\b|versus|(?<![\p{L}\p{M}])(अंतर|अन्तर)(?![\p{L}\p{M}])|\bfark\b|तुलना|வேறுபா(டு|ட்)|ஒப்பிடு/iu],
  ["numerical", /\b(find|calculate|compute)\b|ज्ञात (कीजिए|करें)|nikalo|\bvalues? of\b(?=.{0,30}(\d|(?<![\p{L}'’])[b-z](?!\p{L})|\b(sin|cos|tan|log|pi)\b))|[=]|\d+(?:\.\d+)?\s*(?:Ω|ohm|cm|mm|km|m|kg|g|s|v|a|w|j|n|d|°|%|rs|₹|सेमी|मीटर|मी|किग्रा|वोल्ट|ऐम्पियर|एम्पियर|ओम|वाट|डाइऑप्टर)(?![A-Za-z\u0900-\u097F])|கணக்கிடு|மதிப்பைக் காண்/iu],
  ["example", /example|udaharan|उदाहरण|எடுத்துக்காட்டு|உதாரண/i],
  ["process", /\bsteps?\b|\bprocess\b|procedure|प्रक्रिया|चरण|படிநிலை|செயல்முறை/i],
  ["definition", /\bmeaning\b|\bdefine\b|\bwhat (is|are|does)\b|kya (hai|hota|hoti)|क्या (है|होता)|किसे कहते|(?<![\p{L}\p{M}])अर्थ(?![\p{L}\p{M}])|\bterm\b|अभिप्राय|என்றால் என்ன|வரையறு/iu],
];

/** Names of things in the books that contain a request word: "potential difference" does not ask for a comparison. */
const TOPIC_PHRASES =
  /\b(class|grade|section)\s*\d+\s*-?\s*[a-f]\b|\b[123]\s?-?d\b(?=[ -](geometry|transition|shapes?|figures?|view|block|series|space|orbitals?|elements?|arrays?|structures?|printing))|\b(1[4-9]|20)\d0s\b|\boptical activity\b|\btime periods?\b|\b(potential|common|path|phase|temperature|pressure) differences?\b|\bdifferential (equations?|calculus)\b|\bdifferentiab(le|ility)\b|\b(relations? and functions?|areas? related to circles?|(public|external|international|foreign|industrial|labour) relations|relational (database|data ?model|algebra)s?|relationships? between (the )?(zeroes|roots) and (the )?coefficients|connective tissues?|connecting wires?)\b|\b(re)?activity series\b|\b(economic|primary|secondary|tertiary|quaternary|human|business|physical) (and \w+ )?activit(y|ies)\b|\bmap projections?\b|अंतर्राष्ट्रीय संबंध|अंतरराष्ट्रीय संबंध|संबंध (एवं|और|तथा) फलन|चरित्र[- ]?चित्रण|विभवांतर/gi;

/** The kind of material asked for. `names` are chapter names; the words inside them are not part of the request. */
export function detectIntent(query: string, names: string[] = []): Intent {
  let q = query.normalize("NFC").replace(TOPIC_PHRASES, " ");
  const low = () => q.toLowerCase();
  for (const n of names) {
    const at = low().indexOf(n.toLowerCase());
    if (at >= 0) q = `${q.slice(0, at)} ${q.slice(at + n.length)}`;
  }
  for (const [intent, re] of INTENT_PATTERNS) if (re.test(q)) return intent;
  return "explain";
}

const FOLLOWUP_PATTERNS: [Exclude<FollowUp, null>, RegExp][] = [
  ["language", /\b(translate|convert)\b.{0,15}\b(hindi|english|tamil)\b|\b(hindi|english|tamil) (version|one|translation)\b|\b(in|into) (hindi|english|tamil)\b|(hindi|english|tamil) (mein|me)\b|हिंदी में|हिन्दी में|अंग्रेज़ी में|अंग्रेजी में|तमिल में|தமிழில்|ஆங்கிலத்தில்|இந்தியில்(?= (தா|சொல்|எழுது|கொடு))/i],
  ["simpler", /simpler|make it simple|easier|aasan|asaan|आसान|सरल (भाषा|शब्द|बना|कर)|saral|weak students|कमज़ोर|எளிமையாக்கு|எளிதாக்கு|இன்னும் எளி/i],
  ["another", /another|one more|\b(\d+|some|a few) more\b|\bmore (questions|examples|stories|activities|mnemonics)\b|ek aur|एक और|aur ek|இன்னொரு|மற்றொரு/i],
  ["shorter", /shorten|shorter|bullet points|short mein|छोटा|சுருக்கமாக்கு|இன்னும் சுருக்க/i],
  ["add", /^\s*(add|also add|include)\b|जोड़िए|add karo|bhi add|bhi do\b/i],
];

/** "Explain photosynthesis in Hindi", "हिंदी में समझाइए": the language the teacher names for the material. Not "in Tamil Nadu". */
const NAMED_LANGUAGE: ["en" | "hi" | "ta", RegExp][] = [
  ["hi", /\b(translate|convert)\b.{0,15}\bhindi\b|\bhindi (version|one|translation)\b|\b(in|into) hindi(?=\s*([.,;:?!]|$|please|for|with|and|also))|\bhindi (mein|me)\b|(हिंदी|हिन्दी) (भाषा )?में|(இந்தியில்|ஹிந்தியில்)(?= (தா|சொல்|எழுது|கொடு|விளக்கு))/i],
  ["ta", /\b(translate|convert)\b.{0,15}\btamil\b|\btamil (version|one|translation)\b|\b(in|into) tamil(?=\s*([.,;:?!]|$|please|for|with|and|also))|\btamil (mein|me)\b|तमिल में|தமிழில்/i],
  ["en", /\b(translate|convert)\b.{0,15}\benglish\b|\benglish (version|one|translation)\b|\b(in|into) english(?=\s*([.,;:?!]|$|please|for|with|and|also))|\benglish (mein|me)\b|(अंग्रेज़ी|अंग्रेजी|इंग्लिश) में|ஆங்கிலத்தில்/i],
];
export function namedLanguage(query: string): "en" | "hi" | "ta" | null {
  const q = query.normalize("NFC");
  return NAMED_LANGUAGE.find(([, re]) => re.test(q))?.[0] ?? null;
}

/** The request without the words that name the language, so "Hindi" is not looked for in the books. */
export function withoutLanguage(query: string): string {
  return NAMED_LANGUAGE.reduce((q, [, re]) => q.replace(re, " "), query.normalize("NFC")).replace(/\s+/g, " ").trim();
}

/** Words that say how to change or write material, not what it is about. */
const ABOUT_THE_KIT =
  /^(simpler|easier|please|bit|little|much|further|karo|karein|dena|easy|harder|shorter|shorten|longer|bullets?|points?|version|language|translate|convert|way|manner|again|now|same|include|add|another|new|different|stories|activities|mnemonics|mcqs?|quiz|worksheet|diagrams?|weak|slow|terms?|kids?|hindi|english|tamil|aasan|asaan|saral|bhasha|do na|one|ek|aur|isko|ise|isme|it|आसान|भाषा|सरल|कमज़ोर|कमजोर|करो|करें|दें|देना|बनाओ|बनाएँ|लिखो|और|थोड़ा|हिंदी|हिन्दी|अंग्रेज़ी|अंग्रेजी|तमिल|इसे|इसको|छोटा|छोटी|जोड़िए|दो|बनाओ|दें|தமிழில்|ஆங்கிலத்தில்|இந்தியில்|இன்னும்|இதை|இன்னொரு|மற்றொரு|எளிமையாக்கு|எளிதாக்கு|எளிமையாக|எளிய|சுருக்கமாக்கு|சுருக்கமாக|சொல்லுங்கள்|விளக்குங்கள்|விளக்குக|தாருங்கள்|தா|சொல்|கதை|பற்றி|எடுத்துக்காட்டு|செயல்பாடு|வினா|வினாக்கள்|\d+)$/i;

/** Does a request that reads like a follow-up ("… in Hindi", "सरल भाषा में …") name a topic of its own? */
export function namesTopic(query: string): boolean {
  return queryTerms(query.normalize("NFC")).some((t) => !ABOUT_THE_KIT.test(t));
}

/** A follow-up refers to the earlier kit and has little topic of its own. */
export function detectFollowUp(input: string): FollowUp {
  const query = input.normalize("NFC");
  const short = queryTerms(query).length <= 4 || /^\s*\[/.test(query);
  if (!short) return null;
  for (const [kind, re] of FOLLOWUP_PATTERNS) if (re.test(query)) return kind;
  if (/^\s*(aur|और|more|and)\b/i.test(query) && queryTerms(query).length <= 2) return "add";
  return null;
}

/** Class the teacher says the material is for ("for Class 6", "कक्षा 7 के लिए"), even outside 10 and 12. */
export function requestedClass(query: string): number | null {
  const m = query.match(/(?:\bclass|कक्षा|வகுப்பு)\s*(\d{1,2}|[०-९]{1,2})(?![\d०-९])/i);
  if (!m) return null;
  const n = Number(m[1].replace(/[०-९]/g, (d) => String("०१२३४५६७८९".indexOf(d))));
  return n >= 1 && n <= 12 ? n : null;
}

export interface Understanding {
  language: InputLanguage;
  intent: Intent;
  followUp: FollowUp;
  hints: QueryHints;
  terms: string[];
  requestedClass: number | null;
}

export function understand(query: string, chapterNames: string[] = []): Understanding {
  return {
    language: detectLanguage(query),
    intent: detectIntent(query, chapterNames),
    followUp: detectFollowUp(query),
    hints: parseHints(query),
    terms: queryTerms(query),
    requestedClass: requestedClass(query),
  };
}
