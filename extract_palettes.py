#!/usr/bin/env python3
"""Extract 2-color album art palettes into library.json for cover-reactive gradients."""

import colorsys
import concurrent.futures
import io
import json
import math
import urllib.request
from pathlib import Path
from PIL import Image

LIB_PATH = Path(__file__).parent / "library.json"
DEFAULT_PALETTE = ["#e11d48", "#fb7185"]


def rgb_to_hex(r: int, g: int, b: int) -> str:
    return f"#{max(0, min(255, r)):02x}{max(0, min(255, g)):02x}{max(0, min(255, b)):02x}"


def tune_hsv_color(h: float, s: float, v: float, boost_v: float = 0.0) -> str:
    """Keep extracted accent colors vibrant and legible without neon blowout."""
    if s < 0.14:
        # Monochrome covers keep a crisp silver/slate tint with subtle warmth
        luma = max(0.62, min(0.84, v + 0.25))
        r, g, b = colorsys.hsv_to_rgb(0.95, 0.16, luma)
        return rgb_to_hex(int(r * 255), int(g * 255), int(b * 255))

    clean_s = max(0.46, min(0.88, s * 1.08))
    clean_v = max(0.58, min(0.92, v * 1.05 + boost_v))
    r, g, b = colorsys.hsv_to_rgb(h, clean_s, clean_v)
    return rgb_to_hex(int(r * 255), int(g * 255), int(b * 255))


def extract_palette_from_bytes(raw: bytes) -> list[str]:
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    img.thumbnail((56, 56), Image.Resampling.BILINEAR)
    quantized = img.quantize(colors=12, method=Image.Quantize.MEDIANCUT)
    palette_data = quantized.getpalette() or []
    counts = quantized.getcolors() or []

    total = sum(c for c, _ in counts) or 1
    candidates = []

    for count, idx in counts:
        base = idx * 3
        if base + 2 >= len(palette_data):
            continue
        r, g, b = palette_data[base], palette_data[base + 1], palette_data[base + 2]
        h, s, v = colorsys.rgb_to_hsv(r / 255.0, g / 255.0, b / 255.0)
        freq = count / total

        # Ignore near-black / near-white unless no saturated colors exist
        if v < 0.10 or (v > 0.94 and s < 0.12):
            score = freq * 0.08
        else:
            vibrance = (s ** 1.25) * (1.0 - abs(v - 0.58) * 0.65)
            score = vibrance * 2.4 + math.sqrt(freq) * 0.75

        candidates.append((score, h, s, v, freq))

    if not candidates:
        return list(DEFAULT_PALETTE)

    candidates.sort(key=lambda item: item[0], reverse=True)
    _, h1, s1, v1, _ = candidates[0]

    # Pick a distinct second color from cover when available
    second = None
    for _, h2, s2, v2, _ in candidates[1:]:
        if s2 < 0.16 and s1 >= 0.25:
            continue
        hue_diff = min(abs(h2 - h1), 1.0 - abs(h2 - h1))
        val_diff = abs(v2 - v1)
        if hue_diff >= 0.065 or val_diff >= 0.18:
            second = (h2, s2, v2)
            break

    primary_hex = tune_hsv_color(h1, s1, v1)
    if second:
        h2, s2, v2 = second
        secondary_hex = tune_hsv_color(h2, s2, v2, boost_v=0.05)
    elif s1 < 0.14:
        secondary_hex = "#e11d48"
    else:
        secondary_hex = tune_hsv_color((h1 + 0.07) % 1.0, min(0.92, s1 + 0.08), min(0.94, v1 + 0.10))

    return [primary_hex, secondary_hex]


def fetch_cover_palette(url: str) -> tuple[str, list[str]]:
    try:
        req = urllib.request.Request(
            url,
            headers={"User-Agent": "UA-Music-Palette-Extractor/1.0"},
        )
        with urllib.request.urlopen(req, timeout=10) as resp:
            raw = resp.read()
        return url, extract_palette_from_bytes(raw)
    except Exception:
        return url, list(DEFAULT_PALETTE)


def main() -> None:
    if not LIB_PATH.exists():
        raise SystemExit(f"Missing {LIB_PATH}")

    songs = json.loads(LIB_PATH.read_text(encoding="utf-8"))
    unique_covers = sorted({s.get("cover") for s in songs if s.get("cover")})
    print(f"Extracting palettes for {len(unique_covers)} unique album covers...")

    url_to_palette: dict[str, list[str]] = {}
    with concurrent.futures.ThreadPoolExecutor(max_workers=20) as pool:
        futures = {pool.submit(fetch_cover_palette, url): url for url in unique_covers}
        done_count = 0
        for fut in concurrent.futures.as_completed(futures):
            url, pal = fut.result()
            url_to_palette[url] = pal
            done_count += 1
            if done_count % 80 == 0 or done_count == len(unique_covers):
                print(f"  [{done_count}/{len(unique_covers)}] covers sampled")

    for song in songs:
        cov = song.get("cover")
        song["palette"] = url_to_palette.get(cov, list(DEFAULT_PALETTE))

    LIB_PATH.write_text(json.dumps(songs, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Updated {len(songs)} tracks in {LIB_PATH.name}.")


if __name__ == "__main__":
    main()
