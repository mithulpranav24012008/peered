/**
 * Topic names as teachers type them in Tamil or in Roman-script Hindi, with the words the books use. The books have no
 * Tamil and no Roman-script Hindi, so without this such a question is matched by its general meaning only.
 * Tamil words take endings ("ஒளிச்சேர்க்கையை"), so a Tamil entry is the unchanging start of the word; it must be long
 * enough not to start another one ("கார" starts both "bases" and "causes"). Longer names are tried first.
 */
const TAMIL: [string, string][] = [
  ["ஒளிச்சேர்க்கை", "photosynthesis"], ["ஒளி விலகல்", "refraction of light"], ["ஒளிவிலகல்", "refraction of light"], ["ஒளி எதிரொளிப்பு", "reflection of light"], ["எதிரொளிப்பு", "reflection of light"],
  ["ஓம் விதி", "Ohm's law resistance current"], ["மின்னழுத்த", "potential difference"], ["மின்தடை", "resistance resistors"], ["மின்னோட்ட", "electric current"], ["மின்காந்தத் தூண்டல்", "electromagnetic induction"], ["மின்காந்த", "electromagnetic"], ["மின்புல", "electric field"], ["மின்தேக்கி", "capacitor capacitance"], ["மின்சார", "electricity electric current"], ["காந்தப்புல", "magnetic field"],
  ["வேதிவினை", "chemical reactions"], ["வேதி வினை", "chemical reactions"], ["அமில", "acids"], ["சேர்ம", "compounds"], ["காந்தம", "magnetic"], ["காந்தத்த", "magnetic"], ["காந்தங்க", "magnetic"], ["காரங்க", "bases"], ["காரம்", "bases"], ["காரத்த", "bases"], ["உலோக", "metals"], ["கார்பன்", "carbon compounds"], ["மின்வேதி", "electrochemistry"], ["வேதி வினைவேக", "chemical kinetics rate of reaction"], ["வேதிவினை வேக", "chemical kinetics rate of reaction"], ["கரைசல்", "solutions"],
  ["மனித இனப்பெருக்க", "human reproduction"], ["இனப்பெருக்க", "reproduction"], ["மனித இதய", "human heart circulation"], ["இதய", "heart circulation"], ["மனிதக் கண்", "human eye"], ["மனித கண்", "human eye"], ["நரம்பு மண்டல", "nervous system"], ["நரம்ப", "nervous system"], ["செரிமான", "digestion nutrition"], ["சுவாச", "respiration"], ["கழிவுநீக்க", "excretion"], ["மரபியல்", "heredity genetics inheritance"], ["பரிணாம", "evolution"], ["சூழ்நிலை மண்டல", "ecosystem"], ["உணவுச் சங்கிலி", "food chain"], ["உயிரித் தொழில்நுட்ப", "biotechnology"], ["ஹார்மோன்", "hormones"],
  ["இருபடிச் சமன்பா", "quadratic equations"], ["இருபடி சமன்பா", "quadratic equations"], ["கூட்டுத் தொடர்", "arithmetic progression"], ["முக்கோணவிய", "trigonometry"], ["முக்கோண", "triangles"], ["வட்டங்க", "circles"], ["வட்டம்", "circles"], ["வட்டத்த", "circles"], ["வட்டி", "interest"], ["நிகழ்தகவு", "probability"], ["புள்ளியிய", "statistics"], ["அணிக்கோவை", "determinants"], ["அணிகள்", "matrices"], ["தொகையிட", "integrals integration"], ["வகையிட", "derivatives differentiation"], ["திசையன்", "vectors"], ["பல்லுறுப்புக்கோவை", "polynomials"],
  ["கூட்டாட்சி", "federalism"], ["அதிகாரப் பகிர்வு", "power sharing"], ["ஜனநாயக", "democracy"], ["மக்களாட்சி", "democracy"], ["தேசியவாத", "nationalism"], ["தேசிய வருமான", "national income"], ["பணவீக்க", "inflation"], ["கடன்", "credit loans"], ["உலகப் போ", "World War"], ["முதல் உலகப் போ", "First World War"], ["இரண்டாம் உலகப் போ", "Second World War"], ["உலகமயமா", "globalisation"], ["வேளாண்மை", "agriculture"], ["விவசாய", "agriculture"], ["நீர் வள", "water resources"], ["வள மேலாண்மை", "resources management"], ["தொழில் புரட்சி", "industrial revolution industrialisation"], ["தொழிற்புரட்சி", "industrial revolution industrialisation"], ["ஹரப்பா", "Harappan civilisation"], ["சிந்து சமவெளி", "Harappan civilisation"], ["அரசியலமைப்பு", "constitution"], ["நுகர்வோர்", "consumer"], ["தேவை விதி", "law of demand"],
];
/** Words that narrow a topic but are none by themselves: used only next to a topic from the list above. */
const TAMIL_WITH_TOPIC: [string, string][] = [["இந்திய", "India"], ["ஐரோப்ப", "Europe"], ["காரணங்க", "causes"], ["காரணம", "causes"], ["காரணத்த", "causes"]];
TAMIL.sort((a, b) => b[0].length - a[0].length);

/** Tamil words of the request itself ("explain", "about", "what is"), not of its topic. */
const TAMIL_FILLER = /^(விளக்க|விளக்கு|பற்றி|குறித்து|என்றால்|என்ன|மற்றும்|அதன்|அதனுடைய|அவற்றின்|ஒரு|சொல்|தா$|தாருங்கள்|எளிய|எளிமையா|எப்படி|எவ்வாறு|ஏன்|யாவை|எவை|பாடத்|பாடம்|கற்பி|உதாரண|எடுத்துக்காட்டு|வினா|கேள்வி|செயல்பாடு|கதை|வகுப்பு|மாணவர்|குறிப்பு|உருவாக்கு|தயாரி|திட்ட|சுருக்க|வேறுபா|ஒப்பிடு|வரையறு|எழுது|கொடு)/;

/** Roman-script Hindi, with the usual spellings. The English and the Devanagari name are both looked for. */
const ROMAN_HINDI: [RegExp, string][] = [
  [/\bprak(?:a+)sh (?:ka )?apa?va?rtan\b|\bapa?va?rtan\b/gi, "refraction अपवर्तन"], [/\bpra(?:k(?:a+)sh ka )?pa?ra+va?rtan\b|\bpara+va?rtan\b/gi, "reflection परावर्तन"], [/\bpraka+sh sanshleshan\b/gi, "photosynthesis प्रकाश संश्लेषण"], [/\bpraka+sh\b/gi, "light प्रकाश"],
  [/\bvidh?yut dha+ra+\b/gi, "electricity electric current circuit विद्युत"], [/\bvidh?yut\b/gi, "electricity विद्युत"], [/\bbijli\b/gi, "electricity विद्युत"], [/\bpratirodh(?:ak)?\b/gi, "resistance प्रतिरोध"], [/\bvibhava?ntar\b/gi, "potential difference विभवांतर"], [/\bchumbak(?:tv|atva|iya|iy)?(?: kshetra)?\b/gi, "magnetic field चुंबकीय क्षेत्र"], [/\bdarpan\b/gi, "mirror दर्पण"],
  [/\bma+nav jana?n\b|\bma+nav prajanan\b/gi, "human reproduction मानव जनन"], [/\b(?:pra)?janan\b/gi, "reproduction जनन"], [/\ba+nuva?nshik(?:ta+|i)?\b/gi, "heredity आनुवंशिकता"], [/\bva?nsha+gati\b/gi, "inheritance वंशागति"], [/\bvika+s? va+d\b|\bjaiv vika+s\b/gi, "evolution विकास"], [/\bpa+chan\b/gi, "digestion nutrition पाचन पोषण"], [/\bposhan\b/gi, "nutrition पोषण"], [/\bshvasan\b|\bshwasan\b/gi, "respiration श्वसन"], [/\butsarjan\b/gi, "excretion उत्सर्जन"], [/\bma+nav netra\b|\bma+nav aa?nkh\b/gi, "human eye मानव नेत्र"], [/\bma+nav hrid(?:a?y)\b|\bhrid(?:a?y)\b/gi, "heart हृदय"], [/\btantrika+ tantra\b/gi, "nervous system तंत्रिका तंत्र"], [/\bpa+ritantra\b|\bparitantra\b/gi, "ecosystem पारितंत्र"], [/\bkoshika+\b/gi, "cell कोशिका"], [/\bjaiv praudyogiki\b/gi, "biotechnology जैव प्रौद्योगिकी"],
  [/\bra+sa+ya?nik abhikriya+(?:e|en|yen)?\b/gi, "chemical reactions रासायनिक अभिक्रिया"], [/\baml (?:aur )?ksha+r(?:ak)?\b/gi, "acids bases अम्ल क्षारक"], [/\bdha+tu(?! ?(?:roop|rup))(?:en|ye)?(?: aur adha+tu(?:en|ye)?)?\b/gi, "metals non-metals धातु अधातु"], [/\blavan\b/gi, "salts लवण"], [/\bvilaya?n\b/gi, "solutions विलयन"],
  [/\bdvigha+t(?: samikaran)?\b|\bdwigha+t(?: samikaran)?\b/gi, "quadratic equations द्विघात समीकरण"], [/\bsama+ntar shreni\b|\bsama+ntar shredhi\b/gi, "arithmetic progression समांतर श्रेढ़ी"], [/\btrikonmiti\b/gi, "trigonometry त्रिकोणमिति"], [/\btribhuj\b/gi, "triangles त्रिभुज"], [/\bpra+yikta+\b/gi, "probability प्रायिकता"], [/\bsa+nkhyiki\b/gi, "statistics सांख्यिकी"], [/\bbahupad\b/gi, "polynomials बहुपद"], [/\ba+vyu+h\b/gi, "matrices आव्यूह"], [/\bsa+ranik\b/gi, "determinants सारणिक"], [/\bsama+kalan\b/gi, "integrals समाकलन"], [/\bavakalan?j?\b/gi, "derivatives अवकलन"],
  [/\bsa?nghva+d\b/gi, "federalism संघवाद"], [/\bsatta+ ki sa+jheda+ri\b/gi, "power sharing सत्ता की साझेदारी"], [/\bloktantra\b/gi, "democracy लोकतंत्र"], [/\bra+shtrava+d\b/gi, "nationalism राष्ट्रवाद"], [/\bra+shtriya a+y\b/gi, "national income राष्ट्रीय आय"], [/\bvaishvikaran\b/gi, "globalisation वैश्वीकरण"], [/\bkrishi\b/gi, "agriculture कृषि"], [/\bjal sa?nsa+dhan\b/gi, "water resources जल संसाधन"], [/\bsa?nsa+dhan\b/gi, "resources संसाधन"], [/\bsa?nvidha+n\b/gi, "constitution संविधान"], [/\baudyogikaran\b/gi, "industrialisation औद्योगीकरण"], [/\bupbhokta+\b/gi, "consumer उपभोक्ता"], [/\bmudra+ (?:aur|evam) sa+kh\b/gi, "money credit मुद्रा"], [/\bma+ng ka niyam\b/gi, "law of demand माँग का नियम"],
];

/**
 * The question in the books' words, or unchanged when no topic name is known. In a Tamil one the words of the request
 * itself are left out, and words that are not known here stay, for the search by meaning.
 */
export function inBookWords(query: string): string {
  if (/[\u0B80-\u0BFF]/.test(query)) {
    let rest = query.normalize("NFC").replace(/\s+/g, " ");
    const found: string[] = [];
    const take = ([tamil, english]: [string, string]) => {
      const word = new RegExp(`(^|[^\\u0B80-\\u0BFF])${tamil}[\\u0B80-\\u0BFF]*`, "gu");
      const next = rest.replace(word, "$1 ");
      if (next !== rest) found.push(english);
      rest = next;
    };
    TAMIL.forEach(take);
    if (!found.length) return query;
    TAMIL_WITH_TOPIC.forEach(take);
    return `${found.join(" ")} ${rest.replace(/[\u0B80-\u0BFF]+/g, (w) => (TAMIL_FILLER.test(w) ? " " : w))}`.replace(/\s+/g, " ").trim();
  }
  if (!/[a-z]/i.test(query)) return query;
  return ROMAN_HINDI.reduce((q, [re, words]) => q.replace(re, words), query);
}
