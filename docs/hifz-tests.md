# «اختبر محفوظك»: memorization tests (Phase 5)

Written 2026-12-04. The code is the reference; this page explains it.

## Files

| File | Role |
|---|---|
| `src/lib/hifzTestCues.ts` | The boundary cues: the starting verse's opening words and the ending verse's final words, read from the Tanzil text |
| `src/lib/hifzTests.ts` | Passages, selection per test kind, sessions, observations, preferences, suggestions, progress, storage (`dithar:hifz:tests:v1`) and the link to the plan (`testSignalsForPlan`, `applyTestResults`) |
| `src/data/hifzTestLabels.ts` | Arabic and English copy; the five responses and seven places of difficulty as the user worded them |
| `src/components/HifzTestsScreen.tsx` + `hifzTests.css` | Home (kinds, suggestion, preferences), a test in progress («الصفحة المغطّاة»), done, history and progress |
| Changes elsewhere | `HifzScreen.tsx` (outlined entry card), `HifzPlanScreen.tsx` (results applied on opening, lighter-amount offer, «اختبر استدعاءه» on a finished new task), `hifzPlanModel.ts` (optional fields), `App.tsx` (route `hifz-tests`), `hifzPlanLabels.ts` (a «مقطع» count; footnote «لا يتحقّق من حفظك») |
| Tests | `src/lib/hifzTests.test.ts` (23), `src/lib/hifzTestCues.test.ts` (13), `src/components/HifzTestsScreen.ui.test.tsx` (12) |

## What a passage is

A passage is one surah's **registered** verses on one Mushaf page. Selection starts from the Phase 3 map, through `memorizedByPage`, so:
- unregistered verses are never included;
- a partial surah stays partial;
- a registered stretch that crosses a page break becomes two passages.

Before a test starts, every passage is checked again with `isRegistered`. History is kept per place (surah on a page), so editing a range in «محفوظي» keeps the place's history.

## Kinds and selection

| Kind | Size | How passages are chosen |
|---|---|---|
| after-new | up to 3 | The plan's new-memorization sessions of the last 7 days (not «لم أتمكن»), cut to registered verses and split by page |
| periodic | 4 | Scored: needed help last time (+4), hesitation or mistakes (+2.5), an open observation (+2.5), page difficulty in the plan (up to +4), due in the plan (+3), days since last seen (up to +3). Highest first, and the last slot always goes to a steady passage, so it is never only weak ones |
| weekly | 5 | Spread: the memorized pages are cut into 5 stretches, and each gives the passage that has waited longest |
| monthly | 10 | The same spread over 10 stretches. Never the whole Qur'an |
| random | 1 | Uniform among passages not seen in the last 3 days. «مقطع آخر» skips it and draws another, never one already in the session |
| daily-check | 1 | D11 (Phase 6, 2026-12-06): one of the day's optional short recalls, started from «خطتي» on the passage tapped there (`dailyChecks`, `startDailyCheck`). Scored like `periodic`, each on its own page, with pages revised in today's plan last. At most `checksPerDay` (0–3) a day, including those already done. Not listed on the tests home |

A passage seen (answered or skipped) in the last 3 days is passed over while anything else is left.

## The test

1. The reference: the surah, **the starting verse number only**, the page, and why it was chosen. The ending verse number is never shown before the reveal.
2. The covered page holds the place of the text and shows the boundary cues (below).
3. «أظهر النص» reveals the text in the same frame, instantly. The text comes from `lib/quranText.ts` (`verseForSharing`), in Scheherazade New like the reader's verse text. Nothing is stored.
4. The user chooses one of the five responses.
5. Optional: the places of difficulty (7 chips), the verses (tap one verse, or the first and then the last), and a private note.
6. «احفظ وتابع». The save bar stays in reach once a response is chosen.

**At any time:**
- «تخطَّ هذا المقطع»: no response is recorded, and nothing counts against the user.
- «أنهِ الاختبار»: what was rated is kept, and passages not reached stay unanswered, never marked as missed.

A response can only be saved after the text was revealed, and only once.

## Boundary cues (`hifzTestCues.ts`)

Before the reveal, the user knows exactly where to start and which words to reach:

- **Start:** «ابدأ من الآية N» and the first three words of that verse. In a one-verse passage, the opening stops before the stopping cue where the verse is long enough.
- **Stop («وانتهِ عند:»):** a phrase that ends the passage and occurs exactly once in it, so it is never ambiguous.
  - Normally the final two words of the ending verse.
  - If those two also occur earlier in the selected passage, the final three.
  - If even three recur (refrains such as al-Rahman's or al-Shu'ara's), the phrase extends back one word at a time, across verse ends if needed, until it occurs only once. No count and no verse number is ever shown.
  - An ending verse of one word is shown with the word before it, so the stop is never a lone word. The exception is a passage that is a single one-word verse, where start and stop are that word.
  - Where the phrase crosses a verse end, a plain gold ring (read as «نهاية آية», with no number) marks it, and a note says the passage ends with the last word.
- **Exact words:** every word is a token of `verseForSharing`'s text (Tanzil Uthmani), unchanged. Standalone pause marks are not shown as words, and the basmala heading a surah is not counted as its verse 1.
- **Ambiguity check:** the comparison strips the diacritics, so it is stricter than an exact match. This check only decides how many words to show; it never changes what is displayed.
- **After the attempt:** «أظهر النص» replaces the cues with the whole selected passage, verse by verse.

Measured on 2026-12-04 over every possible one-page passage (42,728); every stop occurs exactly once in its passage:
- 41,657 stop with two words, 214 with three, and 829 need more than three.
- 612 stops cross a verse end.
- 28 are a single one-word verse (a one-word stop).
- The longest stop is 21 words (al-Shu'ara 160–180 and 161–180, where verse 180 repeats as each prophet's refrain). Long stops come from refrains in al-Shu'ara, al-Qamar, al-Rahman and al-Mursalat.

## Observations

- An observation is attached to one answered item.
- Its verses are clamped to that passage, so it can never cover a whole surah unless the passage is the whole surah.
- The user can edit an observation or remove it from the history. A removed observation is kept with `removedAt` and is no longer used.
- Nothing is inferred: observations come only from the user.

## Effect on the plan (Phase 4)

Test history stays in its own store and is never written into a page's revision history (`UnitState.history`), so a test is never counted as a revision. When «خطتي» opens, or a result is saved, `applyTestResults` passes new results to the plan, page by page:

**Since 2026-12-06 (user decision 8), a result is a signal, never a date change.** Until then a single «احتجت إلى النظر» or «لم أتمكن» brought the page's next revision to tomorrow, and «أخطاء بسيطة» or repeated hesitation within 3 days. Dates already moved that way stay as they were.

| The user's results on a page | Effect |
|---|---|
| «احتجت إلى النظر» or «لم أتمكن» | Difficulty +1 (+1.5 for «لم أتمكن»), so the page moves up the queue; the result is kept as a difficult recall signal (`recallDifficulties`) |
| «كانت هناك أخطاء بسيطة» (latest) | Difficulty +0.5 |
| «ترددت ثم أكملت» twice in the last three | Difficulty +0.5 (a single hesitation changes nothing) |
| «دون مساعدة» in each of the last three, on at least two different days | Difficulty −0.5 (lower in the queue) |

**The weak queue (Phase 4A rule, unchanged):** two difficult results within 14 days bring a page into the weak-passage queue. Difficult recall signals from tests (and from «صلاتك من محفوظك») count toward those two alongside difficult revisions. The page leaves after 2 successful revisions in a row that come after its latest signal. The queue stays within its share of the day, so the change is gradual.

**Limits on the plan:**
- **No date change from tests:** today's plan is never rewritten, and no due date moves, nearer or later.
- **Never "mastered":** no phase change and no longer interval comes from tests.
- **Each result counts once:** `testsAppliedAt` records what has been applied.
- **Logged:** every effect goes to `testEffects` (with `dueFrom` equal to `dueTo`).

**The workload:**
- If two of the last three after-new results needed help (since the last amount change), the plan **offers** a lighter amount: «هل تحب تخفيف المقدار قليلًا لفترة؟»
- «نعم، خفّفه» steps the amount down as a user adjustment. «ليس الآن» records `decreaseDeclinedAt`, and only later results can offer it again.
- The amount never changes by itself because of tests.

## Progress (user-reported)

All of it is labelled «بحسب تقديرك».
- **«تقول إنك تستدعيها بثقة»:** the last two results were «دون مساعدة» and no observation is open.
- **«ذكرتَ أنها تحتاج مزيد مراجعة»:**
  - the latest result needed help or had mistakes;
  - or two of the last three were not «دون مساعدة»;
  - or an observation is open.
- **«كيف تغيّر تقديرك»:** the first and latest response, in words.
- **«آخر الاختبارات»:** each session with its date, kind, any early end, and each passage's response or skip. Observations are shown here, where they can be edited or removed.

There are no percentages, scores, streaks or rankings.

## Preferences

- **Suggestions:** on by default. When off, the weekly and monthly switches hide.
- **Weekly and monthly:** both on by default.
- **Where suggestions appear:**
  - after-new: on the day something was memorized;
  - weekly: 7 days after the last weekly or monthly test;
  - monthly: 30 days after the last.
- **No notifications:** a suggestion is only a quiet line on the tests screen. Every change of preference is kept in `prefsHistory`.

## Storage (`dithar:hifz:tests:v1`)

Stored:
- `sessions`: kind, day, start, end, whether it ended early, and items. Each item has the verse reference, page, reason, status, whether the text was revealed, the response, time, observation id and the plan task it relates to that day;
- `observations`;
- `prefs` and `prefsHistory`.

At most 400 sessions are kept. Verse references only: the store never holds Qur'an text, as a test checks. The Phase 1–4 keys are only read, except the plan's new optional fields `testsAppliedAt`, `decreaseOffered`, `decreaseDeclinedAt` and `testEffects`, and its `reschedules`.

## Limitations

- **Self-reports, not verification:** every response is the user's own report. Nothing checks recitation, and there is no microphone, by design.
- **One page per passage:** a passage never crosses a page break, so a long registered stretch is tested in page-sized parts.
- **No session is resumed:** a test interrupted by leaving the screen ends there. What was rated is kept.
- **Not tried on a phone:** the screens were checked in jsdom and in Chromium renders.
