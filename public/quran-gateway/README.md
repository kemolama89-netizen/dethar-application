# «المصحف» gateway card photographs: provenance and licences

The two cards use real photographs, prepared by `scripts/prepare-gateway-photos.py`. The script only crops, scales and colour-grades them toward DITHAR's navy, ivory and gold. Nothing is drawn, generated or retouched into the images. The printed Qur'an pages appear exactly as photographed, with no generated or imitated text.

| File | Card | Source | Author | Licence |
|---|---|---|---|---|
| `reading.webp` (1200×640, ~28 KB) | «قراءة القرآن» | [Wikimedia Commons: File:Pexels-photo.jpg](https://commons.wikimedia.org/wiki/File:Pexels-photo.jpg), originally [Pexels 36704](https://www.pexels.com/photo/monochrome-photo-of-opened-quran-36704/) | Abdulmeilk Aldawsari | CC0 1.0 (public domain dedication) |
| `hifz.webp` (1200×640, ~81 KB) | «الحفظ والمراجعة» | [Pexels 31293058: "Open Quran with Arabic Text in Sunlight"](https://www.pexels.com/photo/open-quran-with-arabic-text-in-sunlight-31293058/) | bernahanım_ ([profile](https://www.pexels.com/@bernahanim_-1173268160/)) | [Pexels License](https://www.pexels.com/license/): free use in apps, modification allowed, attribution not required (credited here anyway) |

Notes:

- **`reading.webp`** is a black-and-white photograph. It was graded as a navy-to-gold duotone. It shows an open Mushaf resting on a wooden rehal, with a tasbih. There are no people.
- **`hifz.webp`** is a close view of an open Mushaf in raking window light, with juz' index tabs on the page edge. There are no people.
- **Prepare again** with `python3 scripts/prepare-gateway-photos.py <reading-source.jpg> <hifz-source.jpg>`. The sources are the full-size files at the links above. They are not kept in the repository.
- **Retired drawings:** `reading.svg` and `hifz.svg` are the earlier original drawings (CC0, made for DITHAR, no writing). They are no longer used by the app. They are kept, not deleted, in case they are wanted again.
