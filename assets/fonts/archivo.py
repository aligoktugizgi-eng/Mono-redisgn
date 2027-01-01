"""
The typeface of the site in one small file: src/fonts/archivo.woff2

Archivo by The Archivo Project Authors, under the SIL Open Font License, see src/fonts/OFL.txt. The original holds weights and
widths that the site never sets, and letters of languages it is not written in. This keeps the widths from 62 to 112 % and the
weights from 400 to 600, and every character that occurs in src/, with all of Latin-1 to be on the safe side.

    pip install fonttools brotli
    python assets/fonts/archivo.py

Run it again when a text brings in a character that is new. `python assets/fonts/archivo.py --check` only says whether one is missing.
"""
import sys
from pathlib import Path
from urllib.request import Request, urlopen

from fontTools import subset
from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

HERE = Path(__file__).resolve().parent
SITE = HERE.parents[1] / "src"
OUT = SITE / "fonts" / "archivo.woff2"
SOURCE = "https://fonts.gstatic.com/s/archivo/v25/k3kQo8UDI-1M0wlSTd7iL0nAMaM.ttf"
RANGES = {"wdth": (62, 112), "wght": (400, 600)}
# Turkish in both cases, the punctuation of all three languages, and what figures need.
ALWAYS = "ğĞıİşŞ–—‘’“”„…•·×÷±°²³№€₺‹›«»′″→←↑↓−≤≥"


def needed():
    found = set(map(chr, [*range(0x20, 0x7F), *range(0xA0, 0x180 if "--wide" in sys.argv else 0x100)])) | set(ALWAYS)
    for file in SITE.rglob("*"):
        if file.suffix in (".ts", ".tsx", ".json", ".css"):
            found |= set(file.read_text("utf8"))
    return {ord(c) for c in found if ord(c) >= 0x20}


def main():
    wanted = needed()
    if "--check" in sys.argv:
        # Arabic has a typeface of its own.
        has = set(TTFont(OUT).getBestCmap())
        missing = sorted(c for c in wanted - has if c < 0x0600 or 0x2000 <= c < 0x2200)
        print("missing:", " ".join(f"{chr(c)} U+{c:04X}" for c in missing) or "nothing")
        return
    original = HERE / "archivo.ttf"
    if not original.exists():
        original.write_bytes(urlopen(Request(SOURCE, headers={"User-Agent": "Mozilla/5.0"})).read())
    font = TTFont(original)
    # Kerning, what the letters need to be right in Turkish, and figures of equal width.
    features = ["kern", "liga", "clig", "calt", "ccmp", "locl", "mark", "mkmk", "rlig", "rvrn", "lnum", "tnum"]
    options = subset.Options(layout_features=features, name_IDs=["*"], notdef_outline=True)
    maker = subset.Subsetter(options)
    maker.populate(unicodes=wanted)
    maker.subset(font)
    font = instancer.instantiateVariableFont(font, {axis: (low, None, high) for axis, (low, high) in RANGES.items()})
    font.flavor = "woff2"
    OUT.parent.mkdir(exist_ok=True)
    font.save(OUT)
    print(OUT.name, OUT.stat().st_size // 1024, "KB,", len(font.getBestCmap()), "characters,", {a.axisTag: (a.minValue, a.defaultValue, a.maxValue) for a in font["fvar"].axes})


main()
