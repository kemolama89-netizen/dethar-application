# DITHAR Hadith context audit (2026-11-27). Report only: nothing in the app was changed

**263 Hadith items in scope, all currently shown · 241 complete and understandable · 22 need more context (13 essential, 9 minor) · 0 cannot be verified**

Scope: every item that inAuditScope accepts and that RELIGIOUS_AUDIT shows. That is 104 from the hadith library, 158 enriched hadiths and the startup hadith, exported from the live data modules.

Method: each displayed text was aligned with its cited record, and the words of the source record before and after the displayed span were read for every item.
- Sources opened: hadith-api Arabic editions (fawazahmed0/hadith-api@1). Bukhari, Muslim, Tirmidhi, Abu Dawud and Ibn Majah came from the project cache downloaded on 2026-10-31. al-Nasa'i was downloaded today.
- For 6 items hadith-api has no matching record (hadith:70, 80, 111 and muslim-2700, 2733, 2759). For these I read the cached OpenITI transcriptions: Muslim JK000109, al-Mustadrak Shamela0002266 and al-Adab al-Mufrad JK000011.
- Whether an excerpt needs context is my editorial judgement, not a scholarly ruling.
- Grades: every item shows Sahih or Hasan with a named grader. For the 22 flagged items, the missing context is in the same record that carries the grade, so restoring it changes no grade, narrator or reference.
- Root cause: 21 of the 22 come from the 2026-11-07 Open Hadith Data batch (matnOnly). Its matn_ar field often moves the narration's opening (who came, what happened, even «قال») into the isnad. DITHAR shows that field with no framing.

## The example you named: «أنا»
hadith:abudawud-5187 shows only «" مَنْ هَذَا " . قُلْتُ أَنَا . قَالَ " أَنَا أَنَا " . كَأَنَّهُ كَرِهَهُ .». Abu Dawud 5187 in hadith-api reads «...عَنْ جَابِرٍ، أَنَّهُ ذَهَبَ إِلَى النَّبِيِّ صلى الله عليه وسلم فِي دَيْنِ أَبِيهِ فَدَقَقْتُ الْبَابَ فَقَالَ " مَنْ هَذَا "...». The knocking was cut off. Grade: Sahih (al-Albani; also Muhyi al-Din Abd al-Hamid and al-Arna'ut in hadith-api).
The same narration is in Sahih al-Bukhari 6250 (hadith-api): «أَتَيْتُ النَّبِيَّ صلى الله عليه وسلم فِي دَيْنٍ كَانَ عَلَى أَبِي فَدَقَقْتُ الْبَابَ فَقَالَ " مَنْ ذَا ". فَقُلْتُ أَنَا. فَقَالَ " أَنَا أَنَا ". كَأَنَّهُ كَرِهَهَا.». It is also in Muslim 2155, with «استأذنت» or «فدعوت» in place of the knocking. Two options to decide on: restore Abu Dawud's own opening verbatim, or switch the citation to Bukhari 6250. Note that Abu Dawud's wording shifts from «أنه ذهب» to «فدققت» in the source itself, so it must not be smoothed.

## Also worth knowing (no action proposed without your say)
- All 50 matnOnly items show the quote with no framing such as «عن النبي ﷺ قال». The Prophet is not named as the speaker in the text, only by the narrator in the source line. Adding the record's own connecting words verbatim would fix this.
- 34 of those items have widget previews. They show the same context-less opening.
- Understandable, though the occasion would add something: bukhari-1283 (the woman at the grave before «إنما الصبر عند الصدمة الأولى»), bukhari-6510 (the water-skin at his death) and hadith:80 (Ibn Amr consoling three poor men, Muslim 2979).
- Duplicates (not a context issue): hadith:34 is a clause of hadith:20 (both Muslim 2699), and hadith:38 is a clause of bukhari-2989.

## A. Needs more context: essential (13)

### hadith:abudawud-5187 — أبو داود 5187 — جابر بن عبد الله رضي الله عنهما — صحيح (الألباني)

**Problem:** The knock on the door (ذهب إلى النبي ﷺ في دين أبيه فدققت الباب) is dropped, so «من هذا» and «أنا أنا» have no setting.

**App text (exact):**

> " مَنْ هَذَا " . قُلْتُ أَنَا . قَالَ " أَنَا أَنَا " . كَأَنَّهُ كَرِهَهُ .

**Source record (hadith-api ara-abudawud, no. 5187, exact, chain included):**

> حَدَّثَنَا مُسَدَّدٌ، حَدَّثَنَا بِشْرٌ، عَنْ شُعْبَةَ، عَنْ مُحَمَّدِ بْنِ الْمُنْكَدِرِ، عَنْ جَابِرٍ، أَنَّهُ ذَهَبَ إِلَى النَّبِيِّ صلى الله عليه وسلم فِي دَيْنِ أَبِيهِ فَدَقَقْتُ الْبَابَ فَقَالَ " مَنْ هَذَا " . قُلْتُ أَنَا . قَالَ " أَنَا أَنَا " . كَأَنَّهُ كَرِهَهُ .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json (record 5187) · Reader: https://sunnah.com/abudawud:5187

### hadith:bukhari-2910 — البخاري 2910 — جابر بن عبد الله رضي الله عنهما — صحيح (البخاري)

**Problem:** The whole story is dropped (the expedition, the rest under the tree, the sword hung up, the Bedouin). «إن هذا» points at nobody, and it is unclear who says «من يمنعك مني».

**App text (exact):**

> " إِنَّ هَذَا اخْتَرَطَ عَلَىَّ سَيْفِي وَأَنَا نَائِمٌ، فَاسْتَيْقَظْتُ وَهْوَ فِي يَدِهِ صَلْتًا ". فَقَالَ مَنْ يَمْنَعُكَ مِنِّي فَقُلْتُ " اللَّهُ ". ثَلاَثًا وَلَمْ يُعَاقِبْهُ وَجَلَسَ.

**Source record (hadith-api ara-bukhari, no. 2910, exact, chain included):**

> حَدَّثَنَا أَبُو الْيَمَانِ، أَخْبَرَنَا شُعَيْبٌ، عَنِ الزُّهْرِيِّ، قَالَ حَدَّثَنِي سِنَانُ بْنُ أَبِي سِنَانٍ الدُّؤَلِيُّ، وَأَبُو سَلَمَةَ بْنُ عَبْدِ الرَّحْمَنِ أَنَّ جَابِرَ بْنَ عَبْدِ اللَّهِ ـ رضى الله عنهما ـ أَخْبَرَ أَنَّهُ، غَزَا مَعَ رَسُولِ اللَّهِ صلى الله عليه وسلم قِبَلَ نَجْدٍ، فَلَمَّا قَفَلَ رَسُولُ اللَّهِ صلى الله عليه وسلم قَفَلَ مَعَهُ، فَأَدْرَكَتْهُمُ الْقَائِلَةُ فِي وَادٍ كَثِيرِ الْعِضَاهِ، فَنَزَلَ رَسُولُ اللَّهِ صلى الله عليه وسلم وَتَفَرَّقَ النَّاسُ يَسْتَظِلُّونَ بِالشَّجَرِ، فَنَزَلَ رَسُولُ اللَّهِ صلى الله عليه وسلم تَحْتَ سَمُرَةٍ وَعَلَّقَ بِهَا سَيْفَهُ وَنِمْنَا نَوْمَةً، فَإِذَا رَسُولُ اللَّهِ صلى الله عليه وسلم يَدْعُونَا وَإِذَا عِنْدَهُ أَعْرَابِيٌّ فَقَالَ " إِنَّ هَذَا اخْتَرَطَ عَلَىَّ سَيْفِي وَأَنَا نَائِمٌ، فَاسْتَيْقَظْتُ وَهْوَ فِي يَدِهِ صَلْتًا ". فَقَالَ مَنْ يَمْنَعُكَ مِنِّي فَقُلْتُ " اللَّهُ ". ثَلاَثًا وَلَمْ يُعَاقِبْهُ وَجَلَسَ.

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 2910) · Reader: https://sunnah.com/bukhari:2910

### hadith:bukhari-2390 — البخاري 2390 — أبو هريرة رضي الله عنه — صحيح (البخاري)

**Problem:** Dropped: a man demanded repayment and spoke harshly, and the Companions moved against him. «دعوه» has no object.

**App text (exact):**

> " دَعُوهُ، فَإِنَّ لِصَاحِبِ الْحَقِّ مَقَالاً. وَاشْتَرُوا لَهُ بَعِيرًا، فَأَعْطُوهُ إِيَّاهُ ". وَقَالُوا لاَ نَجِدُ إِلاَّ أَفْضَلَ مِنْ سِنِّهِ. قَالَ " اشْتَرُوهُ فَأَعْطُوهُ إِيَّاهُ، فَإِنَّ خَيْرَكُمْ أَحْسَنُكُمْ قَضَاءً ".

**Source record (hadith-api ara-bukhari, no. 2390, exact, chain included):**

> حَدَّثَنَا أَبُو الْوَلِيدِ، حَدَّثَنَا شُعْبَةُ، أَخْبَرَنَا سَلَمَةُ بْنُ كُهَيْلٍ، قَالَ سَمِعْتُ أَبَا سَلَمَةَ، بِبَيْتِنَا يُحَدِّثُ عَنْ أَبِي هُرَيْرَةَ ـ رضى الله عنه ـ أَنَّ رَجُلاً، تَقَاضَى رَسُولَ اللَّهِ صلى الله عليه وسلم، فَأَغْلَظَ لَهُ، فَهَمَّ أَصْحَابُهُ، فَقَالَ " دَعُوهُ، فَإِنَّ لِصَاحِبِ الْحَقِّ مَقَالاً. وَاشْتَرُوا لَهُ بَعِيرًا، فَأَعْطُوهُ إِيَّاهُ ". وَقَالُوا لاَ نَجِدُ إِلاَّ أَفْضَلَ مِنْ سِنِّهِ. قَالَ " اشْتَرُوهُ فَأَعْطُوهُ إِيَّاهُ، فَإِنَّ خَيْرَكُمْ أَحْسَنُكُمْ قَضَاءً ".

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 2390) · Reader: https://sunnah.com/bukhari:2390

### hadith:bukhari-6777 — البخاري 6777 — أبو هريرة رضي الله عنه — صحيح (البخاري)

**Problem:** Dropped: a man who had drunk was brought. As shown, «اضربوه» is an unexplained order to beat someone, which is misleading.

**App text (exact):**

> " اضْرِبُوهُ ". قَالَ أَبُو هُرَيْرَةَ فَمِنَّا الضَّارِبُ بِيَدِهِ، وَالضَّارِبُ بِنَعْلِهِ، وَالضَّارِبُ بِثَوْبِهِ، فَلَمَّا انْصَرَفَ قَالَ بَعْضُ الْقَوْمِ أَخْزَاكَ اللَّهُ. قَالَ " لاَ تَقُولُوا هَكَذَا لاَ تُعِينُوا عَلَيْهِ الشَّيْطَانَ ".

**Source record (hadith-api ara-bukhari, no. 6777, exact, chain included):**

> حَدَّثَنَا قُتَيْبَةُ، حَدَّثَنَا أَبُو ضَمْرَةَ، أَنَسٌ عَنْ يَزِيدَ بْنِ الْهَادِ، عَنْ مُحَمَّدِ بْنِ إِبْرَاهِيمَ، عَنْ أَبِي سَلَمَةَ، عَنْ أَبِي هُرَيْرَةَ ـ رضى الله عنه ـ أُتِيَ النَّبِيُّ صلى الله عليه وسلم بِرَجُلٍ قَدْ شَرِبَ قَالَ " اضْرِبُوهُ ". قَالَ أَبُو هُرَيْرَةَ فَمِنَّا الضَّارِبُ بِيَدِهِ، وَالضَّارِبُ بِنَعْلِهِ، وَالضَّارِبُ بِثَوْبِهِ، فَلَمَّا انْصَرَفَ قَالَ بَعْضُ الْقَوْمِ أَخْزَاكَ اللَّهُ. قَالَ " لاَ تَقُولُوا هَكَذَا لاَ تُعِينُوا عَلَيْهِ الشَّيْطَانَ ".

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 6777) · Reader: https://sunnah.com/bukhari:6777

### hadith:bukhari-1337 — البخاري 1337 — أبو هريرة رضي الله عنه — صحيح (البخاري)

**Problem:** Dropped: the Black man or woman who swept the mosque and died. «ذلك الإنسان» refers to no one.

**App text (exact):**

> " مَا فَعَلَ ذَلِكَ الإِنْسَانُ ". قَالُوا مَاتَ يَا رَسُولَ اللَّهِ. قَالَ " أَفَلاَ آذَنْتُمُونِي ". فَقَالُوا إِنَّهُ كَانَ كَذَا وَكَذَا قِصَّتَهُ. قَالَ فَحَقَرُوا شَأْنَهُ. قَالَ " فَدُلُّونِي عَلَى قَبْرِهِ ". فَأَتَى قَبْرَهُ فَصَلَّى عَلَيْهِ.

**Source record (hadith-api ara-bukhari, no. 1337, exact, chain included):**

> حَدَّثَنَا مُحَمَّدُ بْنُ الْفَضْلِ، حَدَّثَنَا حَمَّادُ بْنُ زَيْدٍ، عَنْ ثَابِتٍ، عَنْ أَبِي رَافِعٍ، عَنْ أَبِي هُرَيْرَةَ ـ رضى الله عنه ـ أَنَّ أَسْوَدَ ـ رَجُلاً أَوِ امْرَأَةً ـ كَانَ يَقُمُّ الْمَسْجِدَ فَمَاتَ، وَلَمْ يَعْلَمِ النَّبِيُّ صلى الله عليه وسلم بِمَوْتِهِ فَذَكَرَهُ ذَاتَ يَوْمٍ فَقَالَ " مَا فَعَلَ ذَلِكَ الإِنْسَانُ ". قَالُوا مَاتَ يَا رَسُولَ اللَّهِ. قَالَ " أَفَلاَ آذَنْتُمُونِي ". فَقَالُوا إِنَّهُ كَانَ كَذَا وَكَذَا قِصَّتَهُ. قَالَ فَحَقَرُوا شَأْنَهُ. قَالَ " فَدُلُّونِي عَلَى قَبْرِهِ ". فَأَتَى قَبْرَهُ فَصَلَّى عَلَيْهِ.

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 1337) · Reader: https://sunnah.com/bukhari:1337

### hadith:bukhari-5823 — البخاري 5823 — أم خالد بنت خالد رضي الله عنها — صحيح (البخاري)

**Problem:** Dropped: clothes were brought, among them a small black khamisa. «هذه» has no referent.

**App text (exact):**

> " مَنْ تَرَوْنَ نَكْسُو هَذِهِ ". فَسَكَتَ الْقَوْمُ قَالَ " ائْتُونِي بِأُمِّ خَالِدٍ ". فَأُتِيَ بِهَا تُحْمَلُ فَأَخَذَ الْخَمِيصَةَ بِيَدِهِ فَأَلْبَسَهَا وَقَالَ " أَبْلِي وَأَخْلِقِي ". وَكَانَ فِيهَا عَلَمٌ أَخْضَرُ أَوْ أَصْفَرُ فَقَالَ " يَا أُمَّ خَالِدٍ هَذَا سَنَاهْ ". وَسَنَاهْ بِالْحَبَشِيَّةِ حَسَنٌ.

**Source record (hadith-api ara-bukhari, no. 5823, exact, chain included):**

> حَدَّثَنَا أَبُو نُعَيْمٍ، حَدَّثَنَا إِسْحَاقُ بْنُ سَعِيدٍ، عَنْ أَبِيهِ، سَعِيدِ بْنِ فُلاَنٍ ـ هُوَ عَمْرُو بْنُ سَعِيدِ بْنِ الْعَاصِ ـ عَنْ أُمِّ خَالِدٍ بِنْتِ خَالِدٍ، أُتِيَ النَّبِيُّ صلى الله عليه وسلم بِثِيَابٍ فِيهَا خَمِيصَةٌ سَوْدَاءُ صَغِيرَةٌ فَقَالَ " مَنْ تَرَوْنَ نَكْسُو هَذِهِ ". فَسَكَتَ الْقَوْمُ قَالَ " ائْتُونِي بِأُمِّ خَالِدٍ ". فَأُتِيَ بِهَا تُحْمَلُ فَأَخَذَ الْخَمِيصَةَ بِيَدِهِ فَأَلْبَسَهَا وَقَالَ " أَبْلِي وَأَخْلِقِي ". وَكَانَ فِيهَا عَلَمٌ أَخْضَرُ أَوْ أَصْفَرُ فَقَالَ " يَا أُمَّ خَالِدٍ هَذَا سَنَاهْ ". وَسَنَاهْ بِالْحَبَشِيَّةِ حَسَنٌ.

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 5823) · Reader: https://sunnah.com/bukhari:5823

### hadith:bukhari-2586 — البخاري 2586 — النعمان بن بشير رضي الله عنهما — صحيح (البخاري)

**Problem:** Dropped: Nu'man's father brought him to the Prophet ﷺ. The speaker of «إني نحلت ابني هذا» is unidentified.

**App text (exact):**

> إِنِّي نَحَلْتُ ابْنِي هَذَا غُلاَمًا. فَقَالَ " أَكُلَّ وَلَدِكَ نَحَلْتَ مِثْلَهُ ". قَالَ لاَ. قَالَ " فَارْجِعْهُ ".

**Source record (hadith-api ara-bukhari, no. 2586, exact, chain included):**

> حَدَّثَنَا عَبْدُ اللَّهِ بْنُ يُوسُفَ، أَخْبَرَنَا مَالِكٌ، عَنِ ابْنِ شِهَابٍ، عَنْ حُمَيْدِ بْنِ عَبْدِ الرَّحْمَنِ، وَمُحَمَّدِ بْنِ النُّعْمَانِ بْنِ بَشِيرٍ، أَنَّهُمَا حَدَّثَاهُ عَنِ النُّعْمَانِ بْنِ بَشِيرٍ، أَنَّ أَبَاهُ، أَتَى بِهِ إِلَى رَسُولِ اللَّهِ صلى الله عليه وسلم فَقَالَ إِنِّي نَحَلْتُ ابْنِي هَذَا غُلاَمًا. فَقَالَ " أَكُلَّ وَلَدِكَ نَحَلْتَ مِثْلَهُ ". قَالَ لاَ. قَالَ " فَارْجِعْهُ ".

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 2586) · Reader: https://sunnah.com/bukhari:2586

### hadith:bukhari-5684 — البخاري 5684 — أبو سعيد الخدري رضي الله عنه — صحيح (البخاري)

**Problem:** Dropped: a man came to the Prophet ﷺ. The text opens with «أخي يشتكي بطنه» and no speaker.

**App text (exact):**

> أَخِي يَشْتَكِي بَطْنَهُ. فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَى الثَّانِيَةَ فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَاهُ فَقَالَ فَعَلْتُ. فَقَالَ " صَدَقَ اللَّهُ، وَكَذَبَ بَطْنُ أَخِيكَ، اسْقِهِ عَسَلاً ". فَسَقَاهُ فَبَرَأَ.

**Source record (hadith-api ara-bukhari, no. 5684, exact, chain included):**

> حَدَّثَنَا عَيَّاشُ بْنُ الْوَلِيدِ، حَدَّثَنَا عَبْدُ الأَعْلَى، حَدَّثَنَا سَعِيدٌ، عَنْ قَتَادَةَ، عَنْ أَبِي الْمُتَوَكِّلِ، عَنْ أَبِي سَعِيدٍ، أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ أَخِي يَشْتَكِي بَطْنَهُ. فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَى الثَّانِيَةَ فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَاهُ فَقَالَ فَعَلْتُ. فَقَالَ " صَدَقَ اللَّهُ، وَكَذَبَ بَطْنُ أَخِيكَ، اسْقِهِ عَسَلاً ". فَسَقَاهُ فَبَرَأَ.

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 5684) · Reader: https://sunnah.com/bukhari:5684

### hadith:bukhari-4959 — البخاري 4959 — أنس بن مالك رضي الله عنه — صحيح (البخاري)

**Problem:** The split took the verb «قال» into the chain, so the text opens ungrammatically with «النبي ﷺ لأبي.».

**App text (exact):**

> النَّبِيُّ صلى الله عليه وسلم لأُبَىٍّ. " إِنَّ اللَّهَ أَمَرَنِي أَنْ أَقْرَأَ عَلَيْكَ {لَمْ يَكُنِ الَّذِينَ كَفَرُوا} ". قَالَ وَسَمَّانِي قَالَ " نَعَمْ ". فَبَكَى.

**Source record (hadith-api ara-bukhari, no. 4959, exact, chain included):**

> حَدَّثَنَا مُحَمَّدُ بْنُ بَشَّارٍ، حَدَّثَنَا غُنْدَرٌ، حَدَّثَنَا شُعْبَةُ، سَمِعْتُ قَتَادَةَ، عَنْ أَنَسِ بْنِ مَالِكٍ ـ رضى الله عنه ـ قَالَ النَّبِيُّ صلى الله عليه وسلم لأُبَىٍّ. " إِنَّ اللَّهَ أَمَرَنِي أَنْ أَقْرَأَ عَلَيْكَ {لَمْ يَكُنِ الَّذِينَ كَفَرُوا} ". قَالَ وَسَمَّانِي قَالَ " نَعَمْ ". فَبَكَى.

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 4959) · Reader: https://sunnah.com/bukhari:4959

### hadith:muslim-2021 — مسلم 2021 — سلمة بن الأكوع رضي الله عنه — صحيح (مسلم)

**Problem:** Dropped: a man ate with his left hand. Without it, «كل بيمينك» followed by «لا استطعت» reads as an unexplained curse.

**App text (exact):**

> " كُلْ بِيَمِينِكَ " . قَالَ لاَ أَسْتَطِيعُ قَالَ " لاَ اسْتَطَعْتَ " . مَا مَنَعَهُ إِلاَّ الْكِبْرُ . قَالَ فَمَا رَفَعَهَا إِلَى فِيهِ .

**Source record (hadith-api ara-muslim, no. 2021, exact, chain included):**

> حَدَّثَنَا أَبُو بَكْرِ بْنُ أَبِي شَيْبَةَ، حَدَّثَنَا زَيْدُ بْنُ الْحُبَابِ، عَنْ عِكْرِمَةَ بْنِ عَمَّارٍ، حَدَّثَنِي إِيَاسُ بْنُ سَلَمَةَ بْنِ الأَكْوَعِ، أَنَّ أَبَاهُ، حَدَّثَهُ أَنَّ رَجُلاً أَكَلَ عِنْدَ رَسُولِ اللَّهِ صلى الله عليه وسلم بِشِمَالِهِ فَقَالَ " كُلْ بِيَمِينِكَ " . قَالَ لاَ أَسْتَطِيعُ قَالَ " لاَ اسْتَطَعْتَ " . مَا مَنَعَهُ إِلاَّ الْكِبْرُ . قَالَ فَمَا رَفَعَهَا إِلَى فِيهِ .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim.json (record 2021) · Reader: https://sunnah.com/muslim:2021

### hadith:ibnmajah-202 — ابن ماجه 202 — أبو الدرداء رضي الله عنه — حسن (الألباني)

**Problem:** Dropped: «في قوله تعالى {كل يوم هو في شأن}». The pronoun in «من شأنه» (Allah) has no antecedent.

**App text (exact):**

> " مِنْ شَأْنِهِ أَنْ يَغْفِرَ ذَنْبًا وَيُفَرِّجَ كَرْبًا وَيَرْفَعَ قَوْمًا وَيَخْفِضَ آخَرِينَ " .

**Source record (hadith-api ara-ibnmajah, no. 202, exact, chain included):**

> حَدَّثَنَا هِشَامُ بْنُ عَمَّارٍ، حَدَّثَنَا الْوَزِيرُ بْنُ صَبِيحٍ، حَدَّثَنَا يُونُسُ بْنُ حَلْبَسٍ، عَنْ أُمِّ الدَّرْدَاءِ، عَنْ أَبِي الدَّرْدَاءِ، عَنِ النَّبِيِّ ـ صلى الله عليه وسلم ـ فِي قَوْلِهِ تَعَالَى {كُلَّ يَوْمٍ هُوَ فِي شَأْنٍ} . قَالَ " مِنْ شَأْنِهِ أَنْ يَغْفِرَ ذَنْبًا وَيُفَرِّجَ كَرْبًا وَيَرْفَعَ قَوْمًا وَيَخْفِضَ آخَرِينَ " .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-ibnmajah.json (record 202) · Reader: https://sunnah.com/ibnmajah:202

### hadith:abudawud-2530 — أبو داود 2530 — أبو سعيد الخدري رضي الله عنه — صحيح (الألباني)

**Problem:** Dropped: a man emigrated from Yemen to the Prophet ﷺ. «هل لك أحد باليمن» makes little sense without it.

**App text (exact):**

> " هَلْ لَكَ أَحَدٌ بِالْيَمَنِ " . قَالَ : أَبَوَاىَ . قَالَ : " أَذِنَا لَكَ " . قَالَ : لاَ . قَالَ : " ارْجِعْ إِلَيْهِمَا فَاسْتَأْذِنْهُمَا، فَإِنْ أَذِنَا لَكَ فَجَاهِدْ، وَإِلاَّ فَبِرَّهُمَا " .

**Source record (hadith-api ara-abudawud, no. 2530, exact, chain included):**

> حَدَّثَنَا سَعِيدُ بْنُ مَنْصُورٍ، حَدَّثَنَا عَبْدُ اللَّهِ بْنُ وَهْبٍ، أَخْبَرَنِي عَمْرُو بْنُ الْحَارِثِ، أَنَّ دَرَّاجًا أَبَا السَّمْحِ، حَدَّثَهُ عَنْ أَبِي الْهَيْثَمِ، عَنْ أَبِي سَعِيدٍ الْخُدْرِيِّ، : أَنَّ رَجُلاً، هَاجَرَ إِلَى رَسُولِ اللَّهِ صلى الله عليه وسلم مِنَ الْيَمَنِ، فَقَالَ : " هَلْ لَكَ أَحَدٌ بِالْيَمَنِ " . قَالَ : أَبَوَاىَ . قَالَ : " أَذِنَا لَكَ " . قَالَ : لاَ . قَالَ : " ارْجِعْ إِلَيْهِمَا فَاسْتَأْذِنْهُمَا، فَإِنْ أَذِنَا لَكَ فَجَاهِدْ، وَإِلاَّ فَبِرَّهُمَا " .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json (record 2530) · Reader: https://sunnah.com/abudawud:2530

### hadith:abudawud-5125 — أبو داود 5125 — أنس بن مالك رضي الله عنه — حسن (الألباني)

**Problem:** Dropped: a man was sitting with the Prophet ﷺ when another man passed. «إني لأحب هذا» has no referent.

**App text (exact):**

> يَا رَسُولَ اللَّهِ إِنِّي لأُحِبُّ هَذَا . فَقَالَ لَهُ النَّبِيُّ صلى الله عليه وسلم " أَعْلَمْتَهُ " . قَالَ لاَ قَالَ " أَعْلِمْهُ " . قَالَ فَلَحِقَهُ فَقَالَ إِنِّي أُحِبُّكَ فِي اللَّهِ . فَقَالَ أَحَبَّكَ الَّذِي أَحْبَبْتَنِي لَهُ .

**Source record (hadith-api ara-abudawud, no. 5125, exact, chain included):**

> حَدَّثَنَا مُسْلِمُ بْنُ إِبْرَاهِيمَ، حَدَّثَنَا الْمُبَارَكُ بْنُ فَضَالَةَ، حَدَّثَنَا ثَابِتٌ الْبُنَانِيُّ، عَنْ أَنَسِ بْنِ مَالِكٍ، أَنَّ رَجُلاً، كَانَ عِنْدَ النَّبِيِّ صلى الله عليه وسلم فَمَرَّ بِهِ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ إِنِّي لأُحِبُّ هَذَا . فَقَالَ لَهُ النَّبِيُّ صلى الله عليه وسلم " أَعْلَمْتَهُ " . قَالَ لاَ قَالَ " أَعْلِمْهُ " . قَالَ فَلَحِقَهُ فَقَالَ إِنِّي أُحِبُّكَ فِي اللَّهِ . فَقَالَ أَحَبَّكَ الَّذِي أَحْبَبْتَنِي لَهُ .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json (record 5125) · Reader: https://sunnah.com/abudawud:5125

## B. Needs more context: minor (9)

### hadith:bukhari-1469 — البخاري 1469 (طرفٌ من الحديث) — أبو سعيد الخدري رضي الله عنه — صحيح (البخاري)

**Problem:** Starts mid-quote with «ومن يستعفف». It drops the occasion (the Ansar asked repeatedly until nothing was left) and the opening of the same quote, «ما يكون عندي من خير فلن أدخره عنكم». It is marked طرف, but the cut is not marked.

**App text (exact):**

> عن أبي سعيد الخدري رضي الله عنه أن رسول الله صلى الله عليه وسلم قال: «ومن يستعفف يعفه الله، ومن يستغن يغنه الله، ومن يتصبر يصبره الله، وما أعطي أحد عطاء خيرًا وأوسع من الصبر»

**Source record (hadith-api ara-bukhari, no. 1469, exact, chain included):**

> حَدَّثَنَا عَبْدُ اللَّهِ بْنُ يُوسُفَ، أَخْبَرَنَا مَالِكٌ، عَنِ ابْنِ شِهَابٍ، عَنْ عَطَاءِ بْنِ يَزِيدَ اللَّيْثِيِّ، عَنْ أَبِي سَعِيدٍ الْخُدْرِيِّ ـ رضى الله عنه ـ أَنَّ نَاسًا مِنَ الأَنْصَارِ سَأَلُوا رَسُولَ اللَّهِ صلى الله عليه وسلم فَأَعْطَاهُمْ، ثُمَّ سَأَلُوهُ فَأَعْطَاهُمْ، حَتَّى نَفِدَ مَا عِنْدَهُ فَقَالَ  " مَا يَكُونُ عِنْدِي مِنْ خَيْرٍ فَلَنْ أَدَّخِرَهُ عَنْكُمْ، وَمَنْ يَسْتَعْفِفْ يُعِفَّهُ اللَّهُ، وَمَنْ يَسْتَغْنِ يُغْنِهِ اللَّهُ، وَمَنْ يَتَصَبَّرْ يُصَبِّرْهُ اللَّهُ، وَمَا أُعْطِيَ أَحَدٌ عَطَاءً خَيْرًا وَأَوْسَعَ مِنَ الصَّبْرِ ".

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 1469) · Reader: https://sunnah.com/bukhari/24/71

### hadith:bukhari-2885 — البخاري 2885 — عائشة رضي الله عنها — صحيح (البخاري)

**Problem:** Drops «كان النبي ﷺ سهر فلما قدم المدينة قال». Understandable, but the setting and the «we» of «سمعنا» are lost.

**App text (exact):**

> " لَيْتَ رَجُلاً مِنْ أَصْحَابِي صَالِحًا يَحْرُسُنِي اللَّيْلَةَ ". إِذْ سَمِعْنَا صَوْتَ سِلاَحٍ فَقَالَ " مَنْ هَذَا ". فَقَالَ أَنَا سَعْدُ بْنُ أَبِي وَقَّاصٍ، جِئْتُ لأَحْرُسَكَ. وَنَامَ النَّبِيُّ صلى الله عليه وسلم.

**Source record (hadith-api ara-bukhari, no. 2885, exact, chain included):**

> حَدَّثَنَا إِسْمَاعِيلُ بْنُ خَلِيلٍ، أَخْبَرَنَا عَلِيُّ بْنُ مُسْهِرٍ، أَخْبَرَنَا يَحْيَى بْنُ سَعِيدٍ، أَخْبَرَنَا عَبْدُ اللَّهِ بْنُ عَامِرِ بْنِ رَبِيعَةَ، قَالَ سَمِعْتُ عَائِشَةَ ـ رضى الله عنها ـ تَقُولُ كَانَ النَّبِيُّ صلى الله عليه وسلم سَهِرَ فَلَمَّا قَدِمَ الْمَدِينَةَ قَالَ " لَيْتَ رَجُلاً مِنْ أَصْحَابِي صَالِحًا يَحْرُسُنِي اللَّيْلَةَ ". إِذْ سَمِعْنَا صَوْتَ سِلاَحٍ فَقَالَ " مَنْ هَذَا ". فَقَالَ أَنَا سَعْدُ بْنُ أَبِي وَقَّاصٍ، جِئْتُ لأَحْرُسَكَ. وَنَامَ النَّبِيُّ صلى الله عليه وسلم.

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 2885) · Reader: https://sunnah.com/bukhari:2885

### hadith:bukhari-5305 — البخاري 5305 — أبو هريرة رضي الله عنه — صحيح (البخاري)

**Problem:** Drops «أن رجلا أتى النبي ﷺ فقال». The questioner is unnamed but the text is understandable.

**App text (exact):**

> يَا رَسُولَ اللَّهِ وُلِدَ لِي غُلاَمٌ أَسْوَدُ. فَقَالَ " هَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " مَا أَلْوَانُهَا ". قَالَ حُمْرٌ. قَالَ " هَلْ فِيهَا مِنْ أَوْرَقَ ". قَالَ نَعَمْ. قَالَ " فَأَنَّى ذَلِكَ ". قَالَ لَعَلَّهُ نَزَعَهُ عِرْقٌ. قَالَ " فَلَعَلَّ ابْنَكَ هَذَا نَزَعَهُ ".

**Source record (hadith-api ara-bukhari, no. 5305, exact, chain included):**

> حَدَّثَنَا يَحْيَى بْنُ قَزَعَةَ، حَدَّثَنَا مَالِكٌ، عَنِ ابْنِ شِهَابٍ، عَنْ سَعِيدِ بْنِ الْمُسَيَّبِ، عَنْ أَبِي هُرَيْرَةَ، أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ يَا رَسُولَ اللَّهِ وُلِدَ لِي غُلاَمٌ أَسْوَدُ. فَقَالَ " هَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " مَا أَلْوَانُهَا ". قَالَ حُمْرٌ. قَالَ " هَلْ فِيهَا مِنْ أَوْرَقَ ". قَالَ نَعَمْ. قَالَ " فَأَنَّى ذَلِكَ ". قَالَ لَعَلَّهُ نَزَعَهُ عِرْقٌ. قَالَ " فَلَعَلَّ ابْنَكَ هَذَا نَزَعَهُ ".

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 5305) · Reader: https://sunnah.com/bukhari:5305

### hadith:bukhari-6165 — البخاري 6165 — أبو سعيد الخدري رضي الله عنه — صحيح (البخاري)

**Problem:** Drops «أن أعرابيا قال». Understandable.

**App text (exact):**

> يَا رَسُولَ اللَّهِ أَخْبِرْنِي عَنِ الْهِجْرَةِ. فَقَالَ " وَيْحَكَ إِنَّ شَأْنَ الْهِجْرَةِ شَدِيدٌ، فَهَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " فَهَلْ تُؤَدِّي صَدَقَتَهَا ". قَالَ نَعَمْ. قَالَ " فَاعْمَلْ مِنْ وَرَاءِ الْبِحَارِ، فَإِنَّ اللَّهَ لَنْ يَتِرَكَ مِنْ عَمَلِكَ شَيْئًا ".

**Source record (hadith-api ara-bukhari, no. 6165, exact, chain included):**

> حَدَّثَنَا سُلَيْمَانُ بْنُ عَبْدِ الرَّحْمَنِ، حَدَّثَنَا الْوَلِيدُ، حَدَّثَنَا أَبُو عَمْرٍو الأَوْزَاعِيُّ، قَالَ حَدَّثَنِي ابْنُ شِهَابٍ الزُّهْرِيُّ، عَنْ عَطَاءِ بْنِ يَزِيدَ اللَّيْثِيِّ، عَنْ أَبِي سَعِيدٍ الْخُدْرِيِّ ـ رضى الله عنه أَنَّ أَعْرَابِيًّا قَالَ يَا رَسُولَ اللَّهِ أَخْبِرْنِي عَنِ الْهِجْرَةِ. فَقَالَ " وَيْحَكَ إِنَّ شَأْنَ الْهِجْرَةِ شَدِيدٌ، فَهَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " فَهَلْ تُؤَدِّي صَدَقَتَهَا ". قَالَ نَعَمْ. قَالَ " فَاعْمَلْ مِنْ وَرَاءِ الْبِحَارِ، فَإِنَّ اللَّهَ لَنْ يَتِرَكَ مِنْ عَمَلِكَ شَيْئًا ".

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json (record 6165) · Reader: https://sunnah.com/bukhari:6165

### hadith:muslim-1888 — مسلم 1888 — أبو سعيد الخدري رضي الله عنه — صحيح (مسلم)

**Problem:** Drops «أن رجلا أتى النبي ﷺ فقال». The text opens with a question from nobody.

**App text (exact):**

> أَىُّ النَّاسِ أَفْضَلُ فَقَالَ " رَجُلٌ يُجَاهِدُ فِي سَبِيلِ اللَّهِ بِمَالِهِ وَنَفْسِهِ " قَالَ ثُمَّ مَنْ قَالَ " مُؤْمِنٌ فِي شِعْبٍ مِنَ الشِّعَابِ يَعْبُدُ اللَّهَ رَبَّهُ وَيَدَعُ النَّاسَ مِنْ شَرِّهِ " .

**Source record (hadith-api ara-muslim, no. 1888, exact, chain included):**

> حَدَّثَنَا مَنْصُورُ بْنُ أَبِي مُزَاحِمٍ، حَدَّثَنَا يَحْيَى بْنُ حَمْزَةَ، عَنْ مُحَمَّدِ بْنِ الْوَلِيدِ الزُّبَيْدِيِّ، عَنِ الزُّهْرِيِّ، عَنْ عَطَاءِ بْنِ يَزِيدَ اللَّيْثِيِّ، عَنْ أَبِي سَعِيدٍ الْخُدْرِيِّ، أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ أَىُّ النَّاسِ أَفْضَلُ فَقَالَ " رَجُلٌ يُجَاهِدُ فِي سَبِيلِ اللَّهِ بِمَالِهِ وَنَفْسِهِ " قَالَ ثُمَّ مَنْ قَالَ " مُؤْمِنٌ فِي شِعْبٍ مِنَ الشِّعَابِ يَعْبُدُ اللَّهَ رَبَّهُ وَيَدَعُ النَّاسَ مِنْ شَرِّهِ " .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim.json (record 1888) · Reader: https://sunnah.com/muslim:1888a

### hadith:ibnmajah-3845 — ابن ماجه 3845 — طارق، والد سعد بن طارق الأشجعي رضي الله عنه — صحيح (الألباني)

**Problem:** Drops «وقد أتاه رجل فقال». Understandable.

**App text (exact):**

> يَا رَسُولَ اللَّهِ كَيْفَ أَقُولُ حِينَ أَسْأَلُ رَبِّي قَالَ " قُلِ اللَّهُمَّ اغْفِرْ لِي وَارْحَمْنِي وَعَافِنِي وَارْزُقْنِي " . وَجَمَعَ أَصَابِعَهُ الأَرْبَعَ إِلاَّ الإِبْهَامَ " فَإِنَّ هَؤُلاَءِ يَجْمَعْنَ لَكَ دِينَكَ وَدُنْيَاكَ " .

**Source record (hadith-api ara-ibnmajah, no. 3845, exact, chain included):**

> حَدَّثَنَا أَبُو بَكْرٍ، حَدَّثَنَا يَزِيدُ بْنُ هَارُونَ، أَنْبَأَنَا أَبُو مَالِكٍ، سَعْدُ بْنُ طَارِقٍ عَنْ أَبِيهِ، أَنَّهُ سَمِعَ النَّبِيَّ ـ صلى الله عليه وسلم ـ وَقَدْ أَتَاهُ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ كَيْفَ أَقُولُ حِينَ أَسْأَلُ رَبِّي قَالَ " قُلِ اللَّهُمَّ اغْفِرْ لِي وَارْحَمْنِي وَعَافِنِي وَارْزُقْنِي " . وَجَمَعَ أَصَابِعَهُ الأَرْبَعَ إِلاَّ الإِبْهَامَ " فَإِنَّ هَؤُلاَءِ يَجْمَعْنَ لَكَ دِينَكَ وَدُنْيَاكَ " .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-ibnmajah.json (record 3845) · Reader: https://sunnah.com/ibnmajah:3845

### hadith:nasai-3104 — النسائي 3104 — جاهمة السلمي رضي الله عنه — حسن صحيح (الألباني)

**Problem:** Drops «أن جاهمة جاء إلى النبي ﷺ فقال». Understandable.

**App text (exact):**

> يَا رَسُولَ اللَّهِ أَرَدْتُ أَنْ أَغْزُوَ وَقَدْ جِئْتُ أَسْتَشِيرُكَ . فَقَالَ " هَلْ لَكَ مِنْ أُمٍّ " . قَالَ نَعَمْ . قَالَ " فَالْزَمْهَا فَإِنَّ الْجَنَّةَ تَحْتَ رِجْلَيْهَا " .

**Source record (hadith-api ara-nasai, no. 3104, exact, chain included):**

> أَخْبَرَنَا عَبْدُ الْوَهَّابِ بْنُ عَبْدِ الْحَكَمِ الْوَرَّاقُ، قَالَ حَدَّثَنَا حَجَّاجٌ، عَنِ ابْنِ جُرَيْجٍ، قَالَ أَخْبَرَنِي مُحَمَّدُ بْنُ طَلْحَةَ، - وَهُوَ ابْنُ عَبْدِ اللَّهِ بْنِ عَبْدِ الرَّحْمَنِ - عَنْ أَبِيهِ، طَلْحَةَ عَنْ مُعَاوِيَةَ بْنِ جَاهِمَةَ السُّلَمِيِّ، أَنَّ جَاهِمَةَ، جَاءَ إِلَى النَّبِيِّ صلى الله عليه وسلم فَقَالَ يَا رَسُولَ اللَّهِ أَرَدْتُ أَنْ أَغْزُوَ وَقَدْ جِئْتُ أَسْتَشِيرُكَ . فَقَالَ " هَلْ لَكَ مِنْ أُمٍّ " . قَالَ نَعَمْ . قَالَ " فَالْزَمْهَا فَإِنَّ الْجَنَّةَ تَحْتَ رِجْلَيْهَا " .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-nasai.json (record 3104) · Reader: https://sunnah.com/nasai:3104

### hadith:abudawud-3450 — أبو داود 3450 — أبو هريرة رضي الله عنه — صحيح (الألباني)

**Problem:** Drops «أن رجلا جاء فقال». The later «ثم جاءه رجل» implies an earlier man who is never introduced.

**App text (exact):**

> يَا رَسُولَ اللَّهِ سَعِّرْ . فَقَالَ " بَلْ أَدْعُو " . ثُمَّ جَاءَهُ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ سَعِّرْ فَقَالَ " بَلِ اللَّهُ يَخْفِضُ وَيَرْفَعُ وَإِنِّي لأَرْجُو أَنْ أَلْقَى اللَّهَ وَلَيْسَ لأَحَدٍ عِنْدِي مَظْلَمَةٌ " .

**Source record (hadith-api ara-abudawud, no. 3450, exact, chain included):**

> حَدَّثَنَا مُحَمَّدُ بْنُ عُثْمَانَ الدِّمَشْقِيُّ، أَنَّ سُلَيْمَانَ بْنَ بِلاَلٍ، حَدَّثَهُمْ حَدَّثَنِي الْعَلاَءُ بْنُ عَبْدِ الرَّحْمَنِ، عَنْ أَبِيهِ، عَنْ أَبِي هُرَيْرَةَ، أَنَّ رَجُلاً، جَاءَ فَقَالَ يَا رَسُولَ اللَّهِ سَعِّرْ . فَقَالَ " بَلْ أَدْعُو " . ثُمَّ جَاءَهُ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ سَعِّرْ فَقَالَ " بَلِ اللَّهُ يَخْفِضُ وَيَرْفَعُ وَإِنِّي لأَرْجُو أَنْ أَلْقَى اللَّهَ وَلَيْسَ لأَحَدٍ عِنْدِي مَظْلَمَةٌ " .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json (record 3450) · Reader: https://sunnah.com/abudawud:3450

### hadith:abudawud-5111 — أبو داود 5111 — أبو هريرة رضي الله عنه — صحيح (الألباني)

**Problem:** Drops nothing essential, but «جاءه» refers to the Prophet ﷺ, who is not named before it.

**App text (exact):**

> جَاءَهُ نَاسٌ مِنْ أَصْحَابِهِ فَقَالُوا يَا رَسُولَ اللَّهِ نَجِدُ فِي أَنْفُسِنَا الشَّىْءَ نُعْظِمُ أَنْ نَتَكَلَّمَ بِهِ أَوِ الْكَلاَمَ بِهِ مَا نُحِبُّ أَنَّ لَنَا وَأَنَّا تَكَلَّمْنَا بِهِ . قَالَ " أَوَقَدْ وَجَدْتُمُوهُ " . قَالُوا نَعَمْ . قَالَ " ذَاكَ صَرِيحُ الإِيمَانِ " .

**Source record (hadith-api ara-abudawud, no. 5111, exact, chain included):**

> حَدَّثَنَا أَحْمَدُ بْنُ يُونُسَ، حَدَّثَنَا زُهَيْرٌ، حَدَّثَنَا سُهَيْلٌ، عَنْ أَبِيهِ، عَنْ أَبِي هُرَيْرَةَ، قَالَ جَاءَهُ نَاسٌ مِنْ أَصْحَابِهِ فَقَالُوا يَا رَسُولَ اللَّهِ نَجِدُ فِي أَنْفُسِنَا الشَّىْءَ نُعْظِمُ أَنْ نَتَكَلَّمَ بِهِ أَوِ الْكَلاَمَ بِهِ مَا نُحِبُّ أَنَّ لَنَا وَأَنَّا تَكَلَّمْنَا بِهِ . قَالَ " أَوَقَدْ وَجَدْتُمُوهُ " . قَالُوا نَعَمْ . قَالَ " ذَاكَ صَرِيحُ الإِيمَانِ " .

Source: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json (record 5111) · Reader: https://sunnah.com/abudawud:5111

## C. Complete and understandable (241)

Library (104): hadith:5, hadith:6, hadith:8, hadith:9, hadith:10, hadith:11, hadith:12, hadith:13, hadith:14, hadith:15, hadith:16, hadith:17, hadith:18, hadith:19, hadith:20, hadith:28, hadith:29, hadith:31, hadith:32, hadith:34, hadith:35, hadith:37, hadith:38, hadith:42, hadith:45, hadith:46, hadith:52, hadith:54, hadith:61, hadith:64, hadith:65, hadith:67, hadith:68, hadith:70, hadith:71, hadith:72, hadith:73, hadith:74, hadith:76, hadith:77, hadith:80, hadith:84, hadith:86, hadith:87, hadith:88, hadith:89, hadith:90, hadith:91, hadith:94, hadith:97, hadith:99, hadith:102, hadith:103, hadith:105, hadith:107, hadith:108, hadith:109, hadith:110, hadith:111, hadith:112, hadith:114, hadith:116, hadith:117, hadith:118, hadith:120, hadith:123, hadith:127, hadith:128, hadith:134, hadith:137, hadith:138, hadith:139, hadith:140, hadith:141, hadith:142, hadith:143, hadith:145, hadith:147, hadith:148, hadith:150, hadith:151, hadith:152, hadith:153, hadith:154, hadith:156, hadith:157, hadith:160, hadith:162, hadith:163, hadith:166, hadith:168, hadith:169, hadith:173, hadith:174, hadith:176, hadith:181, hadith:186, hadith:191, hadith:194, hadith:195, hadith:196, hadith:197, hadith:198, hadith:199

Enriched/startup (137): hadith:muslim-38, hadith:muslim-373, hadith:muslim-482, hadith:muslim-798, hadith:muslim-804, hadith:muslim-817, hadith:muslim-2553, hadith:muslim-2564, hadith:muslim-2566, hadith:muslim-2695, hadith:muslim-2700, hadith:muslim-2733, hadith:muslim-2734, hadith:muslim-2749, hadith:muslim-2759, hadith:muslim-2822, hadith:muslim-2963, hadith:muslim-2965, hadith:bukhari-39, hadith:bukhari-69, hadith:bukhari-1145, hadith:bukhari-1283, hadith:bukhari-2320, hadith:bukhari-2996, hadith:bukhari-5269, hadith:bukhari-5986, hadith:bukhari-5991, hadith:bukhari-6116, hadith:bukhari-6309, hadith:bukhari-6340, hadith:bukhari-6407, hadith:bukhari-6412, hadith:bukhari-6416, hadith:bukhari-6446, hadith:tirmidhi-1987, hadith:tirmidhi-2346, hadith:tirmidhi-2399, hadith:tirmidhi-2518, hadith:tirmidhi-3372, hadith:tirmidhi-3375, hadith:tirmidhi-3377, hadith:tirmidhi-3556, hadith:ibnmajah-3818, hadith:ibnmajah-4032, hadith:bukhari-6018, hadith:bukhari-6464, hadith:bukhari-6011, hadith:bukhari-6035, hadith:bukhari-2989, hadith:bukhari-6012, hadith:bukhari-6064, hadith:bukhari-6477, hadith:bukhari-574, hadith:muslim-854, hadith:bukhari-935, hadith:tirmidhi-761, hadith:bukhari-1981, hadith:bukhari-1433, hadith:bukhari-6490, hadith:bukhari-5060, hadith:bukhari-6133, hadith:bukhari-6488, hadith:bukhari-4836, hadith:bukhari-5999, hadith:bukhari-6435, hadith:bukhari-6421, hadith:bukhari-6439, hadith:bukhari-6203, hadith:bukhari-6510, hadith:bukhari-6501, hadith:bukhari-3562, hadith:bukhari-6031, hadith:muslim-2702, hadith:muslim-2732, hadith:muslim-2599, hadith:muslim-2575, hadith:muslim-2735, hadith:muslim-2611, hadith:muslim-2612, hadith:muslim-2615, hadith:muslim-2627, hadith:muslim-2617, hadith:muslim-2622, hadith:muslim-2590, hadith:muslim-2621, hadith:muslim-2957, hadith:muslim-542, hadith:muslim-1914, hadith:muslim-2812, hadith:muslim-2958, hadith:muslim-2552, hadith:muslim-2328, hadith:muslim-2327, hadith:muslim-2311, hadith:muslim-2309, hadith:muslim-2608, hadith:muslim-2814, hadith:ibnmajah-4216, hadith:tirmidhi-2377, hadith:abudawud-4918, hadith:tirmidhi-2314, hadith:abudawud-4799, hadith:ibnmajah-4198, hadith:tirmidhi-2010, hadith:abudawud-4985, hadith:tirmidhi-2315, hadith:abudawud-4902, hadith:bukhari-2262, hadith:bukhari-3490, hadith:bukhari-3648, hadith:bukhari-4881, hadith:bukhari-5754, hadith:bukhari-6990, hadith:bukhari-82, hadith:bukhari-6596, hadith:bukhari-3366, hadith:bukhari-5836, hadith:bukhari-7060, hadith:bukhari-6762, hadith:bukhari-1370, hadith:bukhari-6386, hadith:bukhari-2793, hadith:bukhari-5784, hadith:muslim-2551, hadith:muslim-553, hadith:muslim-537, hadith:ibnmajah-4158, hadith:ibnmajah-2135, hadith:ibnmajah-180, hadith:nasai-2084, hadith:nasai-2223, hadith:nasai-2141, hadith:nasai-3375, hadith:nasai-2385, hadith:abudawud-4345, hadith:bukhari-6223, startup:tirmidhi-3377

## D. Cannot be verified, so exclude (0)

None. Every item's full narration was opened.
