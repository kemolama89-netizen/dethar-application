# «محفوظي»: memorized-passage data (Phase 3, 2026-12-04)

Code: `src/lib/hifzMemorized.ts`, with the map model in `src/lib/hifzMapModel.ts` and the add draft in `src/lib/hifzAddDraft.ts`.

## Storage

| Key | Phase | Content |
|---|---|---|
| `dithar:hifz:onboarding:v1` | 1 | The conversation answers. Read only; Phase 3 never writes it. |
| `dithar:hifz:method:v1` | 2 | The chosen method and its history. Phase 3 does not touch it. |
| `dithar:hifz:memorized:v1` | 3 | `{ ranges: MemorizedRange[], startingFromZeroAt: number \| null }` |
| `dithar:hifz:memorized-draft:v1` | 3 | An unfinished «أضف» flow, removed on save or cancel |

## `MemorizedRange`

```ts
{
  id: string;
  surah: number; from: number; to: number;      // one verse range inside ONE surah
  status: "new" | "consolidating" | "good" | "needs-review";   // the user's own assessment
  statusHistory: { status, at }[];               // appended on change, never rewritten
  memorizedAt: ApproxDate;                       // unknown | { approx: year[, month] } | { exact: "YYYY-MM-DD" }
  lastReviewedAt: ApproxDate;
  note?: string;                                 // up to 500 characters
  addedAs: surah | ayahs | page | pages | juz;   // how it was entered, for display only
  createdAt: number; updatedAt: number;
}
```

«غير محفوظ» is the absence of a record, not a stored status.

## What is derived, never stored

Pages, juz', whole or partial state, and coverage all come from `quranMeta.ts` (the app's `PAGE_STARTS`, `JUZ_STARTS` and `SURAH_META`), through:

- `rangePlace`
- `juzSegments`
- `pagesSegments`
- `coverage`
- `surahSummary` and `juzSummary`
- `runsFor`
- `pageSummary`, `pageRuns` and `juzPages` (2026-12-05)

## The map by page (2026-12-05)

No storage change: the stored format above already holds partial and separate ranges per verse.

- **Inside each juz' view:** a grid of the juz' pages, 4 to a row, above the list of its surahs. Each page is a small leaf whose verses run top to bottom in reading order. Only registered verses take a status colour; the rest stay pale. A partial page looks part-filled, and a gap between two passages shows as a blank stripe.
  - A band is never thinner than 5 px and a gap never thinner than 3 px, so neither disappears. Band heights are each verse's share of the page (the app's verse weight), not exact line positions.
  - Under each leaf, the status in words: «جيد», «جيد» + «جزئية», «حالات مختلفة» + «جزئية», or «—» (announced as «غير محفوظ»).
- **Page panel:** tapping a leaf lists the page's registered passages (edit, or open in the Mushaf) and its unregistered gaps («أضف» starts an addition of exactly that gap), with «افتح الصفحة في المصحف».
- **Opening the Mushaf from the map** («افتح في المصحف» on a page or a passage): the reader opens at that verse with `keepPosition`, so the user's «متابعة القراءة» position is never saved during that visit. Choosing another surah or bookmark inside the reader is an ordinary opening again.
- **Coming back:** Back returns to the same juz', surah or page, on the same tab and at the same scroll. App keeps this in memory only; nothing is stored.
- **Registration is not revision:** registering, editing or removing a passage never touches the revision coverage (`lib/hifzCoverage.ts`) or the plan's per-page history. A page no longer registered is simply not counted or planned; its history is kept.

## Rules enforced

- **Valid verses only:** a range must lie within its surah. Page and juz' entries are split into per-surah records.
- **No double counting:**
  - Adding stores only the verses not already registered, and reports how many were already there.
  - An edit cannot run onto another record.
  - On load, an overlapping or invalid stored record is dropped rather than guessed.
- **No rounding:** a partial surah stays partial. Nothing is ever marked whole or "good" automatically, and viewing changes nothing.

## For Phase 4

A plan reads `loadHifzMemorized().ranges`, with each range's status, `lastReviewedAt` and `statusHistory`, and `loadHifzMethod().current`.

None of the following exists yet:

- scheduling, intervals or the 30-day cycle;
- session self-assessment;
- automatic status changes.
