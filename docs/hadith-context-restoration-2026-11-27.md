# Hadith context restoration: before/after (2026-11-27)


**21 fixed (13 essential, 8 minor) · 1 left unchanged and flagged (abudawud-5111) · 0 unverifiable · nothing committed**


Rules followed:
- Every restored word comes from the hadith's own cited record (hadith-api), and the previously shown text is kept byte for byte as the tail.
- Each restored opening was checked against a second, independent witness: the OpenITI transcriptions of the printed editions (JK).
- Narrator, source, reference number, grade, grader, URL, English and comments are unchanged. The only reference change is the removed «طرف» marker on bukhari-1469.
- No citation was changed. For abudawud-5187 the Abu Dawud citation was kept, not switched to Bukhari 6250.
- The restored opening starts at the narration's first word after the chain, keeping its own «أنّ / أنّه». Chain names are not added: the narrator stays in the source line, as for the rest of this batch. One exception: ibnmajah-202 keeps «عَنِ النَّبِيِّ ﷺ» because the verse clause depends on it.
- Each review note records where the context came from and which witness confirmed it.


Backup: backups/hadith-context-22-20261127T105613Z/ (widgetContent.ts, its tests, religiousAudit, widgetFeed).


## A. Essential (13)


### hadith:abudawud-5187: أبو داود 5187 · جابر بن عبد الله رضي الله عنهما · صحيح (الألباني)

**Status: FIXED** (essential).

**Before:**

> " مَنْ هَذَا " . قُلْتُ أَنَا . قَالَ " أَنَا أَنَا " . كَأَنَّهُ كَرِهَهُ .

**After:**

> أَنَّهُ ذَهَبَ إِلَى النَّبِيِّ صلى الله عليه وسلم فِي دَيْنِ أَبِيهِ فَدَقَقْتُ الْبَابَ فَقَالَ " مَنْ هَذَا " . قُلْتُ أَنَا . قَالَ " أَنَا أَنَا " . كَأَنَّهُ كَرِهَهُ .

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** (none: drawn whole)

**Witness 1 (verbatim, vowelled):** hadith-api ara-abudawud, record 5187: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 5187: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0275AbuDawudSijistani/0275AbuDawudSijistani.Sunan/0275AbuDawudSijistani.Sunan.JK000142-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:bukhari-2910: البخاري 2910 · جابر بن عبد الله رضي الله عنهما · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> " إِنَّ هَذَا اخْتَرَطَ عَلَىَّ سَيْفِي وَأَنَا نَائِمٌ، فَاسْتَيْقَظْتُ وَهْوَ فِي يَدِهِ صَلْتًا ". فَقَالَ مَنْ يَمْنَعُكَ مِنِّي فَقُلْتُ " اللَّهُ ". ثَلاَثًا وَلَمْ يُعَاقِبْهُ وَجَلَسَ.

**After:**

> فَنَزَلَ رَسُولُ اللَّهِ صلى الله عليه وسلم تَحْتَ سَمُرَةٍ وَعَلَّقَ بِهَا سَيْفَهُ وَنِمْنَا نَوْمَةً، فَإِذَا رَسُولُ اللَّهِ صلى الله عليه وسلم يَدْعُونَا وَإِذَا عِنْدَهُ أَعْرَابِيٌّ فَقَالَ " إِنَّ هَذَا اخْتَرَطَ عَلَىَّ سَيْفِي وَأَنَا نَائِمٌ، فَاسْتَيْقَظْتُ وَهْوَ فِي يَدِهِ صَلْتًا ". فَقَالَ مَنْ يَمْنَعُكَ مِنِّي فَقُلْتُ " اللَّهُ ". ثَلاَثًا وَلَمْ يُعَاقِبْهُ وَجَلَسَ.

**Widget preview before:** > " إِنَّ هَذَا اخْتَرَطَ عَلَىَّ سَيْفِي وَأَنَا نَائِمٌ، فَاسْتَيْقَظْتُ وَهْوَ فِي يَدِهِ صَلْتًا ". فَقَالَ مَنْ يَمْنَعُكَ مِنِّي فَقُلْتُ " اللَّهُ " …  
**Widget preview after:** > فَنَزَلَ رَسُولُ اللَّهِ صلى الله عليه وسلم تَحْتَ سَمُرَةٍ وَعَلَّقَ بِهَا سَيْفَهُ وَنِمْنَا نَوْمَةً …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 2910: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 2753: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: Restored from the second «فَنَزَلَ». The full opening (678 characters) is over the 420-character limit for hadiths in reminders and would have hidden this hadith from them. The omitted part (the expedition to Najd, the return, the people scattering for shade) is not needed to understand the event.

### hadith:bukhari-2390: البخاري 2390 · أبو هريرة رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> " دَعُوهُ، فَإِنَّ لِصَاحِبِ الْحَقِّ مَقَالاً. وَاشْتَرُوا لَهُ بَعِيرًا، فَأَعْطُوهُ إِيَّاهُ ". وَقَالُوا لاَ نَجِدُ إِلاَّ أَفْضَلَ مِنْ سِنِّهِ. قَالَ " اشْتَرُوهُ فَأَعْطُوهُ إِيَّاهُ، فَإِنَّ خَيْرَكُمْ أَحْسَنُكُمْ قَضَاءً ".

**After:**

> أَنَّ رَجُلاً، تَقَاضَى رَسُولَ اللَّهِ صلى الله عليه وسلم، فَأَغْلَظَ لَهُ، فَهَمَّ أَصْحَابُهُ، فَقَالَ " دَعُوهُ، فَإِنَّ لِصَاحِبِ الْحَقِّ مَقَالاً. وَاشْتَرُوا لَهُ بَعِيرًا، فَأَعْطُوهُ إِيَّاهُ ". وَقَالُوا لاَ نَجِدُ إِلاَّ أَفْضَلَ مِنْ سِنِّهِ. قَالَ " اشْتَرُوهُ فَأَعْطُوهُ إِيَّاهُ، فَإِنَّ خَيْرَكُمْ أَحْسَنُكُمْ قَضَاءً ".

**Widget preview before:** > " دَعُوهُ، فَإِنَّ لِصَاحِبِ الْحَقِّ مَقَالاً. وَاشْتَرُوا لَهُ بَعِيرًا، فَأَعْطُوهُ إِيَّاهُ ". وَقَالُوا لاَ نَجِدُ إِلاَّ أَفْضَلَ مِنْ سِنِّهِ …  
**Widget preview after:** > أَنَّ رَجُلاً، تَقَاضَى رَسُولَ اللَّهِ صلى الله عليه وسلم، فَأَغْلَظَ لَهُ، فَهَمَّ أَصْحَابُهُ …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 2390: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 2260: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:bukhari-6777: البخاري 6777 · أبو هريرة رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> " اضْرِبُوهُ ". قَالَ أَبُو هُرَيْرَةَ فَمِنَّا الضَّارِبُ بِيَدِهِ، وَالضَّارِبُ بِنَعْلِهِ، وَالضَّارِبُ بِثَوْبِهِ، فَلَمَّا انْصَرَفَ قَالَ بَعْضُ الْقَوْمِ أَخْزَاكَ اللَّهُ. قَالَ " لاَ تَقُولُوا هَكَذَا لاَ تُعِينُوا عَلَيْهِ الشَّيْطَانَ ".

**After:**

> أُتِيَ النَّبِيُّ صلى الله عليه وسلم بِرَجُلٍ قَدْ شَرِبَ قَالَ " اضْرِبُوهُ ". قَالَ أَبُو هُرَيْرَةَ فَمِنَّا الضَّارِبُ بِيَدِهِ، وَالضَّارِبُ بِنَعْلِهِ، وَالضَّارِبُ بِثَوْبِهِ، فَلَمَّا انْصَرَفَ قَالَ بَعْضُ الْقَوْمِ أَخْزَاكَ اللَّهُ. قَالَ " لاَ تَقُولُوا هَكَذَا لاَ تُعِينُوا عَلَيْهِ الشَّيْطَانَ ".

**Widget preview before:** > " اضْرِبُوهُ ". قَالَ أَبُو هُرَيْرَةَ فَمِنَّا الضَّارِبُ بِيَدِهِ، وَالضَّارِبُ بِنَعْلِهِ، وَالضَّارِبُ بِثَوْبِهِ، فَلَمَّا انْصَرَفَ قَالَ بَعْضُ الْقَوْمِ أَخْزَاكَ اللَّهُ …  
**Widget preview after:** (none: reminders and full card only)

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 6777: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 6395: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: Widget preview removed. Every cut that fits in 190 characters stops after the beating and before «لا تقولوا هكذا، لا تعينوا عليه الشيطان». The hadith now appears in reminders and on the full card only.

### hadith:bukhari-1337: البخاري 1337 · أبو هريرة رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> " مَا فَعَلَ ذَلِكَ الإِنْسَانُ ". قَالُوا مَاتَ يَا رَسُولَ اللَّهِ. قَالَ " أَفَلاَ آذَنْتُمُونِي ". فَقَالُوا إِنَّهُ كَانَ كَذَا وَكَذَا قِصَّتَهُ. قَالَ فَحَقَرُوا شَأْنَهُ. قَالَ " فَدُلُّونِي عَلَى قَبْرِهِ ". فَأَتَى قَبْرَهُ فَصَلَّى عَلَيْهِ.

**After:**

> أَنَّ أَسْوَدَ ـ رَجُلاً أَوِ امْرَأَةً ـ كَانَ يَقُمُّ الْمَسْجِدَ فَمَاتَ، وَلَمْ يَعْلَمِ النَّبِيُّ صلى الله عليه وسلم بِمَوْتِهِ فَذَكَرَهُ ذَاتَ يَوْمٍ فَقَالَ " مَا فَعَلَ ذَلِكَ الإِنْسَانُ ". قَالُوا مَاتَ يَا رَسُولَ اللَّهِ. قَالَ " أَفَلاَ آذَنْتُمُونِي ". فَقَالُوا إِنَّهُ كَانَ كَذَا وَكَذَا قِصَّتَهُ. قَالَ فَحَقَرُوا شَأْنَهُ. قَالَ " فَدُلُّونِي عَلَى قَبْرِهِ ". فَأَتَى قَبْرَهُ فَصَلَّى عَلَيْهِ.

**Widget preview before:** > " مَا فَعَلَ ذَلِكَ الإِنْسَانُ ". قَالُوا مَاتَ يَا رَسُولَ اللَّهِ. قَالَ " أَفَلاَ آذَنْتُمُونِي ". فَقَالُوا إِنَّهُ كَانَ كَذَا وَكَذَا قِصَّتَهُ. قَالَ فَحَقَرُوا شَأْنَهُ …  
**Widget preview after:** > أَنَّ أَسْوَدَ ـ رَجُلاً أَوِ امْرَأَةً ـ كَانَ يَقُمُّ الْمَسْجِدَ فَمَاتَ …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 1337: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 1272: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:bukhari-5823: البخاري 5823 · أم خالد بنت خالد رضي الله عنها · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> " مَنْ تَرَوْنَ نَكْسُو هَذِهِ ". فَسَكَتَ الْقَوْمُ قَالَ " ائْتُونِي بِأُمِّ خَالِدٍ ". فَأُتِيَ بِهَا تُحْمَلُ فَأَخَذَ الْخَمِيصَةَ بِيَدِهِ فَأَلْبَسَهَا وَقَالَ " أَبْلِي وَأَخْلِقِي ". وَكَانَ فِيهَا عَلَمٌ أَخْضَرُ أَوْ أَصْفَرُ فَقَالَ " يَا أُمَّ خَالِدٍ هَذَا سَنَاهْ ". وَسَنَاهْ بِالْحَبَشِيَّةِ حَسَنٌ.

**After:**

> أُتِيَ النَّبِيُّ صلى الله عليه وسلم بِثِيَابٍ فِيهَا خَمِيصَةٌ سَوْدَاءُ صَغِيرَةٌ فَقَالَ " مَنْ تَرَوْنَ نَكْسُو هَذِهِ ". فَسَكَتَ الْقَوْمُ قَالَ " ائْتُونِي بِأُمِّ خَالِدٍ ". فَأُتِيَ بِهَا تُحْمَلُ فَأَخَذَ الْخَمِيصَةَ بِيَدِهِ فَأَلْبَسَهَا وَقَالَ " أَبْلِي وَأَخْلِقِي ". وَكَانَ فِيهَا عَلَمٌ أَخْضَرُ أَوْ أَصْفَرُ فَقَالَ " يَا أُمَّ خَالِدٍ هَذَا سَنَاهْ ". وَسَنَاهْ بِالْحَبَشِيَّةِ حَسَنٌ.

**Widget preview before:** > " مَنْ تَرَوْنَ نَكْسُو هَذِهِ ". فَسَكَتَ الْقَوْمُ قَالَ " ائْتُونِي بِأُمِّ خَالِدٍ " …  
**Widget preview after:** > أُتِيَ النَّبِيُّ صلى الله عليه وسلم بِثِيَابٍ فِيهَا خَمِيصَةٌ سَوْدَاءُ صَغِيرَةٌ فَقَالَ " مَنْ تَرَوْنَ نَكْسُو هَذِهِ ". فَسَكَتَ الْقَوْمُ قَالَ " ائْتُونِي بِأُمِّ خَالِدٍ " …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 5823: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 5485: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: The two editions word the already-shown part differently («من ترون أن نكسو», «فقال ائتوني»). That part is unchanged, and the restored opening matches both editions.

### hadith:bukhari-2586: البخاري 2586 · النعمان بن بشير رضي الله عنهما · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> إِنِّي نَحَلْتُ ابْنِي هَذَا غُلاَمًا. فَقَالَ " أَكُلَّ وَلَدِكَ نَحَلْتَ مِثْلَهُ ". قَالَ لاَ. قَالَ " فَارْجِعْهُ ".

**After:**

> أَنَّ أَبَاهُ، أَتَى بِهِ إِلَى رَسُولِ اللَّهِ صلى الله عليه وسلم فَقَالَ إِنِّي نَحَلْتُ ابْنِي هَذَا غُلاَمًا. فَقَالَ " أَكُلَّ وَلَدِكَ نَحَلْتَ مِثْلَهُ ". قَالَ لاَ. قَالَ " فَارْجِعْهُ ".

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** > أَنَّ أَبَاهُ، أَتَى بِهِ إِلَى رَسُولِ اللَّهِ صلى الله عليه وسلم فَقَالَ إِنِّي نَحَلْتُ ابْنِي هَذَا غُلاَمًا. فَقَالَ " أَكُلَّ وَلَدِكَ نَحَلْتَ مِثْلَهُ ". قَالَ لاَ …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 2586: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 2446: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:bukhari-5684: البخاري 5684 · أبو سعيد الخدري رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> أَخِي يَشْتَكِي بَطْنَهُ. فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَى الثَّانِيَةَ فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَاهُ فَقَالَ فَعَلْتُ. فَقَالَ " صَدَقَ اللَّهُ، وَكَذَبَ بَطْنُ أَخِيكَ، اسْقِهِ عَسَلاً ". فَسَقَاهُ فَبَرَأَ.

**After:**

> أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ أَخِي يَشْتَكِي بَطْنَهُ. فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَى الثَّانِيَةَ فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَاهُ فَقَالَ فَعَلْتُ. فَقَالَ " صَدَقَ اللَّهُ، وَكَذَبَ بَطْنُ أَخِيكَ، اسْقِهِ عَسَلاً ". فَسَقَاهُ فَبَرَأَ.

**Widget preview before:** > أَخِي يَشْتَكِي بَطْنَهُ. فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَى الثَّانِيَةَ فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَاهُ فَقَالَ فَعَلْتُ …  
**Widget preview after:** > أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ أَخِي يَشْتَكِي بَطْنَهُ. فَقَالَ " اسْقِهِ عَسَلاً ". ثُمَّ أَتَى الثَّانِيَةَ فَقَالَ " اسْقِهِ عَسَلاً " …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 5684: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 5360: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: The two editions word the already-shown part differently (JK has a third «اسقه عسلا» visit). That part is unchanged, and the restored opening matches both editions.

### hadith:bukhari-4959: البخاري 4959 · أنس بن مالك رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (essential).

**Before:**

> النَّبِيُّ صلى الله عليه وسلم لأُبَىٍّ. " إِنَّ اللَّهَ أَمَرَنِي أَنْ أَقْرَأَ عَلَيْكَ {لَمْ يَكُنِ الَّذِينَ كَفَرُوا} ". قَالَ وَسَمَّانِي قَالَ " نَعَمْ ". فَبَكَى.

**After:**

> قَالَ النَّبِيُّ صلى الله عليه وسلم لأُبَىٍّ. " إِنَّ اللَّهَ أَمَرَنِي أَنْ أَقْرَأَ عَلَيْكَ {لَمْ يَكُنِ الَّذِينَ كَفَرُوا} ". قَالَ وَسَمَّانِي قَالَ " نَعَمْ ". فَبَكَى.

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** (none: drawn whole)

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 4959: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 3598: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: Only «قَالَ» was restored. JK gives the verse in full, «من أهل الكتاب», in the part already shown, which is unchanged.

### hadith:muslim-2021: مسلم 2021 · سلمة بن الأكوع رضي الله عنه · صحيح (مسلم)

**Status: FIXED** (essential).

**Before:**

> " كُلْ بِيَمِينِكَ " . قَالَ لاَ أَسْتَطِيعُ قَالَ " لاَ اسْتَطَعْتَ " . مَا مَنَعَهُ إِلاَّ الْكِبْرُ . قَالَ فَمَا رَفَعَهَا إِلَى فِيهِ .

**After:**

> أَنَّ رَجُلاً أَكَلَ عِنْدَ رَسُولِ اللَّهِ صلى الله عليه وسلم بِشِمَالِهِ فَقَالَ " كُلْ بِيَمِينِكَ " . قَالَ لاَ أَسْتَطِيعُ قَالَ " لاَ اسْتَطَعْتَ " . مَا مَنَعَهُ إِلاَّ الْكِبْرُ . قَالَ فَمَا رَفَعَهَا إِلَى فِيهِ .

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** > أَنَّ رَجُلاً أَكَلَ عِنْدَ رَسُولِ اللَّهِ صلى الله عليه وسلم بِشِمَالِهِ فَقَالَ " كُلْ بِيَمِينِكَ " . قَالَ لاَ أَسْتَطِيعُ قَالَ " لاَ اسْتَطَعْتَ " . مَا مَنَعَهُ إِلاَّ الْكِبْرُ …

**Witness 1 (verbatim, vowelled):** hadith-api ara-muslim, record 2021: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 2021: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0261Muslim/0261Muslim.Sahih/0261Muslim.Sahih.JK000109-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:ibnmajah-202: ابن ماجه 202 · أبو الدرداء رضي الله عنه · حسن (الألباني)

**Status: FIXED** (essential).

**Before:**

> " مِنْ شَأْنِهِ أَنْ يَغْفِرَ ذَنْبًا وَيُفَرِّجَ كَرْبًا وَيَرْفَعَ قَوْمًا وَيَخْفِضَ آخَرِينَ " .

**After:**

> عَنِ النَّبِيِّ ـ صلى الله عليه وسلم ـ فِي قَوْلِهِ تَعَالَى {كُلَّ يَوْمٍ هُوَ فِي شَأْنٍ} . قَالَ " مِنْ شَأْنِهِ أَنْ يَغْفِرَ ذَنْبًا وَيُفَرِّجَ كَرْبًا وَيَرْفَعَ قَوْمًا وَيَخْفِضَ آخَرِينَ " .

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** > عَنِ النَّبِيِّ ـ صلى الله عليه وسلم ـ فِي قَوْلِهِ تَعَالَى {كُلَّ يَوْمٍ هُوَ فِي شَأْنٍ} …

**Witness 1 (verbatim, vowelled):** hadith-api ara-ibnmajah, record 202: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-ibnmajah.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 202: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0273IbnMaja/0273IbnMaja.Sunan/0273IbnMaja.Sunan.JK000141-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:abudawud-2530: أبو داود 2530 · أبو سعيد الخدري رضي الله عنه · صحيح (الألباني)

**Status: FIXED** (essential).

**Before:**

> " هَلْ لَكَ أَحَدٌ بِالْيَمَنِ " . قَالَ : أَبَوَاىَ . قَالَ : " أَذِنَا لَكَ " . قَالَ : لاَ . قَالَ : " ارْجِعْ إِلَيْهِمَا فَاسْتَأْذِنْهُمَا، فَإِنْ أَذِنَا لَكَ فَجَاهِدْ، وَإِلاَّ فَبِرَّهُمَا " .

**After:**

> أَنَّ رَجُلاً، هَاجَرَ إِلَى رَسُولِ اللَّهِ صلى الله عليه وسلم مِنَ الْيَمَنِ، فَقَالَ : " هَلْ لَكَ أَحَدٌ بِالْيَمَنِ " . قَالَ : أَبَوَاىَ . قَالَ : " أَذِنَا لَكَ " . قَالَ : لاَ . قَالَ : " ارْجِعْ إِلَيْهِمَا فَاسْتَأْذِنْهُمَا، فَإِنْ أَذِنَا لَكَ فَجَاهِدْ، وَإِلاَّ فَبِرَّهُمَا " .

**Widget preview before:** > " هَلْ لَكَ أَحَدٌ بِالْيَمَنِ " . قَالَ : أَبَوَاىَ . قَالَ : " أَذِنَا لَكَ " . قَالَ : لاَ …  
**Widget preview after:** > أَنَّ رَجُلاً، هَاجَرَ إِلَى رَسُولِ اللَّهِ صلى الله عليه وسلم مِنَ الْيَمَنِ، فَقَالَ : " هَلْ لَكَ أَحَدٌ بِالْيَمَنِ " . قَالَ : أَبَوَاىَ . قَالَ : " أَذِنَا لَكَ " . قَالَ : لاَ …

**Witness 1 (verbatim, vowelled):** hadith-api ara-abudawud, record 2530: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 2530: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0275AbuDawudSijistani/0275AbuDawudSijistani.Sunan/0275AbuDawudSijistani.Sunan.JK000142-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:abudawud-5125: أبو داود 5125 · أنس بن مالك رضي الله عنه · حسن (الألباني)

**Status: FIXED** (essential).

**Before:**

> يَا رَسُولَ اللَّهِ إِنِّي لأُحِبُّ هَذَا . فَقَالَ لَهُ النَّبِيُّ صلى الله عليه وسلم " أَعْلَمْتَهُ " . قَالَ لاَ قَالَ " أَعْلِمْهُ " . قَالَ فَلَحِقَهُ فَقَالَ إِنِّي أُحِبُّكَ فِي اللَّهِ . فَقَالَ أَحَبَّكَ الَّذِي أَحْبَبْتَنِي لَهُ .

**After:**

> أَنَّ رَجُلاً، كَانَ عِنْدَ النَّبِيِّ صلى الله عليه وسلم فَمَرَّ بِهِ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ إِنِّي لأُحِبُّ هَذَا . فَقَالَ لَهُ النَّبِيُّ صلى الله عليه وسلم " أَعْلَمْتَهُ " . قَالَ لاَ قَالَ " أَعْلِمْهُ " . قَالَ فَلَحِقَهُ فَقَالَ إِنِّي أُحِبُّكَ فِي اللَّهِ . فَقَالَ أَحَبَّكَ الَّذِي أَحْبَبْتَنِي لَهُ .

**Widget preview before:** > يَا رَسُولَ اللَّهِ إِنِّي لأُحِبُّ هَذَا . فَقَالَ لَهُ النَّبِيُّ صلى الله عليه وسلم " أَعْلَمْتَهُ " . قَالَ لاَ قَالَ " أَعْلِمْهُ " …  
**Widget preview after:** > أَنَّ رَجُلاً، كَانَ عِنْدَ النَّبِيِّ صلى الله عليه وسلم فَمَرَّ بِهِ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ إِنِّي لأُحِبُّ هَذَا …

**Witness 1 (verbatim, vowelled):** hadith-api ara-abudawud, record 5125: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 5125: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0275AbuDawudSijistani/0275AbuDawudSijistani.Sunan/0275AbuDawudSijistani.Sunan.JK000142-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.


## B. Minor (9)


### hadith:bukhari-1469: البخاري 1469 · أبو سعيد الخدري رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (minor).

**Before:**

> عن أبي سعيد الخدري رضي الله عنه أن رسول الله صلى الله عليه وسلم قال: «ومن يستعفف يعفه الله، ومن يستغن يغنه الله، ومن يتصبر يصبره الله، وما أعطي أحد عطاء خيرًا وأوسع من الصبر»

**After:**

> عن أبي سعيد الخدري رضي الله عنه أن ناسا من الأنصار سألوا رسول الله صلى الله عليه وسلم فأعطاهم، ثم سألوه فأعطاهم، حتى نفد ما عنده فقال: «ما يكون عندي من خير فلن أدخره عنكم، ومن يستعفف يعفه الله، ومن يستغن يغنه الله، ومن يتصبر يصبره الله، وما أعطي أحد عطاء خيرًا وأوسع من الصبر»

Reference: «البخاري 1469 (طرفٌ من الحديث)» → «البخاري 1469»

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** (none: reminders and full card only)

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 1469: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 1400: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: Unvowelled DITHAR style, like the rest of this item. The narration and the opening of the quotation were taken from hadith-api 1469 with the vowel marks removed by script. The DITHAR framing «عن أبي سعيد الخدري رضي الله عنه» and the «» marks are kept. The whole narration is now shown, so the «(طرفٌ من الحديث)» marker was removed from the reference. The book and number are unchanged. The stored English (meaningEn) still covers only the excerpt. It is not shown, because the audit flag is Arabic-only.

### hadith:bukhari-2885: البخاري 2885 · عائشة رضي الله عنها · صحيح (البخاري)

**Status: FIXED** (minor).

**Before:**

> " لَيْتَ رَجُلاً مِنْ أَصْحَابِي صَالِحًا يَحْرُسُنِي اللَّيْلَةَ ". إِذْ سَمِعْنَا صَوْتَ سِلاَحٍ فَقَالَ " مَنْ هَذَا ". فَقَالَ أَنَا سَعْدُ بْنُ أَبِي وَقَّاصٍ، جِئْتُ لأَحْرُسَكَ. وَنَامَ النَّبِيُّ صلى الله عليه وسلم.

**After:**

> كَانَ النَّبِيُّ صلى الله عليه وسلم سَهِرَ فَلَمَّا قَدِمَ الْمَدِينَةَ قَالَ " لَيْتَ رَجُلاً مِنْ أَصْحَابِي صَالِحًا يَحْرُسُنِي اللَّيْلَةَ ". إِذْ سَمِعْنَا صَوْتَ سِلاَحٍ فَقَالَ " مَنْ هَذَا ". فَقَالَ أَنَا سَعْدُ بْنُ أَبِي وَقَّاصٍ، جِئْتُ لأَحْرُسَكَ. وَنَامَ النَّبِيُّ صلى الله عليه وسلم.

**Widget preview before:** > " لَيْتَ رَجُلاً مِنْ أَصْحَابِي صَالِحًا يَحْرُسُنِي اللَّيْلَةَ ". إِذْ سَمِعْنَا صَوْتَ سِلاَحٍ فَقَالَ " مَنْ هَذَا ". فَقَالَ أَنَا سَعْدُ بْنُ أَبِي وَقَّاصٍ، جِئْتُ لأَحْرُسَكَ …  
**Widget preview after:** > كَانَ النَّبِيُّ صلى الله عليه وسلم سَهِرَ فَلَمَّا قَدِمَ الْمَدِينَةَ قَالَ " لَيْتَ رَجُلاً مِنْ أَصْحَابِي صَالِحًا يَحْرُسُنِي اللَّيْلَةَ " …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 2885: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 2729: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:bukhari-5305: البخاري 5305 · أبو هريرة رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (minor).

**Before:**

> يَا رَسُولَ اللَّهِ وُلِدَ لِي غُلاَمٌ أَسْوَدُ. فَقَالَ " هَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " مَا أَلْوَانُهَا ". قَالَ حُمْرٌ. قَالَ " هَلْ فِيهَا مِنْ أَوْرَقَ ". قَالَ نَعَمْ. قَالَ " فَأَنَّى ذَلِكَ ". قَالَ لَعَلَّهُ نَزَعَهُ عِرْقٌ. قَالَ " فَلَعَلَّ ابْنَكَ هَذَا نَزَعَهُ ".

**After:**

> أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ يَا رَسُولَ اللَّهِ وُلِدَ لِي غُلاَمٌ أَسْوَدُ. فَقَالَ " هَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " مَا أَلْوَانُهَا ". قَالَ حُمْرٌ. قَالَ " هَلْ فِيهَا مِنْ أَوْرَقَ ". قَالَ نَعَمْ. قَالَ " فَأَنَّى ذَلِكَ ". قَالَ لَعَلَّهُ نَزَعَهُ عِرْقٌ. قَالَ " فَلَعَلَّ ابْنَكَ هَذَا نَزَعَهُ ".

**Widget preview before:** > يَا رَسُولَ اللَّهِ وُلِدَ لِي غُلاَمٌ أَسْوَدُ. فَقَالَ " هَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " مَا أَلْوَانُهَا ". قَالَ حُمْرٌ. قَالَ " هَلْ فِيهَا مِنْ أَوْرَقَ " …  
**Widget preview after:** > أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ يَا رَسُولَ اللَّهِ وُلِدَ لِي غُلاَمٌ أَسْوَدُ. فَقَالَ " هَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " مَا أَلْوَانُهَا " …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 5305: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 4999: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:bukhari-6165: البخاري 6165 · أبو سعيد الخدري رضي الله عنه · صحيح (البخاري)

**Status: FIXED** (minor).

**Before:**

> يَا رَسُولَ اللَّهِ أَخْبِرْنِي عَنِ الْهِجْرَةِ. فَقَالَ " وَيْحَكَ إِنَّ شَأْنَ الْهِجْرَةِ شَدِيدٌ، فَهَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " فَهَلْ تُؤَدِّي صَدَقَتَهَا ". قَالَ نَعَمْ. قَالَ " فَاعْمَلْ مِنْ وَرَاءِ الْبِحَارِ، فَإِنَّ اللَّهَ لَنْ يَتِرَكَ مِنْ عَمَلِكَ شَيْئًا ".

**After:**

> أَنَّ أَعْرَابِيًّا قَالَ يَا رَسُولَ اللَّهِ أَخْبِرْنِي عَنِ الْهِجْرَةِ. فَقَالَ " وَيْحَكَ إِنَّ شَأْنَ الْهِجْرَةِ شَدِيدٌ، فَهَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " فَهَلْ تُؤَدِّي صَدَقَتَهَا ". قَالَ نَعَمْ. قَالَ " فَاعْمَلْ مِنْ وَرَاءِ الْبِحَارِ، فَإِنَّ اللَّهَ لَنْ يَتِرَكَ مِنْ عَمَلِكَ شَيْئًا ".

**Widget preview before:** > يَا رَسُولَ اللَّهِ أَخْبِرْنِي عَنِ الْهِجْرَةِ. فَقَالَ " وَيْحَكَ إِنَّ شَأْنَ الْهِجْرَةِ شَدِيدٌ، فَهَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ. قَالَ " فَهَلْ تُؤَدِّي صَدَقَتَهَا " …  
**Widget preview after:** > أَنَّ أَعْرَابِيًّا قَالَ يَا رَسُولَ اللَّهِ أَخْبِرْنِي عَنِ الْهِجْرَةِ. فَقَالَ " وَيْحَكَ إِنَّ شَأْنَ الْهِجْرَةِ شَدِيدٌ، فَهَلْ لَكَ مِنْ إِبِلٍ ". قَالَ نَعَمْ …

**Witness 1 (verbatim, vowelled):** hadith-api ara-bukhari, record 6165: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-bukhari.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 5813: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0256Bukhari/0256Bukhari.Sahih/0256Bukhari.Sahih.JK000110-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:muslim-1888: مسلم 1888 · أبو سعيد الخدري رضي الله عنه · صحيح (مسلم)

**Status: FIXED** (minor).

**Before:**

> أَىُّ النَّاسِ أَفْضَلُ فَقَالَ " رَجُلٌ يُجَاهِدُ فِي سَبِيلِ اللَّهِ بِمَالِهِ وَنَفْسِهِ " قَالَ ثُمَّ مَنْ قَالَ " مُؤْمِنٌ فِي شِعْبٍ مِنَ الشِّعَابِ يَعْبُدُ اللَّهَ رَبَّهُ وَيَدَعُ النَّاسَ مِنْ شَرِّهِ " .

**After:**

> أَنَّ رَجُلاً، أَتَى النَّبِيَّ صلى الله عليه وسلم فَقَالَ أَىُّ النَّاسِ أَفْضَلُ فَقَالَ " رَجُلٌ يُجَاهِدُ فِي سَبِيلِ اللَّهِ بِمَالِهِ وَنَفْسِهِ " قَالَ ثُمَّ مَنْ قَالَ " مُؤْمِنٌ فِي شِعْبٍ مِنَ الشِّعَابِ يَعْبُدُ اللَّهَ رَبَّهُ وَيَدَعُ النَّاسَ مِنْ شَرِّهِ " .

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** (none: reminders and full card only)

**Witness 1 (verbatim, vowelled):** hadith-api ara-muslim, record 1888: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-muslim.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 1888: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0261Muslim/0261Muslim.Sahih/0261Muslim.Sahih.JK000109-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: There is no clean cut within 190 characters, so there is still no widget preview (it was already card-only before).

### hadith:ibnmajah-3845: ابن ماجه 3845 · طارق، والد سعد بن طارق الأشجعي رضي الله عنه · صحيح (الألباني)

**Status: FIXED** (minor).

**Before:**

> يَا رَسُولَ اللَّهِ كَيْفَ أَقُولُ حِينَ أَسْأَلُ رَبِّي قَالَ " قُلِ اللَّهُمَّ اغْفِرْ لِي وَارْحَمْنِي وَعَافِنِي وَارْزُقْنِي " . وَجَمَعَ أَصَابِعَهُ الأَرْبَعَ إِلاَّ الإِبْهَامَ " فَإِنَّ هَؤُلاَءِ يَجْمَعْنَ لَكَ دِينَكَ وَدُنْيَاكَ " .

**After:**

> أَنَّهُ سَمِعَ النَّبِيَّ ـ صلى الله عليه وسلم ـ وَقَدْ أَتَاهُ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ كَيْفَ أَقُولُ حِينَ أَسْأَلُ رَبِّي قَالَ " قُلِ اللَّهُمَّ اغْفِرْ لِي وَارْحَمْنِي وَعَافِنِي وَارْزُقْنِي " . وَجَمَعَ أَصَابِعَهُ الأَرْبَعَ إِلاَّ الإِبْهَامَ " فَإِنَّ هَؤُلاَءِ يَجْمَعْنَ لَكَ دِينَكَ وَدُنْيَاكَ " .

**Widget preview before:** > يَا رَسُولَ اللَّهِ كَيْفَ أَقُولُ حِينَ أَسْأَلُ رَبِّي قَالَ " قُلِ اللَّهُمَّ اغْفِرْ لِي وَارْحَمْنِي وَعَافِنِي وَارْزُقْنِي " …  
**Widget preview after:** (none: reminders and full card only)

**Witness 1 (verbatim, vowelled):** hadith-api ara-ibnmajah, record 3845: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-ibnmajah.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 3845: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0273IbnMaja/0273IbnMaja.Sunan/0273IbnMaja.Sunan.JK000141-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

Note: Widget preview removed. The restored text has no punctuation-safe cut within 190 characters. The hadith now appears in reminders and on the full card only.

### hadith:nasai-3104: النسائي 3104 · جاهمة السلمي رضي الله عنه · حسن صحيح (الألباني)

**Status: FIXED** (minor).

**Before:**

> يَا رَسُولَ اللَّهِ أَرَدْتُ أَنْ أَغْزُوَ وَقَدْ جِئْتُ أَسْتَشِيرُكَ . فَقَالَ " هَلْ لَكَ مِنْ أُمٍّ " . قَالَ نَعَمْ . قَالَ " فَالْزَمْهَا فَإِنَّ الْجَنَّةَ تَحْتَ رِجْلَيْهَا " .

**After:**

> أَنَّ جَاهِمَةَ، جَاءَ إِلَى النَّبِيِّ صلى الله عليه وسلم فَقَالَ يَا رَسُولَ اللَّهِ أَرَدْتُ أَنْ أَغْزُوَ وَقَدْ جِئْتُ أَسْتَشِيرُكَ . فَقَالَ " هَلْ لَكَ مِنْ أُمٍّ " . قَالَ نَعَمْ . قَالَ " فَالْزَمْهَا فَإِنَّ الْجَنَّةَ تَحْتَ رِجْلَيْهَا " .

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** > أَنَّ جَاهِمَةَ، جَاءَ إِلَى النَّبِيِّ صلى الله عليه وسلم فَقَالَ يَا رَسُولَ اللَّهِ أَرَدْتُ أَنْ أَغْزُوَ وَقَدْ جِئْتُ أَسْتَشِيرُكَ . فَقَالَ " هَلْ لَكَ مِنْ أُمٍّ " . قَالَ نَعَمْ …

**Witness 1 (verbatim, vowelled):** hadith-api ara-nasai, record 3104: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-nasai.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 3104: https://raw.githubusercontent.com/OpenITI/0325AH/master/data/0303Nasai/0303Nasai.SunanSughra/0303Nasai.SunanSughra.JK000130-ara1.mARkdown. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:abudawud-3450: أبو داود 3450 · أبو هريرة رضي الله عنه · صحيح (الألباني)

**Status: FIXED** (minor).

**Before:**

> يَا رَسُولَ اللَّهِ سَعِّرْ . فَقَالَ " بَلْ أَدْعُو " . ثُمَّ جَاءَهُ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ سَعِّرْ فَقَالَ " بَلِ اللَّهُ يَخْفِضُ وَيَرْفَعُ وَإِنِّي لأَرْجُو أَنْ أَلْقَى اللَّهَ وَلَيْسَ لأَحَدٍ عِنْدِي مَظْلَمَةٌ " .

**After:**

> أَنَّ رَجُلاً، جَاءَ فَقَالَ يَا رَسُولَ اللَّهِ سَعِّرْ . فَقَالَ " بَلْ أَدْعُو " . ثُمَّ جَاءَهُ رَجُلٌ فَقَالَ يَا رَسُولَ اللَّهِ سَعِّرْ فَقَالَ " بَلِ اللَّهُ يَخْفِضُ وَيَرْفَعُ وَإِنِّي لأَرْجُو أَنْ أَلْقَى اللَّهَ وَلَيْسَ لأَحَدٍ عِنْدِي مَظْلَمَةٌ " .

**Widget preview before:** (none: drawn whole, or card-only)  
**Widget preview after:** > أَنَّ رَجُلاً، جَاءَ فَقَالَ يَا رَسُولَ اللَّهِ سَعِّرْ . فَقَالَ " بَلْ أَدْعُو " …

**Witness 1 (verbatim, vowelled):** hadith-api ara-abudawud, record 3450: https://cdn.jsdelivr.net/gh/fawazahmed0/hadith-api@1/editions/ara-abudawud.json  
**Witness 2 (independent printed-edition transcription):** OpenITI JK, paragraph 3450: https://raw.githubusercontent.com/OpenITI/0275AH/master/data/0275AbuDawudSijistani/0275AbuDawudSijistani.Sunan/0275AbuDawudSijistani.Sunan.JK000142-ara1. The restored opening and the first words of the shown text occur together, word for word, ignoring vowel marks and honorific spelling.

### hadith:abudawud-5111: أبو داود 5111 · أبو هريرة رضي الله عنه · صحيح (الألباني)

**Status: UNCHANGED, flagged for review.** The source record itself has no earlier context: in hadith-api the narration starts «قَالَ جَاءَهُ نَاسٌ مِنْ أَصْحَابِهِ», right after Abu Hurayra's name. The «جاءه» refers to the Prophet ﷺ. He is not named before it, but the very next words address him as «يا رسول الله», so the meaning is clear. Clarifying it would mean adding words that are not in the source, so nothing was changed. A reviewer could decide whether to add a framing line such as the narrator's name.

> جَاءَهُ نَاسٌ مِنْ أَصْحَابِهِ فَقَالُوا يَا رَسُولَ اللَّهِ نَجِدُ فِي أَنْفُسِنَا الشَّىْءَ نُعْظِمُ أَنْ نَتَكَلَّمَ بِهِ أَوِ الْكَلاَمَ بِهِ مَا نُحِبُّ أَنَّ لَنَا وَأَنَّا تَكَلَّمْنَا بِهِ . قَالَ " أَوَقَدْ وَجَدْتُمُوهُ " . قَالُوا نَعَمْ . قَالَ " ذَاكَ صَرِيحُ الإِيمَانِ " .
## Widget effects (Arabic; English widget strings unchanged, 75 → 75)
- Left the widget: bukhari-6777 (no cut avoids a misleading excerpt) and ibnmajah-3845 (no clean cut). Both still appear in reminders and on the full card.
- bukhari-1469 also left the widget. Its restored text is 276 characters, over the widget's 190, and this item type (the older enriched hadiths) has no previews. It still appears in reminders and on the full card. Revert this item if keeping it on the widget matters more than the restored context.
- Joined the widget: abudawud-3450 (now has a preview).
- The Android contract fixture `android/app/src/test/resources/widget-native-items.json` was regenerated with the documented `WRITE_WIDGET_FIXTURE=1` step. It went from 270 to 268 Arabic strings. Only the restored hadiths changed, and the order of all other items is the same. The Android JVM test itself was not run.

## Verification
- Independent recheck (`recheck.py`, a separate script from the one that built the texts): the 263 hadith items were re-exported from the live code. Exactly the 21 intended items changed, and only textAr, widgetPreviewAr and the review note changed in them (plus the «طرف» marker on 1469). Every new text is verbatim in hadith-api and found in OpenITI. Narrator, source, grade, grader, URL, English and comments are unchanged.
- `git diff`, line types in widgetContent.ts: 21 textAr, 20 reviewNote, preview lines, and 1 reference line (1469). Nothing else.
- `npx tsc -b`: pass. `npm run lint`: exit 0. The warnings are pre-existing, in files not touched here.
- `npm test`: 2672 passed, 1 failed. The failure (`App.navigation.test.tsx`, «مختارات اليوم», a Qur'anic dua's «﴿﴾» marks) is pre-existing: it fails the same way on an untouched copy of HEAD.
- Test change: `openHadithData.test.tsx` now expects 46 batch items in the widget instead of 47, with a comment explaining why.
- Not done: device check, Android JVM test run, commit or push.

## Follow-up: Bukhari 1469 kept on the widget (2026-11-27)
- **Preview** (widgetPreviewAr), 157 characters, built by script from the item's verified text. It is three pieces, each word for word and in order: the opening up to «صلى الله عليه وسلم», «فقال: «», and the closing words from «ومن يتصبر» to the end. Each cut is marked «…». It names the narrator and the Prophet ﷺ and ends where the hadith ends. Text, narrator, source, reference, grade and comments are unchanged.
- **Layout:** the first «…» is attached to «وسلم» with no space. The widget's mark binding (`bindDetachedMarks`) doesn't cover «…», and in an approximate render at 330, 300 and 260 px a spaced «…» wrapped to the start of a line. Changing the binding itself would also change the other previewed hadiths' widget text, so it was left alone.
- **Tap:** no code change was needed. The widget's tap sends the item's full text (RemindersScheduler.openIntent → ReminderOpen.of uses `item.text`). The app matches it to the library item and opens the full card with the whole narration, its source line (reference) and grade. Checked by test and in a browser render (`hadith-context-restoration-2026-11-27/bukhari-1469-full-card.png`).
- **Tests:**
  - New: `src/data/bukhari1469Preview.test.tsx`, covering the preview's pieces, length and drawability, its place in the widget's rotation, the native widget text vs the full text, the tap opening the library item, and the full card's text, reference, grade and RTL.
  - Updated to accept this one marked-excerpt form, checked just as strictly: `src/lib/widgetFeed.test.ts`, `android/.../WidgetNativeContractTest.kt` and `src/data/openHadithData.test.tsx` (its rule that only the batch has previews).
  - Android fixture regenerated: only 1469 changed (ar 268 → 269).
- **Results:**
  - `tsc -b`: pass. `npm run lint`: exit 0.
  - `npm test`: 2678 passed, 1 failed. The failure is the same pre-existing `App.navigation.test.tsx` one.
  - Android JVM reminder tests (`./gradlew --offline :app:testDebugUnitTest --tests 'com.dithar.app.reminders.*'`, JDK 21): 134/134 pass.
- **Not verified:** the real Android widget on a phone. The widget render in `bukhari-1469-widget-approx.png` uses the app's fonts in a browser; it is not the native widget. Phone checks: the widget shows the preview with no line starting on a stray mark, and tapping it opens the full hadith.
