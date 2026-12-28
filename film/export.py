"""
Renders the film shot by shot, several at a time, and joins the parts with the sound.
    python export.py WIDTH folder [shot ...]        only the named shots are rendered again; the others are taken from the folder
    python export.py join folder                    joins what is there: clean.mov and subtitled.mov (and -tr, the Turkish film), with sound
The picture is made once; titles, subtitles and sound differ. LANGS=en leaves the Turkish film out.
"""
import os
import subprocess
import sys
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

import cut

HERE = Path(__file__).resolve().parent
WORK = HERE.parent
LANGS = os.environ.get("LANGS", "en tr").split()
KINDS = [f"{k}{'' if l == 'en' else '-' + l}" for l in LANGS for k in ("clean", "subs")]


def frames(name):
    a, b = cut.span(name)
    return round(a * cut.FPS), round(b * cut.FPS)


def pieces(names, longest=30):
    """Long shots are split, so that all cores end at about the same time."""
    out = []
    for name in names:
        a, b = frames(name)
        n = max(1, -(-(b - a) // longest))
        out += [(name, i, a + (b - a) * i // n, a + (b - a) * (i + 1) // n) for i in range(n)]
    return out


def render(width, folder, names, workers):
    def one(piece):
        name, i, a, b = piece
        files = [str(folder / f"{name}.{i}.{kind}.mov") for kind in KINDS]
        r = subprocess.run([sys.executable, str(HERE / "comp.py"), "part", str(width), str(a), str(b), *files], capture_output=True, text=True, env={**os.environ, "GRADE_THREADS": "1", "NUMBA_NUM_THREADS": "1", "OMP_NUM_THREADS": "1"})
        assert r.returncode == 0, f"{piece}: {r.stderr[-1500:]}"
        print(f"{time.strftime('%H:%M:%S')} {name}.{i} {r.stdout.strip()}", flush=True)

    todo = pieces(names)
    for name in names:
        for old in folder.glob(f"{name}.*.mov"):
            old.unlink()
    with ThreadPoolExecutor(workers) as pool:
        list(pool.map(one, todo))


def join(folder):
    for kind in KINDS:
        parts = [folder / f"{name}.{i}.{kind}.mov" for name, i, _, _ in pieces(cut.NAMES)]
        missing = [p.name for p in parts if not p.exists()]
        assert not missing, missing
        sound = "mix/film_tr.wav" if kind.endswith("-tr") else "mix/film.wav"
        (folder / f"{kind}.txt").write_text("".join(f"file '{p.name}'\n" for p in parts))
        out = folder / (kind.replace("subs", "subtitled") + ".mov")
        subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "concat", "-safe", "0", "-i", str(folder / f"{kind}.txt"), "-i", str(WORK / sound), "-map", "0:v", "-map", "1:a", "-c", "copy", str(out)], check=True)
        print(out, flush=True)


if __name__ == "__main__":
    folder = Path(sys.argv[2]).resolve()
    folder.mkdir(parents=True, exist_ok=True)
    if sys.argv[1] != "join":
        render(int(sys.argv[1]), folder, sys.argv[3:] or cut.NAMES, int(os.environ.get("WORKERS", "4")))
    join(folder)
