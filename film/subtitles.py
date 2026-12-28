"""
Writes the subtitle files, English and Turkish, for both narrations, with the times the film itself uses.
    python subtitles.py folder
"""
import sys
from pathlib import Path

import cut

def clock(t):
    ms = round(t * 1000)
    return f"{ms // 3600000:02d}:{ms // 60000 % 60:02d}:{ms // 1000 % 60:02d},{ms % 1000:03d}"


def write(path, voice, words):
    """voice: whose times; words: the language on screen."""
    lines = []
    times = cut.VOICES[voice]
    for i, ((start, _, _), (_, _, text)) in enumerate(zip(times, cut.VOICES[words])):
        lines.append(f"{i + 1}\n{clock(max(0, start - 0.06))} --> {clock(cut.leaves(i, times))}\n{text}\n")
    Path(path).write_text("\n".join(lines), encoding="utf-8")
    print(path, len(lines), "lines")


if __name__ == "__main__":
    folder = Path(sys.argv[1])
    folder.mkdir(parents=True, exist_ok=True)
    for voice in cut.VOICES:
        for words in cut.VOICES:
            write(folder / f"subtitles_{words.upper()}_for_{voice.upper()}_voice.srt", voice, words)
