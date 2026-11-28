#!/usr/bin/env python3
"""Generates the app icons from the 🦣 emoji (Noto Emoji SVG, OFL-1.1, see assets/README.md).

Usage: python3 scripts/make-icons.py   (needs Pillow and rsvg-convert)

Outputs into static/icons/: icon-192.png, icon-512.png, icon-maskable-512.png,
apple-touch-icon.png, favicon-32.png, favicon-64.png.
"""

import io
import subprocess
from pathlib import Path

from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
SVG = ROOT / "assets" / "noto-mammoth.svg"
OUT = ROOT / "static" / "icons"
BG = (91, 92, 240, 255)  # --accent (#5b5cf0)
SS = 4  # supersampling for smooth rounded corners


def emoji_image(size: int) -> Image.Image:
    """Renders the vector emoji crisply at the final size (no bitmap upscaling)."""
    png = subprocess.run(
        ["rsvg-convert", "-w", str(size), "-h", str(size), str(SVG)],
        check=True,
        capture_output=True,
    ).stdout
    img = Image.open(io.BytesIO(png)).convert("RGBA")
    return img.crop(img.getbbox())


def icon(size: int, emoji_ratio: float, radius_ratio: float, background: bool = True) -> Image.Image:
    """`emoji_ratio`: emoji width as a share of the icon; `radius_ratio`: corner radius share."""
    big = size * SS
    img = Image.new("RGBA", (big, big), (0, 0, 0, 0))
    if background:
        mask = Image.new("L", (big, big), 0)
        ImageDraw.Draw(mask).rounded_rectangle(
            (0, 0, big - 1, big - 1), radius=int(big * radius_ratio), fill=255
        )
        img.paste(Image.new("RGBA", (big, big), BG), (0, 0), mask)
    img = img.resize((size, size), Image.LANCZOS)

    target = int(size * emoji_ratio)
    glyph = emoji_image(target * 2)
    scale = target / max(glyph.size)
    glyph = glyph.resize(
        (max(1, round(glyph.width * scale)), max(1, round(glyph.height * scale))), Image.LANCZOS
    )
    img.alpha_composite(glyph, ((size - glyph.width) // 2, (size - glyph.height) // 2))
    return img


def main() -> None:
    OUT.mkdir(parents=True, exist_ok=True)
    # Regular icons: rounded tile, emoji fills most of it.
    icon(192, 0.70, 0.22).save(OUT / "icon-192.png", optimize=True)
    icon(512, 0.70, 0.22).save(OUT / "icon-512.png", optimize=True)
    # Maskable: full-bleed background, emoji inside the 80% safe zone.
    icon(512, 0.56, 0.0).save(OUT / "icon-maskable-512.png", optimize=True)
    # iOS applies its own rounding and dislikes transparency.
    icon(180, 0.66, 0.0).convert("RGB").save(OUT / "apple-touch-icon.png", optimize=True)
    # Favicons: just the emoji, transparent, as large as possible.
    icon(32, 0.98, 0.0, background=False).save(OUT / "favicon-32.png", optimize=True)
    icon(64, 0.98, 0.0, background=False).save(OUT / "favicon-64.png", optimize=True)
    print("icons written to", OUT)


if __name__ == "__main__":
    main()
