# «خطتي»: the memorization and revision plan (Phase 4)

Written 2026-12-04. The code is the reference; this page explains it.

## Files

| File | Role |
|---|---|
| `src/lib/hifzPlanModel.ts` | Types, constants, verse and page weights, storage (`dithar:hifz:plan:v1`) |
| `src/lib/hifzPlanEngine.ts` | All scheduling: units, new memorization, the day's plan per method, recording outcomes, trends, feasibility, estimates, user controls |
| `src/lib/hifzAssessmentPassages.ts` | The optional first estimate's passages, as verse references only |
| `src/data/hifzPlanLabels.ts` | Arabic and English copy, with Arabic number agreement (`count`, `duration`) |
| `src/components/HifzPlanScreen.tsx` | Setup, proposal, day plan and adjustment views |
| `src/components/HifzAssessment.tsx` | The optional first estimate (text from `lib/quranText.ts`, never typed) |
| Tests | `src/lib/hifzPlanEngine.test.ts` (19), `src/components/HifzPlanScreen.ui.test.tsx` (7), additions in `HifzScreen.ui.test.tsx` and `App.navigation.test.tsx` |

The screen is reached from the «الحفظ والمراجعة» journey, through the «خطتي اليوم» card. That card shows once Phase 1 is complete and a method is chosen. The route is `"hifz-plan"`.

## Inputs

- **Phase 1 answers** (`dithar:hifz:onboarding:v1`):
  - The situation, the start point and connectedness give the order of new memorization when it can be derived.
  - `whole` means there is no new memorization.
  - `wish: consolidate` and `returnWish: restore` mean new memorization starts paused.
  - `start-small` and `needs-help` mean the starting amount is one step lower.
- **Phase 2 method** (`dithar:hifz:method:v1`). The plan refuses to start without one.
- **Phase 3 map** (`dithar:hifz:memorized:v1`) is the source of truth. Only registered verses are ever revised.
- **Setup asks only what is missing:**
  - daily minutes, always;
  - then, if new memorization is possible: days per week, a target timeframe (optional), the order if it is not already known, and the optional estimate.
  - Every answer is saved as given (`setupDraft`) and can be changed by tapping it.

## The unit of revision

The unit of revision is one Mushaf page, limited to its registered verses (`memorizedByPage`). Each page has its own state: `UnitState` with phase, stage, interval, due day, difficulty, streak, entry day and its own history.

A page seen for the first time is seeded from its most cautious Phase 3 status:

| Phase 3 status | Seeded as |
|---|---|
| new | recent, stage 1 |
| consolidating | recent, stage 2 |
| good | stable, due dates spread over the cycle |
| needs-review | stable, difficulty 2, due now |

## Recording outcomes

The user's own ratings are «بسهولة», «لكن احتجت وقتًا», «ترددت», «احتجت إلى النظر», «لم أتمكن» (`easy`/`ok`/`hesitated`/`looked`/`failed`).

**Recent pages** move along a 1, 3, 7, 14, 30-day ladder (`RECENT_LADDER`):

| Rating | Effect |
|---|---|
| easy, ok | one stage up |
| hesitated | same stage, sooner |
| looked | one stage down, due tomorrow, difficulty +1 |
| failed | back to the start, due tomorrow, difficulty +2 |

A page becomes stable only after the end of the ladder with at least two successes in a row. One success never does it.

**Stable pages**, by method:
- **Balanced:** success means the fixed cycle; hesitation means at most 7 days; looking means 3 days; failure means back to the recent ladder.
- **Adaptive:** the page's interval is multiplied by 1.6 (easy) or 1.25 (ok), up to 90 days. Hesitated multiplies it by 0.6; looked by 0.4. Failed sends the page back to the ladder.

**Never counted:**
- Opening a page, postponing it or missing it is never recorded as a revision.
- Postponing moves the page to tomorrow and is logged in `reschedules`.
- A missed day simply leaves pages due.

**Prioritising due pages:** difficulty × 2, plus overdue days ÷ interval, then page order.

**No backlog:** each day takes only what fits the daily time. In Balanced and Five Fortresses, it also takes at most about 1.5 × (pages ÷ cycle). Whatever doesn't fit comes on later days. Returning after days away gives a normal day, not a heap.

## New memorization

- **Order:** backward (an-Nas toward al-Baqarah, verses ascending inside each surah) or forward from a verse. Registered verses are skipped. A session has at least one verse and touches at most 3 surahs.
- **Which days:** only on days when fewer sessions than the days-per-week setting were done in the last 7 days, and never while paused.
- **Starting amount:**
  - Daily time × the method's share, raised up to half the day when revision needs little time. This is divided by minutes per page.
  - Minutes per page is 60 by default (conservative), or the estimate's value.
  - Amounts move in steps of ⅛, ¼, ⅓, ½, ¾, 1, 1½ and 2 pages. Five Fortresses is capped at one page, the author's example.
- **The day's cap:** at most half of the daily time, or a quarter while recent pages are unstable.
- **After the user rates a new passage:**
  - Any rating except «لم أتمكن من حفظه بعد» adds the passage to the Phase 3 map, as «جديد» with today's date. Its pages start the ladder at stage 0, due tomorrow.
  - «لم أتمكن» adds nothing, and the same passage is offered again («نعود إليه بهدوء»).
- **Gentle return:** after 3 or more days away, that day's amount is one step lower, with a welcome note. There is no guilt and no catch-up.

## Trends, never single sessions (`applyTrends`)

**Struggle:** 2 or more of the last 3 sessions (since the last amount change) rated looked or failed. The amount goes one step down, logged as by DITHAR with the reason `struggle`.

**Steady:** the last 4 sessions all easy or ok, at least 2 of them easy, and no difficult recent revisions this week. Then:
- **Adaptive** steps up by itself, logged as `steady`.
- **Balanced and Five Fortresses** only offer it («هل تحب زيادة المقدار قليلًا؟»). The user decides.

**Recent pages unstable:** 3 or more difficult recent revisions in 7 days. Their revision comes first. Adaptive also holds new memorization for that day and says so.

## How each method shapes the day

### Balanced (`balanced-review`)

Three sections:
- **«الحفظ الجديد» (optional in this method).** New memorization takes the smallest share, at least 1/3 of the day.
- **«تثبيت المحفوظ الجديد»: the ladder.**
- **«مراجعة المحفوظ السابق».** Since Phase 4A (2026-12-05), the portion comes from the coverage bookmark (decision A): stable pages in Mushaf order, only their verses not yet covered this round.
  - **Size:** at least the cycle's share (stable pages ÷ cycle). At most the smaller of the Juz target (3, or 2, × 20 pages) and the shortest round (registered pages ÷ `minRoundDays`), within the time left. The cycle is 30 days when time allows; otherwise the user accepts a longer one. When time can't hold the cycle's share, the day says the rest comes later, without piling up.
  - **Never a retention page:** pages still on the 1·3·7·14·30 ladder are never in the portion; the two schedules stay separate.
  - **The end of an older-revision cycle while pages are still being consolidated** (user decision, 2026-12-05: the two schedules are strictly separate). Sometimes every stable page is covered this round, but some retention pages are not:
    - **Retention pages:** left untouched. They are never revised early. Their ladder, due dates and history are unchanged.
    - **Older revision:** the next pass begins over stable pages only (reason `old-next-pass`). It goes least recently revised first, then in Mushaf order, so it starts from the beginning of the Mushaf. These revisions are already covered this round, so coverage counts nothing twice.
    - **The coverage round:** closes by the existing rule, once the retention pages' own ladder reviews cover them. The next round then starts at the first registered page.
    - **No new stored state:** the pass order is derived from each page's last review.

### Adaptive (`dithar-adaptive`)

The same three sections, with these differences:
- Each page has its own interval, which stretches after success and shrinks after difficulty.
- The new memorization share is 0.4, or 0.2 while recent pages are unstable.
- The amount follows trends automatically.
- New memorization is held back on unstable days.
- Older revision stays interval-based (Phase 4A changes nothing here): a page is never revised before it is due to reach a target. The Juz target is only a daily upper limit. The bookmark records and displays.

### Five Fortresses (`five-fortresses`)

The sections are the author's five:
- **«الحفظ الجديد».** Its amount is DITHAR's, from the user's time and capacity, and is marked «مقدار مكيّف من دِثار» when it differs from the author's one-page example.
- **«مراجعة القريب».** The 20 pages most recently entered, nearest to the new memorization, revised daily (the author: 20 adjacent pages daily). If time cuts it short, the tasks are marked as DITHAR's.
- **«مراجعة البعيد»: the author's weekly pipes (Phase 6, 2026-12-06).** Every other page, in the order of the plan, filled into the author's pipes: Saturday's pipe up to 40 pages (2 juz'), then Sunday's, and so on (`farPipes` in `hifzPlanEngine.ts`; the author's p. 4). Each day revises its own pipe, so each far page comes back once a week, at the author's 1 minute a page ("جزأين يوميا (٤٠ دقيقة فقط)"). Labelled DITHAR's, never the author's:
  - **Even spread** (`ffEvenSpread`, a choice in «تعديل خطتي»): the far pages in 7 equal parts instead of Saturday first (reason `far-even`).
  - **More than 7 full pipes** (over 280 far pages): the pipes continue past Friday, so the cycle is longer than a week, still at most 40 pages a day (reason `far-long`).
  - **A longer cycle the user accepted** (time too short for a week): the far pages split evenly over that cycle (reason `far-cycle`).
  - **Short time:** a day's pipe is trimmed to the time left after near review, least recently revised first (note `ff-far-trimmed`). A missed day piles nothing up: its pipe comes back on its weekday next week.
  - A day whose pipe is empty says so (note `ff-far-none-today`).
- **«التحضير».**
  - Weekly: read the next week's pages (up to 7).
  - Nightly: tomorrow's portion before sleep.
  - Just before memorizing: a line inside the new-memorization card.
- **«القراءة المستمرة والاستماع المنهجي».**
  - Reading continues from where it stopped, with as many pages as the remaining time allows, up to the author's maximum of 40 (marked as DITHAR's when fewer).
  - Listening: one hizb a day from a recited khatma (the author's minimum), advancing from hizb to hizb.

No new rule is attributed to the author. The author's figures come from `data/hifzMethods.ts`, verified in Phase 2 and checked again against the source on 2026-12-05 (see `docs/hifz-method-sources.md`). The coverage bookmark only records and displays; it never adds a portion.

### All three methods (Phase 4A, 2026-12-05)

- **«مواضع تحتاج عناية»: the weak-passage queue (decision E).** A DITHAR addition, labelled so; under Five Fortresses it is labelled «من إضافة دِثار، وليست من طريقة الحصون الخمسة».
  - **Enters:** a page whose «محفوظي» status is «يحتاج مراجعة», or one with 2 difficult results in the last 14 days. Since Phase 6 (user decision 8, 2026-12-06) a difficult result is a plan revision rated "needed to look" or "failed", a recall test answered "looked" or "not recalled", or a recitation in «صلاتك من محفوظك» marked "hesitated or needed correction". Tests and recitations leave a signal on the page (`recallDifficulties`: day and source, at most 12 kept). A single one is a signal only: the page moves up a little (difficulty), and no date changes.
  - **Leaves:** after 2 successful revisions in a row, both after the latest signal. Hesitating is neither. Successful tests and recitations never take a page out, since they are not revisions (DITHAR's interpretation of decision 8).
  - Derived from the stored history and signals each time.
  - **Limits:** at most `weakShareMax` of the daily time (15% by default, 0–30%). Most difficult first.
  - **Eligible pages:** older pages only under Balanced and Adaptive (recent pages have the ladder); under Five Fortresses, only pages beyond the near window, planned after the author's near, far and preparation work.
  - **Effect of a rating:** kept in the page's history and recorded in coverage. It never moves the page's own schedule and never changes the «محفوظي» status.
- **«ليس اليوم» (skip):** nothing is recorded or moved. The task stays skipped through a re-plan, can be undone, and the page comes again on another day. The skip is logged as a user adjustment.
- **«أضف موضعًا إلى يومك» (add):** any registered page, as its own task (`extra: "added"`), with no postpone. It counts only when rated, and like the weak queue it never moves the page's schedule.
- **The gentle return (decision F):** after 14 days or more since the last task, the day offers a revision-only start (pausing new memorization, which can be resumed from «تعديل خطتي»). The offer is only shown when new memorization is on. Declining changes nothing, and either answer is logged and not asked again that day. The existing lighter return after 3 days is unchanged.
- **«المراجعة الشاملة» on the day:** the round, the bookmark page and juz', whole pages done of all registered pages, a catch-up note, and finished rounds. It shows no overdue counts.
- **Settings («المراجعة اليومية» in «تعديل خطتي»):**
  - Juz target: Balanced and Adaptive.
  - Shortest round: Balanced only.
  - Weak share: all methods.
  - Labelled «إعدادات من دِثار… وليست أحكامًا شرعية». Each change is logged (`kind: "revision"`).

## Feasibility and the cycle (`planNumbers`)

- **Revision budget:** daily minutes − average new memorization − average recent revision.
- **Days needed:** long-review pages × 2 minutes ÷ that budget.
- **Target:** 30 days (Balanced, Adaptive) or 7 days (Five Fortresses' far review).
- **When the target doesn't fit:** the proposal explains why and offers the next of 7/14/21/30/45/60/90/120/180 days. The user can accept it or choose another.
- **When no time is left for revision at all,** the proposal says so and suggests less new memorization, a pause or more time. The quality of review is never lowered to fit.

## The completion estimate

- **Calculation:** remaining pages ÷ (amount × days per week) gives the low end; × 1.35 gives the high end.
- **Display:** shown in months, or in years from two years up, always as a range and always as «تقدير دِثار», never as a promise.
- **Against the user's target:**
  - comfortable: the target is at or beyond the high end;
  - tight: it falls between the low and high ends;
  - unrealistic: it is below the low end. The proposal explains why and offers a realistic alternative; the user can keep their wish.

## Persistence (`dithar:hifz:plan:v1`)

Stored in the plan:
- settings and setup answers;
- capacity and every estimate taken;
- the amount and pause state;
- the cycle;
- every page's state and history;
- every new-memorization session;
- every adjustment (`by: user | dithar`, with its reason);
- every reschedule;
- each day's plan with its tasks, statuses, ratings and times;
- day plans replaced by a method change (`supersededDays`).

Limits and guarantees:
- **Trimmed only at the limits:** at most 120 day plans and 80 history entries per page.
- **No duplicated Qur'an text:** the plan stores verse references only, never text.
- **Phase 3 records** are only added to (new passages the user rated as memorized). They are never edited or removed by the plan.

**Daily revision program, groundwork (2026-12-04):** two optional fields, defined in `src/lib/hifzRevisionSettings.ts`. Since Phase 4A, the plan schedules from `targetJuz`, `minRoundDays` and `weakShareMax`. Since Phase 6 (2026-12-06), `ffEvenSpread` chooses between the author's pipes and DITHAR's even spread, and `checksPerDay` sets the day's optional short recalls (below).

**«استحضار قصير»: optional daily recall checks (D11, Phase 6, 2026-12-06).** A DITHAR addition in every method, labelled so.
- 0–3 a day (`checksPerDay`, default 3, chosen in «تعديل خطتي»; 0 removes them). Each is one passage on its own page, chosen like the other tests (what needs it first, pages revised in today's plan last), from registered verses only.
- Shown in «خطتي» as plain links after the day's tasks. Each opens the recall test on that passage (test kind `daily-check`). A check done today leaves the list. There is no count, no «أنجزته», and the day is never unfinished because of them.
- Never a plan task: they don't change the day's tasks, its completion, the coverage round or the daily reminder. Their results are ordinary test results (signals only, see the weak queue).

**Phase 4A additions (2026-12-05), all optional so older plans load unchanged:**
- task track `weak`;
- task field `extra` (`added`);
- reason codes `old-coverage`, `old-next-pass`, `weak-status`, `weak-results` and `added-by-user`;
- day note `long-away`;
- adjustment kinds `revision`, `skip`, `add` and `return-offer`;
- plan field `returnOfferDay`.

The plan now writes `coverage`, starting it the first time a day is planned with something registered.
- `revision`: only the settings the user changed. The defaults are DITHAR's starting points, not religious rules:
  - target of 3 Juz of revision from memory a day (2 or 3);
  - shortest full round of 3 days (1–60);
  - weak passages take at most 15% of the day (0–30%);
  - 3 recall tests a day (0–3);
  - Five Fortresses even spread off, so the author's week is the default.
- `coverage`: progress through all registered memorization, in Mushaf order: the round, its start day, the bookmark (next page), the verses covered this round (`spans`: surah, from, to, day, source), and finished rounds. Under Five Fortresses it only records what near review and the pipes achieved, never a portion of its own.
- **Loading:** plans stored before these fields load unchanged. An invalid field is dropped (its default applies), never guessed. Coverage without a readable round is dropped whole.
- **Kept apart from the plan's settings:** changing the target, the time or the method never touches history.

**Coverage engine (Phase 2, 2026-12-05):** pure functions in `src/lib/hifzCoverage.ts`. Since Phase 4A the plan calls them:
- `ensureDay` and `replanToday` start and sync the round;
- `completeTask` records every rated revision, with its source: recent → `recent`, older and added → `coverage`, near → `near`, far → `far`, weak → `weak`;
- Balanced takes its portion from `coveragePortion`;
- the day shows `coverageProgress`.

Partial completion of a portion (`portionThrough`) is not used yet: a task is done or not.
- **What counts:** only revision from memory. Reading from the Mushaf, listening, recall tests and new memorization never count.
- **Any source counts:** the coverage portion, the recent ladder, the weak-passage queue, and Five Fortresses near and far review all count toward the current round.
- **Exact verses:** only the registered verses actually revised count. Part of a page never counts as the whole page; progress is measured in page fractions.
- **Once per round:** a verse already covered this round adds nothing; the first day and source are kept.
- **The bookmark** starts at the first registered page and moves only forward in Mushaf order. The portion skips verses already covered, so a page revised elsewhere is not revised again for coverage.
- **The portion:** whole pages from the bookmark up to an amount the caller gives (at least one page), never past the end of the round. Pages left uncovered behind the bookmark (registered later, or reopened by newly registered verses) follow as a catch-up pass; the bookmark does not move back.
- **Missed day:** nothing recorded, nothing moves. **Partial completion:** only what was reached is recorded; the rest is offered next.
- **Removed pages** stop counting; a bookmark on one moves to the next registered page.
- **Round completion:** only when every registered verse is covered. The round is logged (start, end, pages) and the next starts at the first registered page.
- **Coverage is not mastery** (user decision, 2026-12-05): every revision attempt counts toward coverage, whatever its outcome, including "needed to look" and "failed". Coverage stores no outcome and never changes a memorization status. The outcome stays in the plan's page history, which raises the page's difficulty and brings it back sooner; the status in «محفوظي» changes only when the user changes it.
- **The weak-passage queue** is implemented in Phase 4A (see "All three methods" above). Its revisions count toward coverage like any other source.
- **Old coverage format:** an earlier draft stored one date per page (`coveredDay`). No released or committed code ever wrote it. If a plan holds it, loading keeps the round, its start day, the bookmark and the finished rounds, and drops the per-page dates: a page date cannot say which verses were revised, so the current round's progress starts empty. Loading does not rewrite storage; the dates are lost when the plan is next saved.

## Limitations

- **Self-reports only:** ratings are the user's own, and nothing checks recall (by design, with no microphone).
- **Page costs are estimates:** a recent page is about 3 minutes and a stable one about 2. A page is weighted by its verse count (1 ÷ verses on its page), not by its real length on the page.
- **Seeded spread:** due dates for already-memorized pages are spread over the cycle on day one. They don't reflect when each page was last actually revised (Phase 3 recorded that only approximately).
- **Calendar days:** the plan follows the device's local calendar day. The daily reminder (Phase 4B) is described below.
- **Five Fortresses with little time:** the author's 20 near pages come first and can take the whole day, so the day's far pipe is trimmed or waits; the day says so. Near review is still costed at DITHAR's 1.5 minutes a page, not the author's figure. The feasibility estimate averages the week, so Saturday's full 40-page pipe can be heavier than the average suggests; trimming then applies.
- **Existing Five Fortresses plans** change their far schedule once, from due dates to pipes, when Phase 6 is installed. No history is lost.
- **Determinism:** a day's plan depends only on the saved plan, the map, the method and the day number (no clock or randomness), which Phase 4B relies on to prepare notices in advance.
- **Tests are not device checks:** everything above is test-verified in jsdom and Chromium, not observed on a phone.

## The daily reminder (Phase 4B, 2026-12-06, Android only)

| File | Role |
|---|---|
| `src/lib/hifzNotify.ts` | Builds the prepared days from the plan (read only) and syncs them to native |
| `src/lib/hifzNotifySettings.ts` | On/off and time (`dithar:hifz:notify:v1`), off by default, 07:00 |
| `src/lib/hifzChanges.ts` | A signal the plan, map and method saves send, so the reminder follows every change |
| `src/data/hifzNotifyLabels.ts` | The notification's and the settings page's Arabic and English text |
| `src/components/HifzNotifySettingsView.tsx` | Settings → «تذكير الحفظ والمراجعة» |
| `android/.../hifz/` | `HifzNotifyPlan` (pure timing), `HifzNotifyStore`, `HifzNotifyScheduler` (alarm, post, receivers), `HifzNotifyPlugin` |

- **From the real plan:** for each of 14 days from today, the day is what «خطتي» would show on that day if nothing were recorded before it: the screen's own opening steps (`syncUnits`, `applyTestResults`, `ensureDay`) run on a copy, and nothing is saved. Today uses the stored day, with its done, skipped and postponed tasks.
- **What it names:** pending tasks of the memorization and revision tracks only (`new`, `recent`, `old`, `near`, `far`, `weak`), in the plan's order. Up to three, each as «القسم: سورة …، الآيات …», then «و… مهام أخرى في خطتك». Reading, listening and preparation are never named, and never keep a day "unfinished". There is no Qur'an text.
- **A finished day gets no notice:** when every named task is done, skipped or postponed, the day is left out. If today's reminder is already shown, it is removed. If some tasks remain, it is updated in place without sound. A reminder the user dismissed is not brought back.
- **Timing (native):** at most one a day, at the chosen time, on a prepared day only. A time that passed while the phone was off is never caught up. A firing more than 2 hours late posts nothing. A posted reminder removes itself at midnight. After the last prepared day nothing comes until the app is opened again. Re-armed after a reboot, an app update, a time or time-zone change, or a change to the exact-alarm permission.
- **Notifications blocked when it is due** (user decision, 2026-12-06): the day is not counted as reminded; it is recorded as blocked (`blockedFor`). If notifications are allowed again the same day, the app's next sync (every return to the app, e.g. from Android's settings) posts it, but only within the same 2-hour window; past it, nothing late, and the next day is as usual. A reminder that was never blocked is never caught up this way. The alarm and the sync take one lock, and the day is marked as reminded before posting, so the two can never post twice. A user-disabled Hifz channel counts as blocked.
- **Refreshed** whenever the plan, the «محفوظي» map, the method, the recall-test results, the setting or the language changes (debounced), and on every return to the app.
- **The settings page** reads the notification and exact-alarm status again on every return to the app, so it is current after a visit to Android's settings without reopening the page.
- **The tap** opens the app through the notification route `hifz-plan`, straight to «خطتي». Opening it does exactly what opening «خطتي» from the journey does: it never completes a task, rates anything, or writes revision history or coverage.
- **Android's limits** (also shown on the settings page):
  - notification permission (Android 13+);
  - "Alarms & reminders" for exact timing, without which the reminder may come late or, past 2 hours, not at all;
  - battery optimization;
  - force-stop, which cancels all alarms until the app is opened.
