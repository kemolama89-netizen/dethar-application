# al-Tafsir al-Muyassar: source, licence and verification

**Do not edit these files.** To re-import, run `scripts/tafsir/import-kfgqpc-muyassar.py` (dry run first, then `--write`).

| | |
|---|---|
| Book | التفسير الميسر (al-Tafsir al-Muyassar) |
| Publisher | King Fahd Glorious Qur'an Printing Complex (مجمع الملك فهد لطباعة المصحف الشريف), "KFGQPC Tafseer Mouaser Data" v3.0 (2020-12-15, updated 2023-01-08) |
| Distributed by | Itqan CMS, asset 144, package `tafseer-muyassar` 1.0.0, open access (https://cms.itqan.dev/gallery/asset/144) |
| Licence | **CC BY-NC-ND**, as stated by Itqan (`https://api.cms.itqan.dev/cms-api/assets/144/`, field `license`). Attribution; no commercial use; no derivatives: nothing here is changed |
| File | `hafs_tafseermouaser_v3.zip`, SHA-256 `443a6927dbbf9df0fb63792dc83b83511f7d308f3ec322c9230fbebfe3c69c86`, from https://storage.cms.itqan.dev/media/uploads/assets/144/versions/tmp-0c1240fc/hafs_tafseermouaser_v3.zip |
| Copied | Each verse's `aya_tafseer` cell, character for character, from `tafseerMouaser_v03.txt` into its surah's file. The other columns (page, line, the verse's own text) are left out: the app shows the verse from its own KFGQPC text |

The source marks the Qur'an the Tafsir quotes with `<span class='aya'>…</span>`, inside the Complex's ornate-bracket glyphs (U+FD61 … U+FD60), which only its Hafs font draws. Each verse's text opens with its own number, `[n]`. These stay in the data. `src/lib/muyassarTafsir.ts` only divides them for layout, and a test proves every verse joins back to its exact characters.

The CSV copy in the package is not used: its row for 9:118 has unescaped quote marks and does not read back as the same text. The TXT, XML, XLSX and SQL copies agree.

**Not commercial.** Like the KFGQPC font (`src/assets/fonts/kfgqpc-hafs/README.md`), this may not be used commercially. If DITHAR ever earns money, check this first.

## Verification (2026-11-15)

- 6,236 rows, one per verse, in Tanzil's exact order, ids 1 to 6,236.
- The TXT and XML copies agree on every cell the import uses.
- Each row's `aya_text` is the app's own KFGQPC text for that verse (asset 138), except 2:6 (one space) and 2:286 (the verse-end glyph). Each row's page is the same.
- Every row's Tafsir opens with its own verse number. No row is empty.

**Not checked:** this confirms the file against itself, Tanzil and the app's Complex text. Nobody compared it against the printed book.

## In the source, kept as they are

- **Verses together:** 28:33 and 28:34 carry the same comment, headed `[33، 34]`. 68:22's comment is headed `[21، 22]`; 68:21 also has its own. The app says so.
- **Missing bracket:** 26:99, 38:83, 50:44, 82:8 and 95:3 open with `99]` and so on, without the `[`. Shown as written.
- **Joined letter forms:** in 28 places the source writes ب or ل as an Arabic presentation form (U+FE91, U+FEDF) before «…». Kept.
