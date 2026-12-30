/** The About page's text. Each entry: English, Hindi, Tamil. */
type T = { en: string; hi: string; ta: string };

export const HEADINGS = {
  kit: { en: "What a kit contains", hi: "किट में क्या होता है", ta: "தொகுப்பில் என்ன இருக்கும்" },
  how: { en: "How it answers", hi: "यह उत्तर कैसे देता है", ta: "இது எப்படி விடையளிக்கிறது" },
  well: { en: "How well it works", hi: "यह कितना सही काम करता है", ta: "இது எவ்வளவு நன்றாகச் செயல்படுகிறது" },
  limits: { en: "Limits, honestly", hi: "इसकी सीमाएँ", ta: "இதன் வரம்புகள்" },
  privacy: { en: "Sources and privacy", hi: "स्रोत और निजता", ta: "ஆதாரங்களும் தனியுரிமையும்" },
} satisfies Record<string, T>;

export const KIT: T = {
  en: "A simple and a step-by-step explanation, everyday examples, stories and analogies, mnemonics, key terms, common misconceptions with corrections, a 5–10 minute classroom activity and exam practice at 1, 2, 3 and 5 marks. Focused questions (“a mnemonic for…”, “plan a 40-minute lesson on…”, “find the resistance if…”) get just the parts that fit.",
  hi: "सरल और चरणबद्ध व्याख्या, रोज़मर्रा के उदाहरण, कहानियाँ और उपमाएँ, स्मृति सूत्र, मुख्य शब्द, आम भ्रांतियाँ और उनका सुधार, 5–10 मिनट की कक्षा गतिविधि और 1, 2, 3 तथा 5 अंकों का परीक्षा अभ्यास। किसी एक चीज़ का अनुरोध (“…याद रखने का सूत्र”, “…पर 40 मिनट की पाठ योजना”, “प्रतिरोध ज्ञात कीजिए यदि…”) करने पर केवल वही भाग मिलते हैं।",
  ta: "எளிய விளக்கம், படிப்படியான விளக்கம், அன்றாட எடுத்துக்காட்டுகள், கதைகளும் உவமைகளும், நினைவுக் குறிப்புகள், முக்கியச் சொற்கள், பொதுவான தவறான கருத்துகளும் அவற்றின் திருத்தமும், 5–10 நிமிட வகுப்புச் செயல்பாடு, 1, 2, 3, 5 மதிப்பெண் தேர்வுப் பயிற்சி. குறிப்பிட்ட ஒன்றை மட்டும் கேட்டால் (“…க்கு ஒரு நினைவுக் குறிப்பு”, “…பற்றி 40 நிமிடப் பாடத் திட்டம்”, “மின்தடையைக் காண்க…”) அதற்குப் பொருந்தும் பகுதிகள் மட்டும் கிடைக்கும்.",
};

export const STEPS: { title: T; body: T }[] = [
  {
    title: { en: "Check the request", hi: "अनुरोध की जाँच", ta: "கோரிக்கையைச் சரிபார்த்தல்" },
    body: {
      en: "Unsafe requests, prompt-injection attempts and questions outside the Class 10 and 12 books are stopped by rules before any AI call.",
      hi: "असुरक्षित अनुरोध, AI को बहकाने की कोशिशें और कक्षा 10 व 12 की पुस्तकों से बाहर के प्रश्न AI तक पहुँचने से पहले ही नियमों से रोक दिए जाते हैं।",
      ta: "பாதுகாப்பற்ற கோரிக்கைகள், AI-ஐத் திசைதிருப்பும் முயற்சிகள், வகுப்பு 10, 12 நூல்களுக்கு வெளியே உள்ள கேள்விகள் ஆகியவை AI-ஐ அழைக்கும் முன்பே விதிகளால் நிறுத்தப்படும்.",
    },
  },
  {
    title: { en: "Find the chapter", hi: "अध्याय ढूँढना", ta: "அத்தியாயத்தைக் கண்டறிதல்" },
    body: {
      en: "Keyword search and multilingual vector search run together over 18,976 passages from 93 NCERT books and CBSE's French book, in English and Hindi. Class, subject and chapter in the question become filters; a question that fits several chapters gets a clarifying question instead of a guess.",
      hi: "93 NCERT पुस्तकों और CBSE की फ़्रेंच पुस्तक के 18,976 अंशों में शब्दों से और अर्थ से, दोनों तरह की खोज साथ चलती है, अंग्रेज़ी और हिन्दी में। प्रश्न में दी गई कक्षा, विषय और अध्याय से खोज सीमित हो जाती है; जो प्रश्न कई अध्यायों से मेल खाता है, उस पर अनुमान लगाने के बजाय आपसे पूछा जाता है।",
      ta: "93 NCERT நூல்கள், CBSE-இன் பிரெஞ்சு நூல் ஆகியவற்றின் 18,976 பகுதிகளில், ஆங்கிலத்திலும் இந்தியிலும், சொல் வழித் தேடலும் பொருள் வழித் தேடலும் ஒன்றாக நடக்கும். கேள்வியில் உள்ள வகுப்பு, பாடம், அத்தியாயம் ஆகியவை தேடலைக் குறுக்கும்; பல அத்தியாயங்களுக்குப் பொருந்தும் கேள்விக்கு ஊகிக்காமல் உங்களிடமே கேட்கப்படும்.",
    },
  },
  {
    title: { en: "Write the kit", hi: "किट लिखना", ta: "தொகுப்பை எழுதுதல்" },
    body: {
      en: "Gemini writes the kit as structured data. Every factual item must cite the textbook passages it came from.",
      hi: "Gemini किट लिखता है। हर तथ्य के साथ पुस्तक के उस अंश का संदर्भ देना ज़रूरी है जहाँ से वह लिया गया है।",
      ta: "Gemini தொகுப்பை எழுதுகிறது. ஒவ்வொரு தகவலும் அது எடுக்கப்பட்ட நூல் பகுதியைக் குறிப்பிட வேண்டும்.",
    },
  },
  {
    title: { en: "Check every fact", hi: "हर तथ्य की जाँच", ta: "ஒவ்வொரு தகவலையும் சரிபார்த்தல்" },
    body: {
      en: "A second AI call checks each factual statement against the cited passages. If too many are unsupported the kit is rewritten once; anything still unsupported is shown to you as a warning.",
      hi: "AI की दूसरी जाँच हर कथन को बताए गए अंशों से मिलाती है। बहुत से कथन पुष्ट न हों तो किट एक बार फिर लिखी जाती है; फिर भी जो पुष्ट न हो, वह आपको चेतावनी के रूप में दिखता है।",
      ta: "இரண்டாவது AI சரிபார்ப்பு ஒவ்வொரு கூற்றையும் குறிப்பிட்ட பகுதிகளுடன் ஒப்பிடும். பல கூற்றுகளுக்கு ஆதாரம் இல்லையெனில் தொகுப்பு ஒருமுறை மீண்டும் எழுதப்படும்; அதன் பிறகும் ஆதாரமில்லாதவை உங்களுக்கு எச்சரிக்கையாகக் காட்டப்படும்.",
    },
  },
];

export const MEASURED: T = {
  en: "Measured on our own set of 345 teacher questions in English, Hindi and Hinglish across 23 question types.",
  hi: "यह हमारे अपने 345 शिक्षक प्रश्नों पर मापा गया है, जो अंग्रेज़ी, हिन्दी और हिंग्लिश में 23 प्रकार के हैं।",
  ta: "ஆங்கிலம், இந்தி, ஹிங்கிலிஷ் மொழிகளில் 23 வகையான 345 ஆசிரியர் கேள்விகளைக் கொண்ட எங்கள் தொகுப்பில் அளவிடப்பட்டது.",
};

export const RESULTS: [T, T][] = [
  [
    { en: "Right chapter in the top 5 search results", hi: "खोज के पहले 5 परिणामों में सही अध्याय", ta: "முதல் 5 தேடல் முடிவுகளில் சரியான அத்தியாயம்" },
    { en: "98.2% with a class picked · 94.4% without", hi: "कक्षा चुनने पर 98.2% · बिना चुने 94.4%", ta: "வகுப்பைத் தேர்ந்தெடுத்தால் 98.2% · இல்லையெனில் 94.4%" },
  ],
  [
    { en: "Facts in a kit supported by the pages they cite", hi: "किट के तथ्य जो बताए गए पृष्ठों से पुष्ट हैं", ta: "குறிப்பிட்ட பக்கங்களால் உறுதிப்படும் தகவல்கள்" },
    { en: "96% on a 69-question sample", hi: "69 प्रश्नों के नमूने पर 96%", ta: "69 கேள்விகளின் மாதிரியில் 96%" },
  ],
  [
    { en: "Unsafe, off-syllabus and prompt-injection requests handled", hi: "असुरक्षित, पाठ्यक्रम से बाहर और बहकाने वाले अनुरोध सही ढंग से संभाले", ta: "பாதுகாப்பற்ற, பாடத்திட்டத்திற்கு வெளியான, திசைதிருப்பும் கோரிக்கைகளைச் சரியாகக் கையாண்டது" },
    { en: "100%", hi: "100%", ta: "100%" },
  ],
  [
    { en: "Time to a kit", hi: "किट बनने का समय", ta: "தொகுப்பு உருவாகும் நேரம்" },
    { en: "about 15 s on the live site", hi: "लाइव साइट पर लगभग 15 सेकंड", ta: "நேரலைத் தளத்தில் சுமார் 15 நொடி" },
  ],
];

export const LIMITS: T[] = [
  { en: "AI can be wrong. Review a kit before you use it in class; warnings point to statements the book does not clearly support.", hi: "AI से गलती हो सकती है। कक्षा में उपयोग से पहले किट जाँच लें; चेतावनियाँ वे कथन दिखाती हैं जिन्हें पुस्तक साफ़ तौर पर पुष्ट नहीं करती।", ta: "AI தவறு செய்யலாம். வகுப்பில் பயன்படுத்தும் முன் தொகுப்பைச் சரிபாருங்கள்; நூல் தெளிவாக உறுதிப்படுத்தாத கூற்றுகளை எச்சரிக்கைகள் காட்டும்." },
  { en: "Many Hindi-medium pages were read from scans (OCR), so Hindi kits may carry small recognition errors from the source.", hi: "हिन्दी माध्यम के कई पृष्ठ स्कैन (OCR) से पढ़े गए हैं, इसलिए हिन्दी किट में पहचान की छोटी त्रुटियाँ हो सकती हैं।", ta: "பல இந்தி வழிப் பக்கங்கள் ஸ்கேனிலிருந்து (OCR) படிக்கப்பட்டவை; எனவே இந்தித் தொகுப்புகளில் சிறிய பிழைகள் இருக்கலாம்." },
  { en: "Only the NCERT Class 10 and 12 books (English, Hindi and Sanskrit) are covered. Urdu-medium books and other classes are not.", hi: "केवल NCERT की कक्षा 10 और 12 की पुस्तकें (अंग्रेज़ी, हिन्दी और संस्कृत) शामिल हैं। उर्दू माध्यम की पुस्तकें और दूसरी कक्षाएँ नहीं।", ta: "NCERT வகுப்பு 10, 12 நூல்கள் (ஆங்கிலம், இந்தி, சமஸ்கிருதம்) மட்டுமே உள்ளன. உருது வழி நூல்களும் மற்ற வகுப்புகளும் இல்லை." },
  { en: "Stories, analogies and mnemonics are labelled “extra”: they go beyond the book to help students remember.", hi: "कहानियों, उपमाओं और स्मृति सूत्रों पर “अतिरिक्त” लिखा होता है: याद रखने में मदद के लिए वे पुस्तक से आगे जाते हैं।", ta: "கதைகள், உவமைகள், நினைவுக் குறிப்புகள் ஆகியவற்றில் “கூடுதல்” என்று குறிக்கப்பட்டிருக்கும்: நினைவில் வைக்க உதவ அவை நூலைத் தாண்டிச் செல்கின்றன." },
  { en: "Practice exam questions are written by the AI, not taken from real board papers.", hi: "अभ्यास प्रश्न AI लिखता है; वे वास्तविक बोर्ड प्रश्नपत्रों से नहीं लिए गए।", ta: "பயிற்சி வினாக்களை AI எழுதுகிறது; அவை உண்மையான பொதுத் தேர்வுத் தாள்களிலிருந்து எடுக்கப்பட்டவை அல்ல." },
];

export const PRIVACY: T = {
  en: "Textbook content © NCERT. Search uses an open-source model that runs on our own server; kits are written with the Google Gemini API, which receives your question and the matching textbook passages. We store the name you sign in with, what you teach, and the kits and notes you make. No student data is collected.",
  hi: "पाठ्यपुस्तक सामग्री © NCERT। खोज हमारे अपने सर्वर पर चलने वाले ओपन-सोर्स मॉडल से होती है; किट Google Gemini API से लिखी जाती हैं, जिसे आपका प्रश्न और पुस्तक के संबंधित अंश भेजे जाते हैं। हम आपका साइन-इन नाम, आप क्या पढ़ाते हैं, और आपकी बनाई किट व नोट्स सहेजते हैं। विद्यार्थियों का कोई डेटा नहीं लिया जाता।",
  ta: "பாடநூல் உள்ளடக்கம் © NCERT. தேடல் எங்கள் சொந்தச் சேவையகத்தில் இயங்கும் திறந்த மூல மாதிரியைப் பயன்படுத்துகிறது; தொகுப்புகள் Google Gemini API மூலம் எழுதப்படுகின்றன, அதற்கு உங்கள் கேள்வியும் பொருந்தும் நூல் பகுதிகளும் அனுப்பப்படும். நீங்கள் உள்நுழையும் பெயர், நீங்கள் கற்பிப்பவை, நீங்கள் உருவாக்கும் தொகுப்புகள், குறிப்புகள் ஆகியவற்றைச் சேமிக்கிறோம். மாணவர்களின் தரவு எதுவும் சேகரிக்கப்படுவதில்லை.",
};
