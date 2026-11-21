// The first-time tour and the first-visit hints (components/OnboardingTour.tsx, FirstVisitHint.tsx).
// Interface words only: what each place is for, and how to use it — no religious claim.
export type TourStepId =
  | "welcome"
  | "prayer"
  | "switches"
  | "lamps"
  | "picks"
  | "language"
  | "adhkar"
  | "counter"
  | "dhikr"
  | "mushaf"
  | "tools"
  | "pages"
  | "verse"
  | "pageTafsir"
  | "more"
  // Steps 16–32: Prayer and Adhan
  | "pLocation"
  | "pLocationModes"
  | "pLocationSearch"
  | "pNotifyMaster"
  | "pNotifyPrayers"
  | "pNextPrayer"
  | "pAdhanModes"
  | "pAdhanVoices"
  | "pAdhanAuto"
  | "pAdhanFajr"
  | "pAdhanDelay"
  | "pWeekly"
  | "pAdhkarMaster"
  | "pAdhkarReciter"
  | "pAdhkarPause"
  | "pOccasions"
  | "pHijri"
  // Steps 33–40: Reminders and the home-screen widget
  | "rMaster"
  | "rTimed"
  | "rCategories"
  | "rSchedule"
  | "rFullScreen"
  | "rPreview"
  | "rBackground"
  | "rWidget";

export const onboardingLabels = {
  ar: {
    dialog: "جولة في دِثار",
    next: "التالي",
    back: "السابق",
    skip: "تخطي",
    finish: "إنهاء",
    step: (n: number, total: number) => `${n} / ${total}`,
    steps: {
      welcome: { title: "أهلًا بك في دِثار", body: "جولة قصيرة على أهم ما في التطبيق. يمكنك تخطيها متى شئت، وإعادتها من الإعدادات." },
      prayer: { title: "مواقيت الصلاة", body: "مواقيت يومك حسب موقعك، والصلاة القادمة مع الوقت المتبقي لها." },
      switches: { title: "التنبيهات والأذكار الصوتية", body: "«تذكير الصلاة» يُنبّهك عند دخول كل صلاة، و«الأذكار الصوتية» تشغّل أذكارك في مواعيدها. يعملان في تطبيق أندرويد." },
      lamps: { title: "قنديلا الصباح والمساء", body: "يُضاء القنديل حين تُتمّ أذكار الصباح أو المساء اليوم. المسه لتفتح الأذكار." },
      picks: { title: "مختارات اليوم", body: "دعاءٌ أو حديث أو ذكرٌ موثّق يتجدد كل يوم. اضغط «اقرأ» لتقرأه كاملًا." },
      language: { title: "اللغة", body: "بدّل واجهة التطبيق بين العربية والإنجليزية بلمسة." },
      adhkar: { title: "الأذكار", body: "هنا الأذكار المكتوبة مع عدّاد لكل ذكر، والأذكار المسموعة مع «تشغيل الكل»." },
      counter: { title: "السبحة", body: "المس العدّاد للتسبيح، ويُحفظ عدد كل ذكر وحده." },
      dhikr: { title: "اختر الذكر", body: "اسحب هذا الشريط واختر الذكر الذي تسبّح به." },
      mushaf: { title: "المصحف", body: "صفحات مصحف المدينة كما طُبعت. اسحب يمينًا أو يسارًا لتقليب الصفحات." },
      tools: { title: "أدوات القراءة", body: "المس الصفحة لإظهار الأدوات أو إخفائها: العلامة، والتكبير، والبحث، وتفسير الصفحة، والصوت، والعرض الأفقي." },
      pages: { title: "التقليب والانتقال", body: "الصفحة السابقة والتالية، والسورة السابقة والتالية. ولتنتقل إلى صفحة أو سورة أو آية، المس اسم السورة أعلى الشاشة." },
      verse: { title: "اضغط مطوّلًا على آية", body: "لتظهر أدواتها: «عرض التفسير» و«كتيّب التفسير» و«حفظ علامة» و«مشاركة»." },
      pageTafsir: { title: "تفسير الصفحة", body: "فعّله ليظهر تفسير آيات الصفحة بجانبها، ويتجدد مع كل صفحة." },
      more: { title: "المزيد في الإعدادات", body: "من «جولة داخل التطبيق» تجد مقدمة دِثار، ودليل الميزات، وإعادة هذه الجولة." },
      pLocation: { title: "موقعك الحالي", body: "منه تُحسب مواقيت الصلاة. وطريقة الحساب تُختار تلقائيًا حسب الدولة، فلا تحتاج إلى اختيار مذهب أو تعديل الدقائق." },
      pLocationModes: { title: "تلقائيًا أو يدويًا", body: "«تحديد موقعي تلقائيًا» يستخدم موقع الجهاز بعد إذنك، و«اختيار الموقع يدويًا» يتيح لك اختيار مدينتك. الجولة لا تضغط أيًّا منهما." },
      pLocationSearch: { title: "ابحث عن مدينتك", body: "اكتب اسم المدينة أو الدولة واخترها من القائمة. وإن سافرت وتغيّر موقعك، يسألك التطبيق في الرئيسية هل تريد تحديث الموقع، ولا يغيّره دون موافقتك." },
      pNotifyMaster: { title: "تنبيهات أوقات الصلاة", body: "المفتاح الرئيسي لتنبيهات الصلوات الخمس والأذان التلقائي، ومفتاح «تذكير الصلاة» في الرئيسية اختصار له. عند إيقافه تبقى اختياراتك محفوظة. تعمل التنبيهات في تطبيق أندرويد." },
      pNotifyPrayers: { title: "الصلوات", body: "اختر الصلوات التي تريد التنبيه لها، كلّ صلاة بمفتاحها." },
      pNextPrayer: { title: "إشعار الصلاة القادمة", body: "إشعار ثابت هادئ بالصلاة القادمة ووقتها والوقت المتبقي، دون صوت أو اهتزاز. في تطبيق أندرويد." },
      pAdhanModes: { title: "الأذان العادي", body: "اختر طريقة التشغيل: الأذان كاملًا أو التكبير فقط." },
      pAdhanVoices: { title: "صوت المؤذن", body: "اختر المؤذن من القائمة. «استماع» يُسمِعك الصوت قبل اختياره، و«تنزيل» يحفظه ليعمل دون اتصال." },
      pAdhanAuto: { title: "الأذان عند دخول الوقت", body: "«تشغيل الأذان عند دخول الوقت» يرفع الأذان في تطبيق أندرويد بمستوى صوت الوسائط. و«تنويع المؤذنين» يختار في كل أذان صوتًا من الأصوات التي تحددها." },
      pAdhanFajr: { title: "أذان الفجر", body: "لأذان الفجر إعداداته الخاصة: صوته، وطريقة تشغيله، ومنها «الصلاة خير من النوم» فقط." },
      pAdhanDelay: { title: "وقت الأذان حسب اليوم", body: "أخّر أذان صلاة معيّنة في أيام تختارها من الأسبوع. ولا يُرفع الأذان قبل دخول الوقت أبدًا." },
      pWeekly: { title: "الجدول الأسبوعي", body: "اختر أيام إجازتك ووقتًا واحدًا لها، فلا يبدأ قبله شيء مجدول في تلك الأيام: الأذكار الصوتية، وتنبيهات الصلاة والأذان، وتذكيرات الودجت." },
      pAdhkarMaster: { title: "الأذكار الصوتية التلقائية", body: "المفتاح الرئيسي، ومفتاح «الأذكار الصوتية» في الرئيسية اختصار له. ولكل قسم (الصباح والمساء والمتنوعة) إعداداته. وبعض الأذكار لا يتوفر تسجيلها الصوتي بعد." },
      pAdhkarReciter: { title: "قارئ الآيات القرآنية", body: "في صفحة كل قسم تختار قارئ الآيات التي في الأذكار، وتستمع إلى نموذج من كل قارئ وتنزّل تلاواته." },
      pAdhkarPause: { title: "الأذكار والأذان", body: "لا تُشغَّل الأذكار وقت الأذان ولمدة بعده. وإن قطع الأذانُ أذكار الصباح أو المساء، يعرض عليك تطبيق أندرويد استئنافها من حيث توقفت." },
      pOccasions: { title: "الجمعة والمناسبات", body: "في يوم الجمعة وبعض المناسبات مثل يوم عرفة، تُكيَّف الأذكار المتنوعة تلقائيًا لذلك اليوم ثم تعود إلى اختيارك المعتاد. ويظهر هنا ما يُطبَّق اليوم." },
      pHijri: { title: "تعديل التاريخ الهجري", body: "إن كانت بلدك تبدأ الشهر الهجري بيوم مختلف، فعدّله هنا يومًا أو يومين. ويتبعه تاريخ الرئيسية والمناسبات." },
      rMaster: { title: "التذكيرات", body: "تذكير هادئ بدعاء أو حديث أو فضل ذكر، داخل الفترة التي تختارها فقط. تعمل التذكيرات في تطبيق أندرويد." },
      rTimed: { title: "تنبيهات الأوقات", body: "حديث موثَّق المصدر في أوقات بعينها: قبل صلاة العصر، ويوم الجمعة، وتذكير بقراءة سورة الكهف، والأيام البيض. في تطبيق أندرويد." },
      rCategories: { title: "أنواع المحتوى", body: "اختر ما تتضمنه التذكيرات: أدعية، وأحاديث، وفضل الذكر، وشعر منسوب لقائله، ولطائف قرآنية." },
      rSchedule: { title: "المدة والفترة", body: "المدة بين كل تذكير والذي يليه، والفترة من اليوم التي تصل فيها التذكيرات." },
      rFullScreen: { title: "التجربة الروحية بملء الشاشة", body: "عند لمس التذكير أو الودجت يُفتح الذكر نفسه بخلفية تملأ الشاشة، مع معناه وتأمّل قصير." },
      rPreview: { title: "معاينة المحتوى", body: "المس أي نموذج لتراه بملء الشاشة كما يظهر عند فتح التذكير." },
      rBackground: { title: "الخلفية", body: "خلفية الودجت والتجربة الروحية: تلقائية تتغيّر حسب الوقت والموسم، أو خلفية ثابتة تختارها، أو صورة من معرضك." },
      rWidget: { title: "ودجت الشاشة الرئيسية", body: "في أندرويد، أضف ودجت دِثار إلى شاشة هاتفك الرئيسية: يعرض آخر تذكير على خلفيتك، ولمسه يفتح التطبيق، والقلب فيه يحفظ الذكر في المفضلة دون فتح التطبيق." },
    } as Record<TourStepId, { title: string; body: string }>,
    // The «جولة داخل التطبيق» rows are appTourLabels, below.
    // First-visit hints
    gotIt: "حسنًا",
    hintPlayAll: "«تشغيل الكل» يُسمِعك أذكار القسم متتابعة. وإن خرجت أو انقطع التشغيل، تجد هنا «متابعة» من حيث توقفت.",
    hintBasair: "في المصحف، اضغط مطوّلًا على آية ثم «عرض التفسير». وفي أعلى شاشة التفسير «صفحة اليوم» من رحلة القرآن.",
  },
  en: {
    dialog: "A tour of DITHAR",
    next: "Next",
    back: "Back",
    skip: "Skip",
    finish: "Finish",
    step: (n: number, total: number) => `${n} / ${total}`,
    steps: {
      welcome: { title: "Welcome to DITHAR", body: "A short tour of the most important parts of the app. Skip it whenever you like, and replay it from Settings." },
      prayer: { title: "Prayer times", body: "Today's prayer times for your location, and the next prayer with the time left until it." },
      switches: { title: "Notifications and audio adhkar", body: "«Prayer Reminder» notifies you as each prayer begins; «Audio Adhkar» plays your adhkar at their times. Both work in the Android app." },
      lamps: { title: "Morning and evening lamps", body: "A lamp lights up once you complete the morning or evening adhkar today. Tap it to open the adhkar." },
      picks: { title: "Today's picks", body: "A verified dua, hadith or dhikr that changes every day. Tap «Read» to see it in full." },
      language: { title: "Language", body: "Switch the app between Arabic and English with one tap." },
      adhkar: { title: "Adhkar", body: "Written adhkar with a counter for each dhikr, and audio adhkar with «Play All»." },
      counter: { title: "Tasbeeh", body: "Tap the counter to count; each dhikr keeps its own count." },
      dhikr: { title: "Choose the dhikr", body: "Swipe this row and choose the dhikr you are counting." },
      mushaf: { title: "The Mushaf", body: "The Madinah Mushaf's pages as printed. Swipe left or right to turn the pages." },
      tools: { title: "Reading tools", body: "Tap the page to show or hide the tools: bookmark, zoom, search, page Tafsir, sound and landscape." },
      pages: { title: "Turning and going to", body: "The previous and next page, and the previous and next surah. To go to a page, surah or verse, tap the surah name at the top." },
      verse: { title: "Long-press a verse", body: "To see its actions: «View Tafsir», «Tafsir booklet», «Bookmark» and «Share»." },
      pageTafsir: { title: "Page Tafsir", body: "Turn it on to see the Tafsir of the page's verses beside it, following every page." },
      more: { title: "More in Settings", body: "In «App tour» you'll find the DITHAR film, the feature guide, and this tour again." },
      pLocation: { title: "Your current location", body: "Prayer times are calculated from it. The calculation method is chosen automatically by country: no school or minute adjustments to pick." },
      pLocationModes: { title: "Automatic or manual", body: "«Detect my location automatically» uses the device location after you allow it; «Choose location manually» lets you pick your city. The tour presses neither." },
      pLocationSearch: { title: "Find your city", body: "Type a city or country and pick it from the list. If you travel and your location changes, the app asks on Home whether to update it, and never changes it without you." },
      pNotifyMaster: { title: "Prayer time notifications", body: "The main switch for the five prayers' notifications and the automatic adhan; «Prayer Reminder» on Home is a shortcut to it. Turning it off keeps your choices. Notifications work in the Android app." },
      pNotifyPrayers: { title: "Prayers", body: "Choose which prayers to be notified for, each with its own switch." },
      pNextPrayer: { title: "Next-prayer notification", body: "A quiet, persistent notification with the next prayer, its time and the time left, with no sound or vibration. In the Android app." },
      pAdhanModes: { title: "Regular adhan", body: "Choose how it plays: the full adhan or the takbeer only." },
      pAdhanVoices: { title: "The muezzin's voice", body: "Choose a muezzin from the list. «Listen» lets you hear a voice first, and «Download» keeps it for offline use." },
      pAdhanAuto: { title: "Adhan at prayer time", body: "«Play the adhan at prayer time» calls the adhan in the Android app at media volume. «Rotate muezzins» picks one of the voices you choose for each adhan." },
      pAdhanFajr: { title: "Fajr adhan", body: "The Fajr adhan has its own settings: its voice and how it plays, including the “As-salatu khayrun min an-nawm” phrase only." },
      pAdhanDelay: { title: "Adhan time by day", body: "Delay one prayer's adhan on the weekdays you choose. The adhan is never called before the prayer time." },
      pWeekly: { title: "Weekly schedule", body: "Choose your days off and one time for them: on those days nothing scheduled starts before it, including audio adhkar, prayer notifications and the adhan, and widget reminders." },
      pAdhkarMaster: { title: "Automatic Audio Adhkar", body: "The main switch; «Audio Adhkar» on Home is a shortcut to it. Each section (Morning, Evening, Miscellaneous) has its own settings. Some adhkar don't have a recording yet." },
      pAdhkarReciter: { title: "Reciter of the Qur'anic verses", body: "On each section's page, choose the reciter for the verses in the adhkar, hear a sample of each and download their recitations." },
      pAdhkarPause: { title: "Adhkar and the adhan", body: "Adhkar don't play at adhan time or for a while after it. If the adhan interrupts the morning or evening adhkar, the Android app offers to resume them where they stopped." },
      pOccasions: { title: "Friday and occasions", body: "On Fridays and some occasions such as the Day of Arafah, the Miscellaneous adhkar adapt automatically for that day, then return to your usual choice. What applies today is shown here." },
      pHijri: { title: "Hijri date adjustment", body: "If your country starts the Hijri month on a different day, adjust it here by one or two days. Home's date and the occasions follow it." },
      rMaster: { title: "Reminders", body: "A calm reminder with a dua, hadith or dhikr virtue, only within the period you choose. Reminders work in the Android app." },
      rTimed: { title: "Time-based reminders", body: "A source-checked hadith at particular times: before Asr, on Friday, a reminder to read Surah Al-Kahf, and the White Days. In the Android app." },
      rCategories: { title: "Content types", body: "Choose what reminders include: duas, hadiths, dhikr virtues, attributed poetry and Quranic Lataif." },
      rSchedule: { title: "Interval and period", body: "The time between one reminder and the next, and the part of the day reminders arrive in." },
      rFullScreen: { title: "Full-screen experience", body: "Tapping a reminder or the widget opens that same dhikr over a full-screen background, with its meaning and a short reflection." },
      rPreview: { title: "Content preview", body: "Tap any sample to see it full screen, as it appears when a reminder opens." },
      rBackground: { title: "Background", body: "The widget's and full-screen background: automatic, changing with the time of day and season, a fixed background you choose, or a photo from your gallery." },
      rWidget: { title: "Home-screen widget", body: "On Android, add the DITHAR widget to your phone's home screen: it shows the latest reminder over your background, tapping it opens the app, and its heart saves the dhikr to Favorites without opening the app." },
    } as Record<TourStepId, { title: string; body: string }>,
    gotIt: "Got it",
    hintPlayAll: "«Play All» plays this section's adhkar in sequence. If you leave or playback stops, «Resume» here continues from where you were.",
    hintBasair: "In the Mushaf, long-press a verse, then «View Tafsir». «Today's page» of the Qur'an Journey is at the top of the Tafsir screen.",
  },
};

// Settings → «جولة داخل التطبيق»: one place for everything that explains DITHAR — its film, the feature
// guide, and the tour on Home (components/AppTourView.tsx).
export const appTourLabels = {
  ar: {
    row: "جولة داخل التطبيق",
    rowHint: "مقدمة دِثار، ودليل الميزات، والجولة الإرشادية",
    title: "جولة داخل التطبيق",
    back: "رجوع",
    intro: "كل ما يعرّفك بدِثار في مكان واحد.",
    film: "شاهد مقدمة دِثار",
    filmHint: "فيلم قصير يعرض ميزات التطبيق",
    guide: "دليل الميزات",
    guideHint: "شرح مختصر لكل ميزة ومكان إعدادها",
    tour: "الجولة الإرشادية",
    tourHint: "أعد الجولة على الشاشة الرئيسية",
  },
  en: {
    row: "App tour",
    rowHint: "The DITHAR film, the feature guide and the guided tour",
    title: "App tour",
    back: "Back",
    intro: "Everything that introduces DITHAR, in one place.",
    film: "Watch the DITHAR film",
    filmHint: "A short film of the app's features",
    guide: "Feature guide",
    guideHint: "What each feature does and where to set it",
    tour: "Guided tour",
    tourHint: "Replay the tour on the Home screen",
  },
};
