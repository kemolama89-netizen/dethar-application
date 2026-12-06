# «صلاتك من محفوظك» (Phase 6, 2026-12-06)

An optional suggestion of **one** passage the user has registered in «محفوظي», to recite in prayer if they wish. The rules are the user's approved decisions 1–7 (2026-12-06).

## Files

- `src/lib/hifzPrayer.ts`: passages, the modes, recording and the plan signal. Pure functions plus storage.
- `src/components/HifzPrayerScreen.tsx`: the screen.
- `src/components/HifzScreen.tsx`: the hub card, and the line that brings it back once hidden.
- `src/data/hifzPrayerLabels.ts`: the Arabic and English text.
- Tests:
  - `src/lib/hifzPrayer.test.ts`
  - `src/components/HifzPrayerScreen.ui.test.tsx`

## Where it lives

- The card is in «الحفظ والمراجعة», after «اختبر محفوظك», outlined at the same weight as it, never a solid card.
- It shows only when something is registered. There is no home card and no tab.
- «إخفاء هذه البطاقة» on the screen hides it. One quiet line in the hub brings it back.
- **No notifications.** There is no link to prayer times, the adhan or reminders.

## The passages

The source is the registered map only, which is authoritative:
- **A whole surah**, when every verse of it is registered.
- **Otherwise**, each run of consecutive registered verses within one surah. Adjacent or overlapping ranges join into one passage.
- **Never** an unregistered verse, and never an assumed whole page or surah.
- **No length limit**, and nothing about which rak'ah.
- **One passage at a time.** «اقترح غيره» walks to the next one, and «ليس الآن» leaves.

## The modes

The mode is one line on the screen, which opens the choice. The three modes:
- **«بالترتيب» (default):** Mushaf order, continuing after the last passage recited, and wrapping round.
- **«عشوائي»:** any registered passage. The last one recited comes last.
- **«ما يحتاج عناية»:** DITHAR's own ranking, labelled so. It is not a religious rule. The score adds up:
  - the plan's difficulty for the passage's pages;
  - its «يحتاج مراجعة» status;
  - its recent hesitations in this feature (14 days);
  - the time since it was last revised or recited.

## The answers

The answers are folded behind «بعد صلاتك، إن شئت» until tapped:
- **«قرأته من حفظي بسهولة»:** recorded as an additional recall.
- **«تردّدت أو احتجت إلى تصحيح»:** recorded with a difficulty signal.
- **«لم أقرأه»:** records nothing.

The passage on screen is remembered for the day (`shown`), so coming back after the prayer shows it again with the answers open.

## What a recitation does, and does not, do

- **It is not a revision.** It never reaches the coverage round, and it never moves, postpones or replaces a scheduled revision.
- **It never changes a status.** The «محفوظي» status and the plan's history are untouched.
- **"Easy"** stays in this feature's own log only.
- **"Hesitated"** reaches the plan the next time it opens (`applyPrayerResults`, applied once through `prayerAppliedAt`):
  - each page of the passage gets difficulty +0.5, so it moves up the revision order a little;
  - it gets a signal in `recallDifficulties` (source `prayer`).
- **No date changes from one session.** Two difficult signals or results within 14 days bring the page into the weak queue, which is the gradual route (see `docs/hifz-plan.md`).
- **The daily reminder** reads the same signal when it prepares its days.

## Storage (`dithar:hifz:prayer:v1`)

`{ enabled, mode, lastKey, shown, events[] }`. Each event holds `{ id, at, day, surah, from, to, result }`:
- verse references only, never Qur'an text;
- at most 400 events kept.

Loading keeps valid entries and drops invalid ones. Saving tells the plan's listeners (`notifyHifzChanged`).

## The opening shown

«أوله:» shows the first three words of the passage's first verse, byte for byte from the app's Tanzil text (`openingWords` in `hifzTestCues.ts`):
- whole words, with all marks kept;
- no ellipsis;
- never retyped.

When the text can't load, the screen says so instead of showing a partial cue.

## Wording

- **Optional:** the screen says it is DITHAR's suggestion only and not a condition of prayer. This note comes before the passage.
- **Nothing gamified:** no streaks, points, counts, praise or obligation wording.
- **Tested:** the UI test checks that the screen never mentions the adhan or prayer times, and uses no obligation words.
