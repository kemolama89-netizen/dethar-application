# Memorization methods: sources (Phase 2, 2026-12-04)

`src/data/hifzMethods.ts` holds the three methods offered in «الحفظ والمراجعة».

## «الحصون الخمسة»: verified from the author's own document
- **Document:** «الحصون الخمسة في حفظ القرآن الكريم: طريقة سهلة ميسرة وتطبيق منظم لقاعدة نبوية في حفظ القرآن بإتقان في زمن يسير، وهي صالحة للتدريس والممارسة في دور تحفيظ القرآن».
  - Cover: «فكرة وإعداد: د/ سعيد أبو العلا أحمد حمزة»; signed «خادم القرآن الكريم د/ سعيد أبو العلا حمزة».
  - A 10-page PDF. Its metadata gives 2010-07-13 as the creation date. The running header is «أسرار وإبداعات في حفظ القرآن الكريم».
- **URL:** https://files.quranpedia.net/attachments/documents/BOOK_21057_1.pdf, listed at https://quranpedia.net/book/21057. That page names the publisher of the full book as «دار التوحيد للتراث».
- **How it was read:** page by page from rendered images on 2026-12-04. The PDF's extracted text layer reverses word order and digits, so it was not trusted.
- **Supported directly by the source,** with PDF page numbers:
  - The five fortresses, their order, and the concentric-circle figure (p. 3).
  - Fortress 1, «القراءة المستمرة والاستماع المنهجي (التحضير الشهري)»: up to 2 juz' a day, no more than 40 minutes, and listening of at least one hizb a day (p. 3).
  - Fortress 2, «التحضير», which the author calls «أقوى حصن لقلعة الحفظ». It has three stages: weekly (p. 3), nightly, and just before memorizing (p. 4).
  - Fortress 3, «مراجعة البعيد (طريقة الأنابيب)»: pages beyond the 20 adjacent pages, reviewed once a week, filling up to two juz' a day (p. 4).
  - Fortress 4, «مراجعة القريب»: the 20 adjacent pages, reviewed daily, taking about 20 minutes. Review is read at «الحدر» pace (pp. 4–5).
  - Fortress 5, «الحفظ الجديد»: the example is one page in 15 minutes (p. 5).
  - How the parts relate (p. 4), and example days of 109–165 minutes (pp. 5–9).
- **Deliberately left out:**
  - The hadith the author cites (hadiths are in the religious-audit scope).
  - The «٢٧ ركنا» of memorization, which are explained in another book.
  - The recommended reciter.
- **Re-checked on 2026-12-05,** before Phase 4A. The same PDF was downloaded again (10 pages; PDF creation date 2010-07-13), and pp. 1, 3, 4 and 5 were rendered with PyMuPDF and read as images:
  - **Near review, confirmed.** «الحصن الرابع: مراجعة القريب: ويتمثل في مراجعة الـ ٢٠ صفحة الملاصقة لصفحة الحفظ الجديد يوميا» (p. 4).
    - It builds up gradually: one page today, then two, until 20 pages a day, about a juz'.
    - It takes «حوالى ٢٠ دقيقة» if kept up daily (pp. 4–5).
  - **Far review, confirmed: weekly, in "pipes".** «الحصن الثالث: مراجعة البعيد (طريقة الأنابيب)»: the memorized pages beyond the 20 adjacent ones, «بواقع مرة واحدة أسبوعيا» (p. 4).
    - The author's example: 5 such pages are reviewed on Saturday. With about 7 more pages a week (for someone memorizing a page a day), Saturday reaches 12 pages, and so on.
    - Once Saturday reaches 40 pages (2 juz'), Sunday's pipe starts filling, until every day of the week holds 2 juz' of far review (40 minutes).
  - **Not in the source:** the author does not say what happens beyond 7 full pipes (280 pages), nor what to do when the user's time is shorter than his amounts.
- **DITHAR's adaptations, not the author's** (each labelled on screen):
  - **New memorization amount:** taken from the user's time and capacity («مقدار مكيّف من دِثار» when it is not one page).
  - **Near window when time is short:** shortened and labelled.
  - **The near window's exact pages:** the 20 pages most recently entered, then nearest to the new memorization, because the app has no single "current page".
  - **Far review (since Phase 6, 2026-12-06, the author's pipes are the default):** Saturday filled to 40 pages, then Sunday, and so on, at the author's 1 minute a page. DITHAR's additions, each labelled on screen as DITHAR's:
    - an optional even spread over the 7 days (`ffEvenSpread`);
    - past 7 full pipes (over 280 pages, where the source is silent), the pipes continue past Friday, so the cycle is longer than a week, at most 40 pages a day;
    - a longer cycle the user accepts when their time is short, split evenly over it;
    - trimming a day's pipe to the time left after near review, least recently revised first.
  - **Optional daily recall checks** (D11, 0–3 a day) and **«صلاتك من محفوظك»** are DITHAR additions in every method, not part of the author's method.
  - **Continuous reading:** what the time leaves, up to the author's 40 pages (labelled when fewer).
  - **The weak-passage queue** (Phase 4A, 2026-12-05): its 15% share of the day, the entry rule (2 difficult results in 14 days, or «يحتاج مراجعة»; since Phase 6 test and recitation difficulties count too) and the exit rule (2 successful revisions in a row) are entirely DITHAR's. The source has no such element. It is labelled «من إضافة دِثار، وليست من طريقة الحصون الخمسة», and it comes after the author's near, far and preparation work.
  - **Time estimates** per page and **the coverage bookmark** (display only under this method) are DITHAR's.

## Kuwait Ministry of Awqaf method: not found, so dropped
Searched on 2026-12-04:
- awqaf.gov.kw;
- quran.awqaf.gov.kw: «حصاد الأخبار», «إصدارات», «مشروع خاتم القرآن الكريم», «الختمة الرمضانية»;
- douralquran.awqaf.gov.kw;
- general web searches in Arabic and English.

No official publication describing a revision method was found. The closest items:
- The Islamic Studies department's «جدول ختم القرآن في اسبوع», a reading khatma split by prayer. It is not a review method.
- Guidance letters for teachers and supervisors, which are not a method.

At the user's direction, DITHAR's «منهج المراجعة المتوازنة» replaces it. Nothing is attributed to the Ministry.

## «منهج المراجعة المتوازنة» and «خطة دِثار التكيفية»
Both are designed by DITHAR and labelled on screen «من تصميم دِثار». Neither is attributed to any scholar or institution.
