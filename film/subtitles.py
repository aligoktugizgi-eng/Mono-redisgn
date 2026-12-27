"""
Writes the subtitle files, in English and Turkish, with the times the film itself uses.
    python subtitles.py folder
"""
import sys
from pathlib import Path

import cut

TURKISH = {
    "Before the first wall.": "İlk duvardan önce.",
    "Before the first machine.": "İlk makineden önce.",
    "There is the floor.": "Zemin vardır.",
    "Stone.": "Taş.",
    "Steel.": "Çelik.",
    "Resin.": "Reçine.",
    "A floor is not a surface.": "Zemin bir yüzey değil,",
    "It is a system.": "bir sistemdir.",
    "Concrete carries.": "Beton taşır.",
    "Primer bonds.": "Astar bağlar.",
    "Resin seals.": "Reçine mühürler.",
    "Millimetric flatness, down the narrow aisle.": "Dar koridorda milimetrik düzlük.",
    "Resistance to chemicals, to oil, to load.": "Kimyasala, yağa, yüke direnç.",
    "Performance, under the heaviest traffic.": "En ağır trafiğin altında performans.",
    "Designed, built and tested by one team.": "Tek bir ekip tasarlar, uygular ve test eder.",
    "For more than twenty-nine years.": "Yirmi dokuz yılı aşkın süredir.",
    "Across more than thirty million square metres.": "Otuz milyon metrekareyi aşkın zeminde.",
    "Monoblok.": "Monoblok.",
    "Every success stands on solid ground.": "Her başarının sağlam bir zemini vardır.",
}


def clock(t):
    ms = round(t * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def write(path, translate):
    lines = []
    for i, (start, _, words) in enumerate(cut.VOICE):
        lines.append(f"{i + 1}\n{clock(max(0, start - 0.06))} --> {clock(cut.leaves(i))}\n{translate(words)}\n")
    Path(path).write_text("\n".join(lines), encoding="utf-8")
    print(path, len(lines), "lines")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    write(folder / "MONOBLOK_subtitles_EN.srt", lambda w: w)
    write(folder / "MONOBLOK_subtitles_TR.srt", TURKISH.__getitem__)
