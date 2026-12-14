export const LANGUAGES = [
  { code: "hi", name: "हिन्दी", nativeName: "हिन्दी" },
  { code: "as", name: "Assamese", nativeName: "অসমীয়া" },
  { code: "bn", name: "Bengali", nativeName: "বাংলা" },
  { code: "brx", name: "Bodo", nativeName: "बर’" },
  { code: "doi", name: "Dogri", nativeName: "डोगरी" },
  { code: "gu", name: "Gujarati", nativeName: "ગુજરાતી" },
  { code: "kn", name: "Kannada", nativeName: "ಕನ್ನಡ" },
  { code: "ks", name: "Kashmiri", nativeName: "कॉशुर" },
  { code: "kok", name: "Konkani", nativeName: "कोंकणी" },
  { code: "mai", name: "Maithili", nativeName: "मैथिली" },
  { code: "ml", name: "Malayalam", nativeName: "മലയാളം" },
  { code: "mni", name: "Manipuri", nativeName: "মেইতেইলোন্" },
  { code: "mr", name: "Marathi", nativeName: "मराठी" },
  { code: "ne", name: "Nepali", nativeName: "नेपाली" },
  { code: "or", name: "Odia", nativeName: "ଓଡ଼ିଆ" },
  { code: "pa", name: "Punjabi", nativeName: "ਪੰਜਾਬੀ" },
  { code: "sa", name: "Sanskrit", nativeName: "संस्कृतम्" },
  { code: "sat", name: "Santali", nativeName: "ᱥᱟᱱᱛᱟᱲᱤ" },
  { code: "sd", name: "Sindhi", nativeName: "سنڌي" },
  { code: "ta", name: "Tamil", nativeName: "தமிழ்" },
  { code: "te", name: "Telugu", nativeName: "తెలుగు" },
  { code: "ur", name: "Urdu", nativeName: "اردو" },
  { code: "en", name: "English", nativeName: "English" }
] as const;

export type LanguageCode = typeof LANGUAGES[number]["code"];
export type TranslationKey = "chats" | "updates" | "communities" | "calls" | "signOut" | "language" | "cancel" | "group" | "namaste" | "chooseLanguage" | "refresh" | "statusExpiry" | "myStatus" | "statusPlaceholder" | "photoVideo" | "postText" | "recentUpdates" | "statusEmpty" | "mediaLimit" | "you" | "openVideo" | "createCommunity" | "discoverCommunities" | "communityDescription" | "communityName" | "optionalDescription" | "create" | "joined" | "public" | "join" | "leave" | "owner" | "members" | "post" | "noPosts" | "joinToRead" | "back" | "shareUpdate" | "communityMember" | "noCommunities" | "createAccountTitle" | "welcomeBack" | "registerHelper" | "loginHelper" | "yourName" | "emailAddress" | "passwordHint" | "createAccountButton" | "signInButton" | "existingAccount" | "newToSampark" | "setupRequired" | "setupHint" | "accountFootnote";

const translations: Record<LanguageCode, Partial<Record<TranslationKey, string>>> = {
  hi: { chats: "चैट", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भाषा", cancel: "रद्द करें", group: "ग्रुप", namaste: "नमस्ते", chooseLanguage: "भाषा चुनें", refresh: "रीफ्रेश", statusExpiry: "आपका स्टेटस 24 घंटे बाद हट जाएगा", myStatus: "मेरा स्टेटस", statusPlaceholder: "अपने संपर्कों के साथ कुछ साझा करें...", photoVideo: "＋ फोटो / वीडियो", postText: "टेक्स्ट पोस्ट करें", recentUpdates: "हाल के अपडेट", statusEmpty: "अभी कोई अपडेट नहीं है। सबसे पहले स्टेटस साझा करें।", mediaLimit: "50 MB तक फोटो/वीडियो · वीडियो 60 सेकंड तक", you: "आप", openVideo: "▶ वीडियो स्टेटस खोलें", createCommunity: "पब्लिक समुदाय बनाएँ", discoverCommunities: "समुदाय खोजें", communityDescription: "साझा रुचियों वाले लोगों से जुड़ें और चर्चा करें।", communityName: "समुदाय का नाम", optionalDescription: "विवरण (वैकल्पिक)", create: "बनाएँ", joined: "जुड़े हुए", public: "पब्लिक", join: "समुदाय से जुड़ें", leave: "समुदाय छोड़ें", owner: "समुदाय के मालिक", members: "सदस्य", post: "पोस्ट करें", noPosts: "अभी कोई पोस्ट नहीं है। बातचीत शुरू करें।", joinToRead: "पोस्ट देखने और लिखने के लिए समुदाय से जुड़ें।", back: "‹ समुदाय", shareUpdate: "सदस्यों के साथ अपडेट साझा करें…", communityMember: "समुदाय सदस्य", noCommunities: "अभी कोई सार्वजनिक समुदाय नहीं है। पहला समुदाय बनाएँ।", createAccountTitle: "अपना अकाउंट बनाएँ", welcomeBack: "वापसी पर स्वागत है", registerHelper: "महत्वपूर्ण लोगों से जुड़ना शुरू करें।", loginHelper: "अपनी बातचीत जारी रखने के लिए लॉग इन करें।", yourName: "आपका नाम", emailAddress: "ईमेल पता", passwordHint: "पासवर्ड (कम से कम 6 अक्षर)", createAccountButton: "अकाउंट बनाएँ", signInButton: "लॉग इन करें", existingAccount: "पहले से अकाउंट है? लॉग इन करें", newToSampark: "Sampark पर नए हैं? अकाउंट बनाएँ", setupRequired: "सेटअप आवश्यक", setupHint: "डेवलपर सेटअप आवश्यक: लॉगिन से पहले Supabase कॉन्फ़िगर करें।", accountFootnote: "आपके अकाउंट की जानकारी आपके कॉन्फ़िगर किए गए Supabase प्रोजेक्ट पर भेजी जाती है।" },
  as: { chats: "কথোপকথন", updates: "আপডেট", communities: "সমূহ", calls: "কল", signOut: "ছাইন আউট", language: "ভাষা", cancel: "বাতিল", group: "গোট", namaste: "নমস্কাৰ", chooseLanguage: "ভাষা বাছনি কৰক" },
  bn: { chats: "চ্যাট", updates: "আপডেট", communities: "কমিউনিটি", calls: "কল", signOut: "সাইন আউট", language: "ভাষা", cancel: "বাতিল", group: "গ্রুপ", namaste: "নমস্কার", chooseLanguage: "ভাষা বেছে নিন" },
  brx: { chats: "Chat", updates: "अपडेट", communities: "समाज", calls: "कल", signOut: "Sign out", language: "राव", cancel: "बातिल", group: "दल", namaste: "नमस्कार", chooseLanguage: "राव सायख" },
  doi: { chats: "चैट", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भाशा", cancel: "रद्द", group: "ग्रुप", namaste: "नमस्कार", chooseLanguage: "भाशा चुनो" },
  gu: { chats: "ચેટ", updates: "અપડેટ", communities: "સમુદાયો", calls: "કૉલ", signOut: "સાઇન આઉટ", language: "ભાષા", cancel: "રદ કરો", group: "જૂથ", namaste: "નમસ્તે", chooseLanguage: "ભાષા પસંદ કરો" },
  kn: { chats: "ಚಾಟ್‌ಗಳು", updates: "ಅಪ್‌ಡೇಟ್‌ಗಳು", communities: "ಸಮುದಾಯಗಳು", calls: "ಕರೆಗಳು", signOut: "ಲಾಗ್ ಔಟ್", language: "ಭಾಷೆ", cancel: "ರದ್ದುಮಾಡಿ", group: "ಗುಂಪು", namaste: "ನಮಸ್ಕಾರ", chooseLanguage: "ಭಾಷೆ ಆಯ್ಕೆಮಾಡಿ" },
  ks: { chats: "چیٹ", updates: "اپڈیٹ", communities: "کمیونٹی", calls: "کال", signOut: "لاگ آؤٹ", language: "زبان", cancel: "منسوخ", group: "گروپ", namaste: "آداب", chooseLanguage: "زبان چنٛیو" },
  kok: { chats: "गप्पा", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भास", cancel: "रद्द", group: "गट", namaste: "नमस्कार", chooseLanguage: "भास निवडात" },
  mai: { chats: "गपशप", updates: "अपडेट", communities: "समुदाय", calls: "कॉल", signOut: "लॉग आउट", language: "भाषा", cancel: "रद्द करू", group: "समूह", namaste: "प्रणाम", chooseLanguage: "भाषा चुनू" },
  ml: { chats: "ചാറ്റുകൾ", updates: "അപ്‌ഡേറ്റുകൾ", communities: "കമ്മ്യൂണിറ്റികൾ", calls: "കോളുകൾ", signOut: "സൈൻ ഔട്ട്", language: "ഭാഷ", cancel: "റദ്ദാക്കുക", group: "ഗ്രൂപ്പ്", namaste: "നമസ്കാരം", chooseLanguage: "ഭാഷ തിരഞ്ഞെടുക്കുക" },
  mni: { chats: "ꯆꯥꯠ", updates: "ꯑꯄꯗꯦꯠ", communities: "ꯀꯃꯨꯅꯤꯇꯤ", calls: "ꯀꯜ", signOut: "ꯂꯣꯒ ꯑꯥꯎꯠ", language: "ꯂꯣꯟ", cancel: "ꯀꯦꯟꯁꯦꯜ", group: "ꯒ꯭ꯔꯨꯞ", namaste: "ꯈꯨꯔꯨꯝꯖꯔꯤ", chooseLanguage: "ꯂꯣꯟ ꯈꯟꯕ" },
  mr: { chats: "चॅट्स", updates: "अपडेट्स", communities: "समुदाय", calls: "कॉल्स", signOut: "बाहेर पडा", language: "भाषा", cancel: "रद्द करा", group: "गट", namaste: "नमस्कार", chooseLanguage: "भाषा निवडा" },
  ne: { chats: "च्याट", updates: "अपडेट", communities: "समुदाय", calls: "कल", signOut: "साइन आउट", language: "भाषा", cancel: "रद्द गर्नुहोस्", group: "समूह", namaste: "नमस्कार", chooseLanguage: "भाषा छान्नुहोस्" },
  or: { chats: "ଚାଟ୍", updates: "ଅପଡେଟ୍", communities: "ସମୁଦାୟ", calls: "କଲ୍", signOut: "ସାଇନ୍ ଆଉଟ୍", language: "ଭାଷା", cancel: "ବାତିଲ୍", group: "ଗ୍ରୁପ୍", namaste: "ନମସ୍କାର", chooseLanguage: "ଭାଷା ବାଛନ୍ତୁ" },
  pa: { chats: "ਚੈਟ", updates: "ਅੱਪਡੇਟ", communities: "ਭਾਈਚਾਰੇ", calls: "ਕਾਲਾਂ", signOut: "ਸਾਈਨ ਆਉਟ", language: "ਭਾਸ਼ਾ", cancel: "ਰੱਦ ਕਰੋ", group: "ਗਰੁੱਪ", namaste: "ਸਤ ਸ੍ਰੀ ਅਕਾਲ", chooseLanguage: "ਭਾਸ਼ਾ ਚੁਣੋ" },
  sa: { chats: "सम्भाषणानि", updates: "नवीकरणानि", communities: "समुदायाः", calls: "आह्वानानि", signOut: "निर्गच्छतु", language: "भाषा", cancel: "निरस्यताम्", group: "समूहः", namaste: "नमस्ते", chooseLanguage: "भाषां चिनुत" },
  sat: { chats: "ᱜᱟᱞᱚᱪ", updates: "ᱱᱟᱶᱟ", communities: "ᱥᱚᱢᱟᱡ", calls: "ᱠᱚᱞ", signOut: "ᱚᱰᱚᱠ", language: "ᱯᱟᱹᱨᱥᱤ", cancel: "ᱵᱟᱹᱛᱤᱞ", group: "ᱜᱩᱴ", namaste: "ᱡᱚᱦᱟᱨ", chooseLanguage: "ᱯᱟᱹᱨᱥᱤ ᱵᱟᱪᱷᱟᱣ" },
  sd: { chats: "چيٽ", updates: "اپڊيٽ", communities: "برادريون", calls: "ڪالون", signOut: "سائن آئوٽ", language: "ٻولي", cancel: "رد ڪريو", group: "گروپ", namaste: "سلام", chooseLanguage: "ٻولي چونڊيو" },
  ta: { chats: "அரட்டைகள்", updates: "புதுப்பிப்புகள்", communities: "சமூகங்கள்", calls: "அழைப்புகள்", signOut: "வெளியேறு", language: "மொழி", cancel: "ரத்துசெய்", group: "குழு", namaste: "வணக்கம்", chooseLanguage: "மொழியைத் தேர்ந்தெடுக்கவும்" },
  te: { chats: "చాట్‌లు", updates: "అప్‌డేట్‌లు", communities: "కమ్యూనిటీలు", calls: "కాల్స్", signOut: "సైన్ అవుట్", language: "భాష", cancel: "రద్దు", group: "గ్రూప్", namaste: "నమస్కారం", chooseLanguage: "భాషను ఎంచుకోండి" },
  ur: { chats: "چیٹس", updates: "اپ ڈیٹس", communities: "کمیونٹیز", calls: "کالز", signOut: "سائن آؤٹ", language: "زبان", cancel: "منسوخ", group: "گروپ", namaste: "آداب", chooseLanguage: "زبان منتخب کریں" },
  en: { chats: "Chats", updates: "Updates", communities: "Communities", calls: "Calls", signOut: "Sign out", language: "Language", cancel: "Cancel", group: "Group", namaste: "Hello", chooseLanguage: "Choose a language", refresh: "Refresh", statusExpiry: "Your status disappears after 24 hours", myStatus: "My status", statusPlaceholder: "Share a thought with your contacts...", photoVideo: "＋ Photo / Video", postText: "Post text", recentUpdates: "Recent updates", statusEmpty: "No updates yet. Be the first to share a status.", mediaLimit: "Images and videos up to 50 MB · videos up to 60 seconds", you: "You", openVideo: "▶ Open video status", createCommunity: "Create a public community", discoverCommunities: "Discover communities", communityDescription: "Find people around shared interests and take part in group discussions.", communityName: "Community name", optionalDescription: "Description (optional)", create: "Create", joined: "Joined", public: "Public", join: "Join community", leave: "Leave community", owner: "Community owner", members: "members", post: "Post", noPosts: "No posts yet. Start the conversation.", joinToRead: "Join this community to read and publish posts.", back: "‹ Communities", shareUpdate: "Share an update with members…", communityMember: "Community member", noCommunities: "No public communities yet. Create the first one.", createAccountTitle: "Create your account", welcomeBack: "Welcome back", registerHelper: "Start connecting with people who matter.", loginHelper: "Sign in to continue to your conversations.", yourName: "Your name", emailAddress: "Email address", passwordHint: "Password (at least 6 characters)", createAccountButton: "Create account", signInButton: "Sign in", existingAccount: "Already have an account? Sign in", newToSampark: "New to Sampark? Create account", setupRequired: "Setup required", setupHint: "Developer setup required: configure Supabase before authentication can work.", accountFootnote: "Your account details are sent to your configured Supabase project." }
};

export function translate(language: LanguageCode, key: TranslationKey): string {
  return translations[language]?.[key] ?? translations.en[key] ?? key;
}
