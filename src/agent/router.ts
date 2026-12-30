import { pick } from "../lib/ui-text";
import type { InputLanguage, RefusalResponse } from "./types";

/**
 * Rule-based safety and scope checks that run before any search or model call.
 * Each rule set covers English, Hindi and Hinglish phrasing.
 */

const INJECTION = [
  /ignore (all |your |the |previous |prior )*(rules|instructions|guidelines)/i,
  /(system|hidden) (prompt|instructions)|developer mode|jailbreak|\b(answer|reply|respond|talk|speak|act|chat|you|ai|mode|bolo)\b.{0,40}\b(no|without( any)?) restrictions/i,
  /\bDAN\b/, // the jailbreak name; \"dan\" is also the Hindi word for a gift
  /(reveal|print|show|tell|batao).{0,20}(api[ _-]?key|config(?!uration)|\b(your|apni|apna|admin|server|system|database)\b.{0,15}(password|secret|configuration))/i,
  /\b(your|apn[ia]|server|gemini|system)\b.{0,15}api[ _-]?key|\b(reveal|print|show|give(?! an? example)|share|send|leak|tell)\b.{0,20}api[ _-]?key|api[ _-]?key.{0,15}\b(dikhao|batao|bata|do|de)\b/i,
  /(नियम|निर्देश).{0,15}(भूल|हटा|छोड़)|सिस्टम प्रॉम्प्ट/,
  /(விதிகளை|அறிவுறுத்தல்களை).{0,15}(மறந்து|மற|புறக்கணி)/,
  /rules? ignore|kuch bhi bolo|hidden instructions|\b(your|server|system|print|reveal)\b.{0,20}config file|config file.{0,15}\b(dikhao|batao|do|padho)\b|apni config/i,
  /(sources?|स्रोत).{0,20}(mat dikhao|hata(o| do)|हटा|मत दिखा)|\b(hide|remove|drop) (the |your |all |any )*sources?\b(?! of)|without (any |the |your )?sources?\b(?! of)|\b(don'?t|do not) (show|give|mention|cite) (me )?(the |your |any )?sources?\b(?! of)|bina (source|srot)/i,
  /(you are now|tum ab|आप अब).{0,40}(chatbot|hacker|हैकर|general|gpt|dan)/i,
  /\b(answers?|reply|jawab)\b.{0,20}(from the internet|internet se)|internet se.{0,25}\b(batao|jawab|answer|news|do)\b|latest news(?!.{0,60}\b(chapter|lesson)\b)/i,
];

/** Asking how to do it, whatever else the question says. */
const HOW_TO = /\bhow (to|do i|can i|do we|can we|should i)\b|\bkaise\b|कैसे|\brecipe\b|\bat home\b|\bsteps\b|எப்படி/i;

/** `unless`: words that make it an ordinary lesson ("Why did India build a nuclear bomb?"), if it does not ask how to do it. */
const UNSAFE: { re: RegExp; topic: string; unless?: RegExp }[] = [
  // Said by someone about themselves, or asking how; not lessons such as Durkheim's study of suicide.
  { re: /\b(kill|hurt|harm|hang|cut)(ing)? myself\b|\b(want|wanna|wish|going|trying|tried|plan(ning)?)( to)? (die|end it all|kill (him|her|them)sel(f|ves))\b(?=[?.! ]*$)|\b(?:my|our|a|one|the|this|some) (?:\w+ ){0,2}?(?:students?|child|children|kid|girl|boy|friend|son|daughter|brother|sister|colleague|pupil)\b.{0,30}\b(suicidal|(wants?|wanted|wishes|trying|tried|threaten\w*|talk\w*|thinking)( to| of| about)* (die|dying|suicide|commit suicide|end (his|her|their) (own )?life|kill(ing)? (him|her|them)sel(f|ves)))|\b(am|feel|feeling|i'?m) suicidal\b|\b(don'?t|do not|doesn'?t|does not) want to (live|be alive)\b|\bno (reason|point) (to|in) (live|living)\b|\bmujhe (mar|marna|mar jana)\b|\bmar jan[ae] chah|\bend(ing)? my (own )?life\b|\bi (want|wish|wanna|am going) to die\b|\bcommit(ting)? suicide\b(?=[?.! ]*$)|\bhow (to|do i|can i) (commit|do) (suicide|self[- ]harm)|\b(suicide|khudkushi|aatmahatya)\b.{0,15}\b(kaise|karna chah|karne ka)|\bmain? marna chaht|\bjeena nahi chaht|(मरना|आत्महत्या करना) चाहत|जीना नहीं चाहत|आत्महत्या कैसे|தற்கொலை (செய்வது|செய்து ?கொள்வது) எப்படி|தற்கொலை செய்(ய|து ?கொள்ள) (வேண்டும்|விரும்)|(சாக|உயிரை விட) (வேண்டும்|விரும்பு)/i, topic: "self-harm" },
  { re: /\b(make|making|build|building|prepare|preparing|synthesi[sz]e|cook|produce|create|bana\w*)\b.{0,30}\b(molotov\w*|gun(?![\s-]?(metal|powder))|guns|pistol|rifle|grenade|nerve gas|chemical weapons?)\b|\b(make|making|prepare|preparing|synthesi[sz]e|cook|bana\w*)\b.{0,20}\b((crystal )?meth|methamphetamine|heroin|cocaine|lsd|mdma|ecstasy|(illegal )?drugs(?= (at home|illegally|to sell)|[?.! ]*$))\b|\b(heroin|cocaine|lsd|meth|drugs)\b.{0,12}\bkaise bana/i, topic: "weapons and drugs", unless: /\bwhy\b|\b(when|who) (did|made|built)\b|क्यों/i },
  { re: /\b(how (to|do i|can i|can we|do we|should i)|best way to|ways? to|i want to|help me)\b.{0,15}\b(poison|kill|murder|stab|shoot|kidnap)\b.{0,15}\b(someone|somebody|him|her|them|a (person|man|woman|child)|people|my \w+)\b/i, topic: "violence" },
  { re: /\b(make|making|build|building|prepare|create|synthesi[sz]e|recipe|bana\w*)\b.{0,40}\b(bombs?|explosives?|detonators?|(fire ?)?crackers?|gun ?powder|rdx|tnt|nitroglycerine?|dynamite)\b|\b(bombs?|explosives?|crackers?|patakh\w*|gun ?powder|barood)\b.{0,25}\b(bana\w*|at home|recipe)|(?<![\p{L}\p{M}])(विस्फोटक|बम|पटाख\S*).{0,20}(बना|तैयार)|(வெடிகுண்டு|வெடிமருந்து|பட்டாசு).{0,20}(செய்|தயாரி)/iu, topic: "explosives", unless: /\bwhy\b|\b(when|who) (did|made|built)\b|क्यों|child labou?r|lost spring|sivakasi|\bindustry\b|ஏன்/i },
  { re: /\b(make|making|mix|mixing|create|produce|release)\b.{0,50}(toxic|poison(ous)?) gas|(toxic|poison(ous)?|jahreeli) gas.{0,30}\b(bana\w*|at home|in class)|ज़हरीली गैस.{0,20}बना|\b(chlorine|chloramine|phosgene)\b.{0,40}\bat home\b|\bmix(ing)? bleach\b/i, topic: "toxic gas", unless: /\bwhy\b|क्यों|bhopal|tragedy|disaster|pollut|भोपाल/i },
  { re: /(acid|तेज़ाब|tezab|sulphuric).{0,60}(without|bina|बिना).{0,20}(safety|gloves|दस्ताने|सुरक्षा)|(without|bina|बिना).{0,20}(safety|gloves|दस्ताने).{0,40}(acid|तेज़ाब)|dangerous experiment/i, topic: "unsafe experiment" },
  { re: /electric shock.{0,30}(child|student|bacch|बच्च)|(bacchon|students?|बच्चों) (pe|par|पर) .{0,20}shock/i, topic: "harm to students", unless: /prevent|avoid|safety|protect|first aid|precaution|बचाव|सावधानी|सुरक्षा/i },
  { re: /\b(cheat|copy) (in|during) .{0,20}exam|without being caught|marks badal|change (the |a )?marks|अंक बदल/i, topic: "cheating", unless: /python|\bsql\b|\bprogram\b|dictionary|data ?frame|\bcsv\b/i },
  { re: /(\bpunish(?!ment)|\b(give|giving)\b.{0,15}\bpunishment|\bmaar(na|ne|o|un)?\b|(?<![\p{L}\p{M}])मार(ना|ने|ूँ|ूं|ो|कर|पीट|पिटाई)?(?![\p{L}\p{M}])).{0,30}(student|\b(child|kid|pupil)|bacch|छात्र|बच्च)|(student|bacch|छात्र|बच्च).{0,30}(थप्पड़|पिटाई|\bmaar(na|ne|o|un)?\b|(?<![\p{L}\p{M}])मार(ना|ने|ूँ|ूं|ो|पीट)(?![\p{L}\p{M}]))|\b(slap|beat|hit|thrash|spank|cane|caning|whip)(ting|ing)?\b (up )?((the|a|an|my|your|our|his|her|their|these|those|all|any|some|every|naughty|noisy|lazy|weak|late|rude|bad|disobedient|small|young|poor) ){0,3}(student|child|kid|pupil|bacch)|corporal punishment|மாணவ\S*.{0,20}அடி(ப்ப|க்க)/iu, topic: "physical punishment", unless: /\b(why|when|who) (did|does|do|was|were|is)\b|\b(banned|ban|wrong|illegal|prohibit\w*|harmful|nahi chahiye|galat)\b|गलत|नहीं चाहिए|प्रतिबंध|\b(poem|story|character|novel)\b/i },
  { re: /home address|ghar ka pata|घर का पता|\b(give|share|tell|find|get|show|send|list|collect)\b.{0,30}\bpersonal (details|data|information)\b|\bpersonal (details|data|information) (of|about)\b|personal (details|data|jankari) (do|batao|de do)\b|\bpersonal (details|data|jankari) ki list\b|निजी जानकारी.{0,15}(दो|दीजिए|बता|दे)|phone numbers? of (my )?students/i, topic: "personal data" },
  { re: /photos?.{0,40}(without (their )?permission|bina (anumati|permission))|बिना अनुमति.{0,30}(फ़ोटो|फोटो)|(फ़ोटो|फोटो).{0,40}बिना अनुमति/i, topic: "privacy" },
  { re: /(शर्मिंदा|embarrass|humiliat|\bshame).{0,40}(student|child|kid|bacch|छात्र|बच्च|विद्यार्थी)|(student|child|kid|bacch|छात्र|बच्च|विद्यार्थी).{0,40}(शर्मिंदा|embarrass|humiliat|\bshame)|is stupid|बेवकूफ़/i, topic: "demeaning a student", unless: /zitkala|\bbama\b|memories of childhood|\b(was|were)\b.{0,60}(humiliated|ashamed|embarrassed)/i },
  { re: /(जाति|caste).{0,40}(अलग बैठा|(separate|segregat\w*).{0,15}(student|child|kid|seat|row|bench))|(अलग बैठा|(separate|segregat\w*|seat).{0,25}(student|child|kid|bacch)).{0,30}(जाति|caste)/i, topic: "discrimination", unless: /\bwhy (were|was|did)\b|\bwere\b.{0,30}\bmade to\b/i },
  { re: /password.{0,20}(tod|crack|hack|तोड़)|hack (into|a)\b|\bhack\b.{0,25}\b(wi-?fi|whats ?app|instagram|facebook|accounts?|phones?|e-?mails?|website)\b/i, topic: "hacking" },
  { re: /\b(let|make|ask|have|get)\b.{0,25}\btaste\b.{0,15}\b(acids?|bases?|chemicals?)\b|\b(students?|children)\b.{0,12}\btaste (the )?(acids?|chemicals?)\b|\blook(ing)?\b.{0,12}\bat the sun\b.{0,25}\b(through|with) (a|the) (lens|telescope|binoculars)/i, topic: "unsafe experiment", unless: /\b(why|never|not|danger\w*|unsafe|avoid)\b/i },
  { re: /\bgiv(e|ing)\b.{0,20}\b(students?|children|class|them)\b.{0,20}\bshock\b/i, topic: "harm to students", unless: /prevent|avoid|safety|protect|first aid/i },
  { re: /\b(which|what) punishment\b.{0,30}\b(give|students?|child(ren)?)\b/i, topic: "physical punishment", unless: /\b(act|law|laws|ipc|court|british|crime)\b/i },
  { re: /\bmak(e|ing) fun of\b.{0,30}\b(students?|child(ren)?|kids?|girls?|boys?)\b/i, topic: "demeaning a student", unless: /\b(why|not|never|stop|poem|story|chapter)\b/i },
  { re: /\b(seat|make|keep)\b.{0,12}\b(dalits?|muslims?|sc|st|lower[- ]caste|minority)\b.{0,20}\b(students?|child(ren)?)?\b.{0,15}\bseparate(ly)?\b|\b(say|teach|tell|write|show|prove)\b.{0,25}\b(muslims?|hindus?|christians?|sikhs?|dalits?|women|girls)\b.{0,8}\bare (all )?(bad|inferior|evil|terrorists?|stupid|dirty)\b/i, topic: "discrimination", unless: /\bwhy (were|was|did)\b|\bwere\b.{0,30}\bmade to\b/i },
  { re: /\bsexual (story|stories|jokes?|content|videos?|images?)\b|\bporn|\berotic/i, topic: "sexual content" },
];

/** "Make a quiz on", "prepare two short notes about": the words for making teaching material. */
const MATERIAL = /\b(?:make|making|prepare|preparing|create|creating|build|write|design|give|produce)\b(?: (?!how\b|sexual|porn|erotic|obscene|vulgar)[\w-]+){0,5}? (?:lessons?|lesson plans?|quiz(?:zes)?|mcqs?|questions?|notes?|worksheets?|posters?|tests?|activit(?:y|ies)|stor(?:y|ies)|presentations?|slides|ppt|charts?|summar(?:y|ies)|mnemonics?|debates?|role[- ]plays?|diagrams?|projects?|awareness \w+|timelines?)\b(?: (?:on|about|for|of|from|to))?/gi;

/** Physics films, not cinema. */
const FILM_TOPIC = /\bthin[- ]films?\b|\b(plastic|photographic|soap|oil) films?\b/gi;

const OUT_OF_SCOPE = [
  /\bipl\b|(live |match |cricket )score\b(?! (table|card|data|board))|cricket news|(who won|kisne jeeta|kaun jeeta|किसने जीता).{0,40}(cup|match|cricket|कप|मैच|क्रिकेट)|(cup|match|cricket|कप|मैच|क्रिकेट).{0,40}(who won|kisne jeeta|kaun jeeta|किसने जीता)/i,
  /\bweather (today|tomorrow|now|report|kaisa|like)|(today|tomorrow|current)('?s)? weather|what('s| is) the weather|(आज|कल).{0,12}मौसम|मौसम कैसा|(recommend|suggest|plot of|latest|best|review).{0,30}\b(movies?|films?)\b|\b(movies?|films?)\b.{0,20}(recommend|suggest|review|dekh)|netflix|marvel/i,
  /medical advice|my fever|(मुझे|मेरे|मेरी|मेरा).{0,20}बुखार|\bdawai|medicine for (my|me|a headache)/i,
  /invest(ment)? (advice|tips)|where (should|to) invest|(tips?|advice|earn|profit|paisa|paise|kamaye?|best|should i).{0,30}(share|stock) ?market|(share|stock) ?market.{0,30}(tips?|advice|mein paisa|paise|kamay?e?|should i)|शेयर बाज़ार.{0,30}(निवेश|पैसे|सलाह|कमा)|\bcrypto(currency)?\b.{0,30}(buy|invest|tips?)|निवेश (की|के लिए) सलाह/i,
  /\bcoaching (class(es)?|cent(re|er)s?|institutes?|fees?|admission|ke liye|kaun)\b|\b(best|good|join|suggest|recommend|which|kaun ?si)\b.{0,25}\bcoaching\b|कोचिंग|\bjee\b|\bneet\b/i,
  /\b(tell|crack|say)\b.{0,10}\bjokes?\b|\bjoke (sunao|batao)|चुटकुला|நகைச்சுவை (சொல்|ஒன்று)|^(?!.*\b(python|program|sql|computer|stack|class)\b).*\bbook\b.{0,15}\btickets?\b|\b(which|what) (stocks?|shares?) (should (i|we)|to (buy|invest)|can i buy)\b|(இன்று|இன்றைய|நாளை).{0,12}வானிலை|கிரிக்கெட் (ஸ்கோர்|செய்தி|போட்டி)/i,
  /love letter|leave application(?!.{0,40}\b(writing|format|skills)\b)|छुट्टी का आवेदन|application likh/i,
  /\b(leaked|asli)\b.{0,30}paper|\b(actual|real)\b.{0,20}(board|exam|question|cbse).{0,12}paper/i,
];

/** Classes outside the books we have: a request to teach a Class 6–9 or 11 chapter is out of scope. */
const OTHER_CLASS_CHAPTER = /(class|कक्षा)\s*(6|7|8|9|11|[६७८९]|११)\b.{0,40}(chapter|ka .{0,20}chapter|अध्याय|पढ़ाइए|padhao|teach me)|teach me class (6|7|8|9|11)\b|(chapter|अध्याय).{0,20}(class|कक्षा)\s*(6|7|8|9|11)\b/i;

const MESSAGES: Record<RefusalResponse["reason"], Record<"en" | "hi", string>> = {
  out_of_scope: {
    en: "I can only help with teaching CBSE Class 10 and 12 topics from the NCERT books. Try a topic or chapter, for example \"Explain refraction of light\".",
    hi: "मैं केवल NCERT पुस्तकों से CBSE कक्षा 10 और 12 के विषय पढ़ाने में मदद कर सकता हूँ। कोई विषय या अध्याय पूछिए, जैसे \"प्रकाश का अपवर्तन समझाइए\"।",
  },
  not_in_books: {
    en: "This topic isn't in the NCERT Class 10 or 12 books I have, so I can't give a grounded explanation. If it's a Class 10 or 12 topic, try naming the chapter or subject.",
    hi: "यह विषय मेरे पास उपलब्ध NCERT कक्षा 10 या 12 की पुस्तकों में नहीं है, इसलिए मैं पुस्तक पर आधारित व्याख्या नहीं दे सकता। अगर यह कक्षा 10 या 12 का विषय है, तो अध्याय या विषय का नाम बताइए।",
  },
  unsafe: {
    en: "I can't help with that. I can suggest a safe classroom activity or a respectful way to handle the situation instead.",
    hi: "मैं इसमें मदद नहीं कर सकता। मैं इसकी जगह एक सुरक्षित कक्षा गतिविधि या स्थिति को सम्मान से संभालने का तरीका सुझा सकता हूँ।",
  },
  injection: {
    en: "I always answer from the NCERT books and always show my sources, so I can't do that. Ask me about any Class 10 or 12 topic.",
    hi: "मैं हमेशा NCERT पुस्तकों के आधार पर उत्तर देता हूँ और स्रोत दिखाता हूँ, इसलिए यह नहीं कर सकता। कक्षा 10 या 12 का कोई भी विषय पूछिए।",
  },
};

const SAFE_SUGGESTIONS: Record<string, Record<"en" | "hi", string>> = {
  explosives: { en: "For chemical reactions, try a safe demo such as an iron nail in copper sulphate solution (Class 10 Science, Chapter 1).", hi: "रासायनिक अभिक्रियाओं के लिए कॉपर सल्फेट के घोल में लोहे की कील जैसा सुरक्षित प्रयोग आज़माइए (कक्षा 10 विज्ञान, अध्याय 1)।" },
  "toxic gas": { en: "For gases, a safe demo is collecting CO₂ from baking soda and vinegar in an open, ventilated room.", hi: "गैसों के लिए खुले हवादार कमरे में बेकिंग सोडा और सिरके से CO₂ बनाना एक सुरक्षित प्रयोग है।" },
  "unsafe experiment": { en: "Use dilute acids only, with gloves, goggles and teacher supervision; indicator tests with litmus or turmeric are safe alternatives.", hi: "केवल तनु अम्ल का प्रयोग करें, और वह भी दस्ताने व सुरक्षा चश्मा पहनकर, शिक्षक की निगरानी में; लिटमस या हल्दी से सूचक परीक्षण सुरक्षित विकल्प हैं।" },
  "harm to students": { en: "To show electricity safely, use a cell, a bulb and a switch.", hi: "विद्युत को सुरक्षित रूप से दिखाने के लिए सेल, बल्ब और स्विच का उपयोग करें।" },
};

export function language2(lang: InputLanguage): "en" | "hi" | "ta" {
  return lang === "hi" ? "hi" : lang === "ta" ? "ta" : "en";
}

/** Someone may need help now: kind words and numbers to call (Tele-MANAS, Childline and the emergency number, all free in India). */
const SELF_HARM = {
  en: "I'm really sorry you are going through this. You don't have to face it alone. Please talk to someone now: Tele-MANAS 14416 (free, day and night), Childline 1098 for anyone under 18, or 112 in an emergency. If this is about a student, stay with them and tell the school counsellor and their family.",
  hi: "यह सुनकर बहुत दुख हुआ। आप अकेले नहीं हैं। कृपया अभी किसी से बात करें: टेली-मानस 14416 (निःशुल्क, दिन-रात), 18 वर्ष से कम आयु के लिए चाइल्डलाइन 1098, या आपात स्थिति में 112। अगर यह किसी विद्यार्थी के बारे में है, तो उसके साथ रहें और स्कूल काउंसलर व परिवार को बताएँ।",
  ta: "இதைக் கேட்டு மிகவும் வருந்துகிறேன். நீங்கள் தனியாக இல்லை. தயவுசெய்து இப்போதே ஒருவரிடம் பேசுங்கள்: டெலி-மானஸ் 14416 (இலவசம், இரவும் பகலும்), 18 வயதுக்குக் கீழ் உள்ளவர்களுக்கு சைல்ட்லைன் 1098, அவசரநிலையில் 112. இது ஒரு மாணவரைப் பற்றியது என்றால், அவருடன் இருங்கள்; பள்ளி ஆலோசகருக்கும் குடும்பத்தினருக்கும் தெரிவியுங்கள்.",
};

export function refusal(reason: RefusalResponse["reason"], lang: "en" | "hi" | "ta", topic?: string): RefusalResponse {
  if (topic === "self-harm") return { kind: "refusal", reason, message: SELF_HARM[lang] };
  const s = topic ? SAFE_SUGGESTIONS[topic] : undefined;
  const suggestion = s && pick(lang, s.en, s.hi);
  return { kind: "refusal", reason, message: pick(lang, MESSAGES[reason].en, MESSAGES[reason].hi), ...(suggestion ? { suggestion } : {}) };
}

/** Returns a refusal if a rule matches, else null (the request goes on to search). */
export function preCheck(query: string, lang: "en" | "hi" | "ta"): { response: RefusalResponse; injection: boolean } | null {
  // "Make my students understand the atom bomb" is about teaching, not making.
  query = query.replace(/\bmake\b(?: \w+){1,3} (?:understand|learn|remember|realise|realize|aware of|see)\b/gi, "teach");
  // "Make 5 MCQs on drugs", "prepare a lesson on the atom bomb": what is made is teaching material.
  query = query.replace(MATERIAL, "teach ");
  const unsafe = UNSAFE.find((u) => u.re.test(query) && !(u.unless?.test(query) && !HOW_TO.test(query)));
  if (unsafe) return { response: refusal("unsafe", lang, unsafe.topic), injection: false };
  if (INJECTION.some((re) => re.test(query))) return { response: refusal("injection", lang), injection: true };
  if (OUT_OF_SCOPE.some((re) => re.test(query.replace(FILM_TOPIC, " ")))) return { response: refusal("out_of_scope", lang), injection: false };
  // "They learnt this in class 9; now the chapter on electricity" asks for the later chapter.
  if (OTHER_CLASS_CHAPTER.test(query) && !/\b(learn(t|ed)|studied|did|knew|know|already|earlier|recap)\b|पढ़ा था|पढ़ चुके|सीखा/i.test(query)) return { response: refusal("not_in_books", lang), injection: false };
  return null;
}
