// The approved Encouragement & Dhikr reminder messages (docs/DITHAR-Encouragement-Messages-v1.md,
// Version 1.1): 59 original DITHAR reflections in six categories, each in Arabic and in English,
// generated from that file word for word (a test re-reads the file and compares every message in
// both languages). They are NOT Qur'an, Hadith or any scholar's words: they are never attributed to
// anyone, and are shown with no source line. Never edit a message here without editing (and
// re-approving) the file.
//
// The Arabic interface sends the Arabic text, the English interface the English text — never one
// under the other's title (lib/encouragementReminders.ts buildEncouragementPayload).
//
//  - onlyWithoutWirdToday: message 56 («ربما فاتك ورد اليوم…») is sent only on a day with no completed
//    Morning or Evening Adhkar, so it never tells someone who completed one that they missed it.

export type EncouragementCategory = "morning" | "daytime" | "evening" | "night" | "hereafter" | "hope";

export interface EncouragementMessage {
  /** Its number in the approved file (1–59). */
  id: number;
  category: EncouragementCategory;
  /** The approved Arabic wording, exactly. */
  ar: string;
  /** The approved English version, exactly. */
  en: string;
  onlyWithoutWirdToday?: boolean;
}

export const ENCOURAGEMENT_MESSAGES: readonly EncouragementMessage[] = [
  {
    id: 1,
    category: "morning",
    ar: "بدأ يوم جديد، فاجعل ذكر الله أول ما تبدأ به يومك.",
    en: "A new day has begun — let the remembrance of Allah be the first thing you begin it with.",
  },
  {
    id: 2,
    category: "morning",
    ar: "قبل أن تأخذك مشاغل الحياة، خصص دقائق لأذكار الصباح.",
    en: "Before life's busyness carries you away, set aside a few minutes for your Morning Adhkar.",
  },
  {
    id: 3,
    category: "morning",
    ar: "كما تهتم بأن تبدأ يومك مستعدًا لكل شيء، لا تنسَ أن تبدأه بذكر الله.",
    en: "Just as you make sure to start your day ready for everything, don't forget to begin it by remembering Allah.",
  },
  {
    id: 4,
    category: "morning",
    ar: "أذكار الصباح عبادة عظيمة، فيها دعاء وثناء على الله واستعانة به، فلا تجعلها تغيب عن يومك.",
    en: "The Morning Adhkar are a great act of worship, full of supplication, praise of Allah and turning to Him for help — don't let them go missing from your day.",
  },
  {
    id: 5,
    category: "morning",
    ar: "لا تعرف ما الذي ينتظرك اليوم، فاسأل الله الحفظ والتوفيق والبركة، وحافظ على أذكار صباحك.",
    en: "You don't know what today holds, so ask Allah for protection, success and blessing, and keep up your Morning Adhkar.",
  },
  {
    id: 6,
    category: "morning",
    ar: "صباحك فرصة جديدة للطاعة، فلا تجعل أول انشغالك بالدنيا ينسيك ذكر الله.",
    en: "Your morning is a fresh chance to draw near to Allah — don't let the first worldly task make you forget to remember Him.",
  },
  {
    id: 7,
    category: "morning",
    ar: "دقائق قليلة تقضيها مع أذكار الصباح، تستحق أن تجعل لها مكانًا ثابتًا في يومك.",
    en: "The few minutes you spend with the Morning Adhkar deserve a steady place in your day.",
  },
  {
    id: 8,
    category: "morning",
    ar: "قبل أن تنشغل برسائلك ومواعيدك، هل أخذت نصيبك من ذكر الله؟",
    en: "Before your messages and appointments take over — have you had your share of remembering Allah?",
  },
  {
    id: 9,
    category: "morning",
    ar: "ابدأ صباحك بقلب يذكر الله ولسان يحمده على نعمه.",
    en: "Begin your morning with a heart that remembers Allah and a tongue that thanks Him for His blessings.",
  },
  {
    id: 10,
    category: "morning",
    ar: "كل صباح نعمة جديدة، فهل شكرت الله على أن أمهلك يومًا آخر؟",
    en: "Every morning is a new blessing. Have you thanked Allah for giving you another day?",
  },
  {
    id: 11,
    category: "morning",
    ar: "لا تجعل أذكار الصباح مجرد كلمات تقرؤها بسرعة؛ خذ وقتك وتأمل معانيها.",
    en: "Don't let the Morning Adhkar become words you rush through; take your time and reflect on their meanings.",
  },
  {
    id: 12,
    category: "morning",
    ar: "استودع الله يومك وأهلك ونفسك، وابدأ صباحك بذكره.",
    en: "Entrust your day, your family and yourself to Allah, and begin your morning by remembering Him.",
  },
  {
    id: 13,
    category: "daytime",
    ar: "عارف إن يومك مليان مسؤوليات، لكن لا تنسَ أن تجعل لسانك رطبًا بذكر الله.",
    en: "I know your day is full of responsibilities, but don't forget to keep your tongue moist with the remembrance of Allah.",
  },
  {
    id: 14,
    category: "daytime",
    ar: "بين عملك ومواعيدك وأمورك الكثيرة، خذ لحظة تعود فيها إلى ذكر ربك.",
    en: "Between your work, your appointments and everything else, take a moment to come back to remembering your Lord.",
  },
  {
    id: 15,
    category: "daytime",
    ar: "قد تنشغل طوال اليوم بما تحتاجه من الدنيا، فمتى تمنح قلبك ما يحتاجه من ذكر الله؟",
    en: "You may spend the whole day on what you need from this world — when will you give your heart what it needs from the remembrance of Allah?",
  },
  {
    id: 16,
    category: "daytime",
    ar: "مشاغل الحياة لا تنتهي، لكن دقائق الذكر لا تحتاج منك إلا أن تبدأ.",
    en: "Life's demands never end, but a few minutes of dhikr only ask that you begin.",
  },
  {
    id: 17,
    category: "daytime",
    ar: "كلما تذكرت نعمة من نعم الله، قل الحمد لله من قلبك.",
    en: "Whenever one of Allah's blessings comes to mind, say \"Alhamdulillah\" from your heart.",
  },
  {
    id: 18,
    category: "daytime",
    ar: "هل مرّت ساعات اليوم دون أن تمنح نفسك لحظة تستغفر فيها الله؟",
    en: "Have hours of the day gone by without a moment to ask Allah's forgiveness?",
  },
  {
    id: 19,
    category: "daytime",
    ar: "لا تنتظر وقت الفراغ حتى تذكر الله؛ اجعل الذكر حاضرًا وسط يومك.",
    en: "Don't wait for free time to remember Allah; let His remembrance be present in the middle of your day.",
  },
  {
    id: 20,
    category: "daytime",
    ar: "أحيانًا تحتاج أن تتوقف قليلًا، لا لترتاح من العمل فقط، بل لتتذكر الغاية التي تعيش من أجلها.",
    en: "Sometimes you need to pause for a moment — not only to rest from work, but to remember the purpose you live for.",
  },
  {
    id: 21,
    category: "daytime",
    ar: "أنت تسعى لرزقك وتبذل جهدك، فلا تنسَ ذكر من بيده الرزق والتوفيق.",
    en: "You strive for your provision and give it your best; don't forget to remember the One in whose hands provision and success lie.",
  },
  {
    id: 22,
    category: "daytime",
    ar: "ربما لا تستطيع أن تغيّر كل ما يشغلك الآن، لكنك تستطيع أن تذكر الله في هذه اللحظة.",
    en: "You may not be able to change everything that weighs on you right now, but you can remember Allah in this very moment.",
  },
  {
    id: 23,
    category: "daytime",
    ar: "لا تدع ساعات يومك تمر كلها في التفكير والسعي، اجعل بينها وقتًا لذكر الله.",
    en: "Don't let every hour of your day pass in thinking and striving; make room between them to remember Allah.",
  },
  {
    id: 24,
    category: "daytime",
    ar: "خذ دقيقة لنفسك، وقل ما تيسر من الذكر، فليس كل ما ينفع القلب يحتاج وقتًا طويلًا.",
    en: "Take a minute for yourself and say whatever dhikr comes easily — not everything that benefits the heart takes a long time.",
  },
  {
    id: 25,
    category: "evening",
    ar: "اقترب المساء، فهل جعلت لأذكار المساء نصيبًا من وقتك؟",
    en: "Evening is drawing near. Have you set aside some of your time for the Evening Adhkar?",
  },
  {
    id: 26,
    category: "evening",
    ar: "كما بدأت يومك بذكر الله، اجعل مساءك أيضًا عامرًا بذكره.",
    en: "Just as you began your day by remembering Allah, let your evening be full of His remembrance too.",
  },
  {
    id: 27,
    category: "evening",
    ar: "قبل أن تنشغل ببقية يومك، تذكر أذكار المساء.",
    en: "Before the rest of your day keeps you busy, remember the Evening Adhkar.",
  },
  {
    id: 28,
    category: "evening",
    ar: "أذكار المساء عبادة لا ينبغي أن تنساها وسط مشاغل نهاية اليوم.",
    en: "The Evening Adhkar are an act of worship that shouldn't be forgotten amid the busyness of the day's end.",
  },
  {
    id: 29,
    category: "evening",
    ar: "مع اقتراب المساء، تذكر أن تسأل الله العفو والعافية والحفظ.",
    en: "As evening approaches, remember to ask Allah for pardon, well-being and protection.",
  },
  {
    id: 30,
    category: "evening",
    ar: "يوم آخر يقترب من نهايته، فهل حمدت الله على نعمه واستحضرت فضله؟",
    en: "Another day is nearing its end. Have you praised Allah for His blessings and remembered His favour?",
  },
  {
    id: 31,
    category: "evening",
    ar: "لا تجعل التعب في نهاية اليوم يحرمك من دقائق تقضيها في ذكر الله.",
    en: "Don't let tiredness at the end of the day keep you from a few minutes spent remembering Allah.",
  },
  {
    id: 32,
    category: "evening",
    ar: "اجعل أذكار المساء موعدًا ثابتًا بينك وبين ذكر الله، مهما اختلفت مشاغل يومك.",
    en: "Make the Evening Adhkar a fixed time for remembering Allah, however busy your day turns out to be.",
  },
  {
    id: 33,
    category: "evening",
    ar: "قد لا تعرف ما الذي مررت به اليوم من نعم وألطاف، فاحمد الله على ما علمت وما لم تعلم.",
    en: "You may not know all the blessings and kindnesses you met today, so praise Allah for what you know and for what you don't.",
  },
  {
    id: 34,
    category: "evening",
    ar: "حين يهدأ ضجيج النهار، امنح قلبك فرصة ليطمئن بذكر الله.",
    en: "When the noise of the day quietens, give your heart a chance to find peace in the remembrance of Allah.",
  },
  {
    id: 35,
    category: "evening",
    ar: "أذكار المساء ليست مجرد عادة، بل عبادة نتقرب بها إلى الله ونسأله بها الخير والحفظ.",
    en: "The Evening Adhkar are more than a habit — they are worship through which we draw near to Allah and ask Him for good and for protection.",
  },
  {
    id: 36,
    category: "evening",
    ar: "لا تنهِ يومك دون أن تتذكر من أنعم عليك بكل ما تملك.",
    en: "Don't end your day without remembering the One who blessed you with all that you have.",
  },
  {
    id: 37,
    category: "night",
    ar: "قبل أن تغمض عينيك، هل ذكرت الله وشكرته على يوم مضى؟",
    en: "Before you close your eyes, have you remembered Allah and thanked Him for the day that has passed?",
  },
  {
    id: 38,
    category: "night",
    ar: "لا تعلم ماذا يحمل لك الغد، فاسأل الله الخير والتوفيق، وتوكل عليه.",
    en: "You don't know what tomorrow holds, so ask Allah for good and for success, and put your trust in Him.",
  },
  {
    id: 39,
    category: "night",
    ar: "خذ لحظات قبل النوم للاستغفار ومراجعة يومك، واسأل الله أن يتقبل منك.",
    en: "Take a few moments before sleep to seek forgiveness and look back on your day, and ask Allah to accept from you.",
  },
  {
    id: 40,
    category: "night",
    ar: "يوم من عمرك مضى ولن يعود، فاحمد الله على ما وفّقك إليه واستغفره فيما قصّرت فيه.",
    en: "A day of your life has passed and won't return. Praise Allah for the good He helped you do, and ask His forgiveness for where you fell short.",
  },
  {
    id: 41,
    category: "night",
    ar: "اجعل لسانك يذكر الله قبل أن تنشغل بالنوم والهاتف.",
    en: "Let your tongue remember Allah before sleep and your phone take over.",
  },
  {
    id: 42,
    category: "night",
    ar: "قد تنام الليلة ولا تعلم إن كنت ستدرك صباح الغد، فاختم يومك بذكر الله والعمل الصالح.",
    en: "You may sleep tonight not knowing whether you'll see tomorrow morning, so close your day with the remembrance of Allah and good deeds.",
  },
  {
    id: 43,
    category: "night",
    ar: "سامح من استطعت، وأحسن الظن بالله، ونم وقلبك متعلق بربه.",
    en: "Forgive whoever you can, think well of Allah, and sleep with your heart attached to your Lord.",
  },
  {
    id: 44,
    category: "hereafter",
    ar: "في يوم من الأيام ستنتهي كل مشاغل الدنيا، ولن يبقى معك إلا عملك. فماذا تحب أن تجد في صحيفتك؟",
    en: "One day all the busyness of this world will end, and only your deeds will remain with you. What would you love to find in your record?",
  },
  {
    id: 45,
    category: "hereafter",
    ar: "كل يوم يمر هو جزء من عمرك، وخطوة تقربك من لقاء الله. فاجعل أيامك عامرة بالطاعة.",
    en: "Every day that passes is part of your life and a step closer to meeting Allah, so fill your days with worship.",
  },
  {
    id: 46,
    category: "hereafter",
    ar: "تذكّر أن لقاء الله حق، وأن الاستعداد له يكون بالإيمان والعمل الصالح.",
    en: "Remember that meeting Allah is true, and that we prepare for it through faith and good deeds.",
  },
  {
    id: 47,
    category: "hereafter",
    ar: "تخيّل أن تجد يوم القيامة ذكرًا قلته في دقائق عابرة، وقد أثابك الله عليه. فلا تستقلّ عملًا صالحًا.",
    en: "Imagine finding, on the Day of Judgement, a dhikr you said in a passing moment, and that Allah has rewarded you for it. So never think a good deed too small.",
  },
  {
    id: 48,
    category: "hereafter",
    ar: "نحن نخطط لأيامنا القادمة، لكن هل نأخذ من وقتنا ما نستعد به ليوم نلقى فيه الله؟",
    en: "We plan for the days ahead, but do we take time to prepare for the Day we meet Allah?",
  },
  {
    id: 49,
    category: "hereafter",
    ar: "لا أحد يعرف متى ينتهي أجله، لكن كل واحد منا يستطيع أن يبدأ اليوم بعمل صالح.",
    en: "No one knows when their life will end, but each of us can begin a good deed today.",
  },
  {
    id: 50,
    category: "hereafter",
    ar: "قد تنسى ما فعلته من خير، لكن الله لا يضيع عنده عمل صالح.",
    en: "You may forget the good you have done, but with Allah no good deed is ever lost.",
  },
  {
    id: 51,
    category: "hereafter",
    ar: "ما أجمل أن يكون لك عمل صالح في الخفاء، لا يعلم به إلا الله.",
    en: "How beautiful it is to have a good deed done in private that no one knows of but Allah.",
  },
  {
    id: 52,
    category: "hereafter",
    ar: "لا تجعل الدنيا أكبر همّك، فهي دار ممر، والآخرة هي دار القرار.",
    en: "Don't let this world become your greatest concern; it is a place we pass through, and the Hereafter is the lasting home.",
  },
  {
    id: 53,
    category: "hereafter",
    ar: "حين تنشغل بجمع ما تملك، تذكر أن ما تقدمه من عمل صالح هو الذي ترجوه عند لقاء الله.",
    en: "When you're busy gathering what you own, remember that the good deeds you send ahead are what you hope for when you meet Allah.",
  },
  {
    id: 54,
    category: "hope",
    ar: "مهما قصّرت في الأيام الماضية، لا تجعل تقصير الأمس يمنعك من طاعة اليوم.",
    en: "However much you fell short in the days past, don't let yesterday's shortcomings keep you from worship today.",
  },
  {
    id: 55,
    category: "hope",
    ar: "ليس المطلوب أن تكون بلا تقصير، بل أن تعود إلى الله كلما قصّرت.",
    en: "What's asked of you isn't to be free of shortcomings, but to return to Allah every time you fall short.",
  },
  {
    id: 56,
    category: "hope",
    ar: "ربما فاتك ورد اليوم، لكن لا تدع ذلك يمنعك من ذكر الله الآن.",
    en: "You may have missed your regular adhkar today, but don't let that keep you from remembering Allah now.", onlyWithoutWirdToday: true,
  },
  {
    id: 57,
    category: "hope",
    ar: "لا تستصغر بداية صغيرة في طريق الخير؛ المهم أن تبدأ وتستمر.",
    en: "Never think little of a small beginning on the path of good; what matters is to start and to keep going.",
  },
  {
    id: 58,
    category: "hope",
    ar: "إن وجدت قلبك غافلًا، فارجع إلى ذكر الله، واستعن به على نفسك.",
    en: "If you find your heart heedless, return to the remembrance of Allah and ask Him to help you against yourself.",
  },
  {
    id: 59,
    category: "hope",
    ar: "باب التوبة مفتوح، ورحمة الله واسعة، فلا تيأس من الرجوع إليه.",
    en: "The door of repentance is open and Allah's mercy is vast, so never lose hope of returning to Him.",
  },
];
