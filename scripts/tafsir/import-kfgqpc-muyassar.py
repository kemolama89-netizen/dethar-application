#!/usr/bin/env python3
"""Imports al-Tafsir al-Muyassar from the King Fahd Complex's package into src/data/tafsir/muyassar-kfgqpc/.

Source: Itqan CMS asset 144, package tafseer-muyassar 1.0.0 (King Fahd Glorious Qur'an
Printing Complex, "KFGQPC Tafseer Mouaser Data" v3.0, CC BY-NC-ND):
https://storage.cms.itqan.dev/media/uploads/assets/144/versions/tmp-0c1240fc/hafs_tafseermouaser_v3.zip

The licence allows no derivatives, so nothing is rewritten: each verse's aya_tafseer
cell is copied character for character into its surah's file. It is read from the
tab-separated TXT file. The CSV is not used: its row for 9:118 has unescaped quote marks
(«غزوة "تبوك"-») and does not parse back to the same text.

It refuses to write anything unless the zip is the expected one, every verse is present
once in Tanzil's order, the TXT and XML copies agree on every cell, each row's aya_text
is the app's own KFGQPC text for that verse (two known exceptions in spacing and the
verse-end glyph), and every row's tafseer begins with its own verse number. The
exceptions in the source are listed by verse below and must match exactly.

  python3 -I scripts/tafsir/import-kfgqpc-muyassar.py <path to hafs_tafseermouaser_v3.zip> [--write]
"""
import hashlib
import json
import os
import re
import sys
import xml.etree.ElementTree as ET
import zipfile

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
SHA256 = "443a6927dbbf9df0fb63792dc83b83511f7d308f3ec322c9230fbebfe3c69c86"
TXT = "hafs_tafseerMouaser_v3_data/tafseerMouaser_v03.txt"
XML = "hafs_tafseerMouaser_v3_data/tafseerMouaser_v03.xml"
OUT = os.path.join(ROOT, "src", "data", "tafsir", "muyassar-kfgqpc")
TANZIL = os.path.join(ROOT, "src", "data", "quran", "tanzil-quran-uthmani.txt")
KFGQPC = os.path.join(ROOT, "src", "data", "quran", "kfgqpc-hafs-text.json")
COLUMNS = ["id", "jozz", "page", "sura_no", "sura_name_en", "sura_name_ar", "line_start", "line_end", "aya_no", "aya_text", "aya_text_emlaey", "aya_tafseer"]

# The source's own exceptions, kept unchanged in the data.
EXPECTED_AYA_TEXT_DIFFERS = ["2:6", "2:286"]  # a space, and the verse-end glyph, differ from asset 138's text
EXPECTED_NO_OPENING_BRACKET = ["26:99", "38:83", "50:44", "82:8", "95:3"]  # "99] ..." with no "["
EXPECTED_SHARED = {"28:33": [33, 34], "28:34": [33, 34], "68:22": [21, 22]}  # "[33، 34]" heads the comment


def tanzil_keys():
    keys = []
    for line in open(TANZIL, encoding="utf-8"):
        parts = line.rstrip("\n").split("|")
        if len(parts) == 3 and parts[0].isdigit():
            keys.append((int(parts[0]), int(parts[1])))
    return keys


def prefix_numbers(text):
    """The verse numbers the tafseer opens with: "[12]", "[33، 34]", or "12]" (bracket missing)."""
    m = re.match(r"^\[?(\d+)(?:،\s*(\d+))?\]", text)
    if not m:
        return None, False
    numbers = [int(m.group(1))] + ([int(m.group(2))] if m.group(2) else [])
    return numbers, text.startswith("[")


def main(path):
    raw = open(path, "rb").read()
    digest = hashlib.sha256(raw).hexdigest()
    if digest != SHA256:
        raise SystemExit(f"unexpected file: {digest}")
    with zipfile.ZipFile(path) as z:
        txt = z.read(TXT).decode("utf-8")
        xml = z.read(XML).decode("utf-8")

    lines = txt.lstrip("﻿").split("\n")
    if lines and lines[-1] == "":
        lines.pop()
    lines = [l[:-1] if l.endswith("\r") else l for l in lines]
    if lines[0].split("\t") != COLUMNS:
        raise SystemExit(f"unexpected TXT columns: {lines[0]}")
    rows = []
    for line in lines[1:]:
        cells = line.split("\t")
        if len(cells) != len(COLUMNS):
            raise SystemExit(f"row with {len(cells)} cells: {line[:60]}")
        rows.append(dict(zip(COLUMNS, cells)))

    xml_rows = [{c: (el.findtext(c) or "") for c in COLUMNS} for el in ET.fromstring(xml).iter("ROW")]
    # The XML holds the tafseer's <span> markup as elements; rebuild each cell's inner text exactly.
    root = ET.fromstring(xml)
    for i, el in enumerate(root.iter("ROW")):
        cell = el.find("aya_tafseer")
        inner = (cell.text or "") + "".join(ET.tostring(child, encoding="unicode") for child in cell)
        xml_rows[i]["aya_tafseer"] = inner.replace('<span class="aya">', "<span class='aya'>")
    if len(xml_rows) != len(rows):
        raise SystemExit(f"TXT has {len(rows)} rows, XML {len(xml_rows)}")
    disagree = [f"{r['sura_no']}:{r['aya_no']}:{c}" for r, x in zip(rows, xml_rows) for c in ("sura_no", "aya_no", "aya_text", "aya_tafseer") if r[c] != x[c]]
    if disagree:
        raise SystemExit(f"TXT and XML disagree: {disagree[:10]}")

    keys = [(int(r["sura_no"]), int(r["aya_no"])) for r in rows]
    if keys != tanzil_keys():
        raise SystemExit("verses are not exactly Tanzil's 6,236, in order")
    if [int(r["id"]) for r in rows] != list(range(1, len(rows) + 1)):
        raise SystemExit("ids are not 1..6236")

    app_text = {(e[0], e[1]): e[3] for e in json.load(open(KFGQPC, encoding="utf-8"))}
    aya_differs = [f"{s}:{a}" for (s, a), r in zip(keys, rows) if app_text[(s, a)] != r["aya_text"]]

    no_bracket, shared, wrong = [], {}, []
    for (s, a), r in zip(keys, rows):
        text = r["aya_tafseer"]
        numbers, bracket = prefix_numbers(text)
        if numbers is None or a not in numbers:
            wrong.append(f"{s}:{a}")
            continue
        if not bracket:
            no_bracket.append(f"{s}:{a}")
        if numbers != [a]:
            shared[f"{s}:{a}"] = numbers
        if text.count("<span") != text.count("</span>") or re.sub(r"<span class='aya'>|</span>", "", text).count("<"):
            wrong.append(f"{s}:{a} markup")
        if not re.sub(r"^\[?[\d،\s]+\]", "", text).strip():
            wrong.append(f"{s}:{a} empty")

    report = {"aya_text_differs": aya_differs, "no_opening_bracket": no_bracket, "shared": shared, "wrong": wrong}
    print(json.dumps(report, ensure_ascii=False))
    if aya_differs != EXPECTED_AYA_TEXT_DIFFERS or no_bracket != EXPECTED_NO_OPENING_BRACKET or shared != EXPECTED_SHARED or wrong:
        raise SystemExit("unexpected exceptions: compare with the EXPECTED_ lists")
    if "--write" not in sys.argv:
        print("checks passed; add --write to write the files")
        return

    os.makedirs(OUT, exist_ok=True)
    manifest = {}
    for surah in range(1, 115):
        ayat = [{"ayah": k[1], "text": r["aya_tafseer"]} for k, r in zip(keys, rows) if k[0] == surah]
        data = json.dumps({"surah": surah, "ayat": ayat}, ensure_ascii=False, separators=(",", ":"))
        with open(os.path.join(OUT, f"surah-{surah}.json"), "w", encoding="utf-8") as f:
            f.write(data)
        manifest[str(surah)] = {"verses": len(ayat), "contentSha256": hashlib.sha256("".join(a["text"] for a in ayat).encode()).hexdigest()}
    with open(os.path.join(OUT, "manifest.json"), "w", encoding="utf-8") as f:
        json.dump({"sourceSha256": SHA256, "surahs": manifest}, f, indent=0)
    print("wrote", OUT)


if __name__ == "__main__":
    main(sys.argv[1])
