#!/usr/bin/env python3
"""Prepare the «المصحف» gateway card photographs (public/quran-gateway/).

Usage:
    python3 scripts/prepare-gateway-photos.py <reading-source.jpg> <hifz-source.jpg>

The sources and their licences are listed in public/quran-gateway/README.md. This script
only crops, scales and colour-grades them toward DITHAR's navy, ivory and gold. Nothing is
drawn, generated or retouched into the pages, and the printed Qur'an text stays exactly as
photographed.
"""
import sys
from pathlib import Path

from PIL import Image, ImageEnhance, ImageFilter, ImageOps

OUT = Path(__file__).resolve().parent.parent / "public" / "quran-gateway"
SIZE = (1200, 640)  # about 2x the widest card's picture area, which is wide and short
NAVY = (13, 24, 48)
GOLD = (150, 112, 58)
IVORY = (247, 233, 205)


def crop_to(im: Image.Image, box_frac: tuple[float, float, float, float]) -> Image.Image:
    w, h = im.size
    l, t, r, b = box_frac
    return im.crop((round(l * w), round(t * h), round(r * w), round(b * h)))


def vignette(im: Image.Image, strength: float) -> Image.Image:
    w, h = im.size
    mask = Image.new("L", (w, h), 0)
    inner = Image.new("L", (int(w * 0.8), int(h * 0.8)), 255)
    mask.paste(inner, (int(w * 0.1), int(h * 0.1)))
    mask = mask.filter(ImageFilter.GaussianBlur(min(w, h) * 0.18))
    dark = Image.new("RGB", (w, h), NAVY)
    return Image.composite(im, Image.blend(im, dark, strength), mask)


def reading(src: Path) -> Image.Image:
    # A black-and-white photograph: graded as a navy-to-gold duotone, the light warm on the pages.
    im = Image.open(src).convert("L")
    # Wide and short like the card: the whole Mushaf and the rehal under it stay in frame.
    im = crop_to(im, (0.0, 0.0, 1.0, 1.0))
    im = ImageOps.autocontrast(im, cutoff=0.5)
    # Shadows lifted, so the dark wood of the rehal reads as warm wood rather than as background.
    im = im.point(lambda v: round(255 * (v / 255) ** 0.72))
    im = ImageOps.colorize(im, black=NAVY, white=IVORY, mid=GOLD, midpoint=70)
    return vignette(im, 0.3)


def hifz(src: Path) -> Image.Image:
    # Already warm: a little softer colour, the shadows pulled toward navy.
    im = Image.open(src).convert("RGB")
    im = crop_to(im, (0.0, 0.0, 0.9, 1.0))
    im = ImageEnhance.Color(im).enhance(0.85)
    gray = ImageOps.grayscale(im)
    shadows = ImageOps.invert(gray).point(lambda v: max(0, v - 150) * 2)
    im = Image.composite(Image.new("RGB", im.size, NAVY), im, shadows)
    return vignette(im, 0.3)


def save(im: Image.Image, name: str) -> None:
    w, h = im.size
    target = SIZE[0] / SIZE[1]
    if w / h > target:
        nw = round(h * target)
        im = im.crop(((w - nw) // 2, 0, (w - nw) // 2 + nw, h))
    else:
        nh = round(w / target)
        im = im.crop((0, (h - nh) // 2, w, (h - nh) // 2 + nh))
    im = im.resize(SIZE, Image.LANCZOS)
    path = OUT / name
    im.save(path, "WEBP", quality=74, method=6)
    print(path, f"{path.stat().st_size // 1024} KB")


if __name__ == "__main__":
    if len(sys.argv) != 3:
        sys.exit(__doc__)
    OUT.mkdir(parents=True, exist_ok=True)
    save(reading(Path(sys.argv[1])), "reading.webp")
    save(hifz(Path(sys.argv[2])), "hifz.webp")
