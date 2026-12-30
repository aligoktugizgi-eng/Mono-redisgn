"""
Makes the whole film on one computer: textures, 3D shots, lamp layers, edit, sound and the files to hand over.
    python build.py [minutes] [width] [samples]        for example: python build.py 9 3840 1.0
It works in small steps and stops in time. Call it again and it goes on where it stopped; a file named STOP ends it early.
Everything it makes stays in the folder above this one. CARD=0 renders on the processor, for a computer without a graphics card.
"""
import ctypes
import json
import os
import shutil
import subprocess
import sys
import time
from pathlib import Path

import cut
import export
import fast

HERE = Path(__file__).resolve().parent
ROOT = HERE.parent
MINUTES, W, SAMPLES = (float(x) for x in (sys.argv[1:] + ["9", "3840", "1"][len(sys.argv) - 1:])[:3])
W = int(W)
H, CARD, WINDOWS = W * 9 // 16, os.environ.get("CARD", "1"), os.name == "nt"
BEGAN, big = time.time(), W >= 1920                         # a small film is only a test: everything is quick
UNTIL = BEGAN + MINUTES * 60
CORES = int(os.environ.get("CORES", max(3, (os.cpu_count() or 4) - 6)))          # some stay free for whoever works here
NAME = os.environ.get("NAME", "MONOBLOK_film")
PY = sys.executable
for folder in ("render", "pack", "tex", "clips", "mix", "video", "log", "out/parts", "out/look", "out/final"):
    (ROOT / folder).mkdir(parents=True, exist_ok=True)
book = ROOT / "log/times.json"
times = json.loads(book.read_text()) if book.exists() else {}
spp = lambda n: max(2, round(n * SAMPLES))


def free_memory():
    """Gigabytes nobody uses."""
    if WINDOWS:
        class Status(ctypes.Structure):
            _fields_ = [("size", ctypes.c_ulong), ("load", ctypes.c_ulong)] + [(n, ctypes.c_ulonglong) for n in ("total", "free", "a", "b", "c", "d", "e")]
        s = Status()
        s.size = ctypes.sizeof(s)
        ctypes.windll.kernel32.GlobalMemoryStatusEx(ctypes.byref(s))
        return s.free / 2 ** 30
    return int(next(l for l in open("/proc/meminfo") if l.startswith("MemAvailable")).split()[1]) / 2 ** 20


class Task:
    def __init__(self, name, commands, makes, needs=(), cores=1, memory=1.5, minutes=1.0, card=False, kind=None, env=None, after=None):
        self.name, self.commands, self.makes, self.needs = name, commands, makes, list(needs)
        self.cores, self.memory, self.card, self.env, self.after = min(cores, CORES), memory, card, env or {}, after
        self.kind = kind or name                          # tasks of one kind take about equally long
        self.minutes = times.get(self.kind, minutes if big else min(minutes, .3))
        self.step, self.run, self.tick, self.failed = 0, None, 0, 0

    def done(self):
        return all(p.exists() for p in self.makes)

    def start(self):
        env = {**os.environ, "PYTHONUTF8": "1", "CARD": CARD, "SHUTTER": os.environ.get("SHUTTER", "0.5"), "UNTIL": str(UNTIL), "OIDN_NUM_THREADS": str(self.cores), "OIDN_DEFAULT_DEVICE": "cpu", **self.env}
        flags = dict(creationflags=0x00004000 | 0x08000000) if WINDOWS else dict(preexec_fn=lambda: os.nice(10))      # low priority, no window
        self.log = open(ROOT / "log" / f"{self.name}.log", "a" if self.step else "w", encoding="utf-8")
        self.run = subprocess.Popen([str(c) for c in self.commands[self.step]], cwd=ROOT, stdin=subprocess.DEVNULL, stdout=self.log, stderr=subprocess.STDOUT, env=env, **flags)
        if WINDOWS:
            fast.full_speed(int(self.run._handle))
        self.tick = self.tick or time.time()


tasks = {}


def task(name, *args, **more):
    tasks[name] = Task(name, *args, **more)


def script(name, *args):
    return [PY, HERE / name, *args]


def mark(name):
    return ROOT / "log" / f"{name}.done"


def swap(a, b):
    """Gives a finished file its name. A virus scanner may still be reading it: then try again."""
    for _ in range(40):
        try:
            return os.replace(a, b)
        except PermissionError:
            time.sleep(.25)
    os.replace(a, b)


def move(a, b):
    return lambda: swap(a, b)


# ---------------------------------------------------------------------------------------------- what has to be made
# --- sound, stone, camera moves
for lang, wav in (("film_mix", "film"), ("film_mix_tr", "film_tr")):
    task(wav, [["ffmpeg", "-v", "error", "-y", "-i", HERE / f"audio/{lang}.flac", "-c:a", "pcm_s24le", ROOT / f"mix/{wav}.wav"]], [mark(wav)], after=mark(wav).touch)
for which, size in (("deep", 1.4 if big else .3), ("broken", 1.0 if big else .15)):
    task(which, [script("stone_tex.py", which, ROOT / "tex", size)], [ROOT / f"tex/{which}-px.npy"], cores=max(2, CORES // 2), memory=6 if big else 2, minutes=5, env={"CORES": str(max(2, CORES // 2))})
for name in ("xcoat", "hangar", "epoxy"):
    raw = ROOT / "clips" / (name + "_raw" * (name == "epoxy"))
    raw.mkdir(exist_ok=True)
    steps = [["ffmpeg", "-v", "error", "-y", "-i", ROOT / f"video/{name}.mp4", "-vf", "scale=in_color_matrix=bt709:in_range=tv:out_range=pc:flags=accurate_rnd+full_chroma_int", "-pix_fmt", "rgb24", "-compression_level", "1", "-start_number", "0", raw / "%04d.png"]]
    if name == "epoxy":
        steps.append(script("dehalo.py", raw, ROOT / "clips/epoxy"))
    task(name, steps, [mark(name)], cores=4, memory=3, minutes=2, env={"WORKERS": "4"}, after=mark(name).touch)

# --- stills with every lamp on its own layer: rendered once, then cleaned and packed
# The last number: in how many batches the lamps are rendered. All at once would need more than 13 GB of memory in 4K.
PACKS = {"s1": ("s1.py", (), 200, (), (), 1), "s1e": ("s1.py", (), 160, ("8.5",), (), 1), "s1x": ("s1.py", (), 160, ("0", "empty"), (), 2), "s2b": ("s2b.py", (), 200, (), (), 2), "s2a": ("s2rock.py", (), 160, (), (), 3),
         "s3surface": ("s3b.py", ("surface",), 128, (), (), 3), "s3concrete": ("s3b.py", ("concrete",), 128, (), (), 3), "s3primer": ("s3b.py", ("primer",), 128, (), (), 3), "s3resin": ("s3b.py", ("resin",), 128, (), (), 3),
         "s3hero": ("s3b.py", ("hero",), 128, (), (), 3), "drops": ("drops.py", (), 160, (), (), 3)}
MIRRORS = {"s1m": ("0", "mirror"), "s1em": ("8.5", "mirror"), "s1xm": ("0", "empty", "mirror")}         # how deep the floor's mirror image lies
sources = {}


def still(name, k, of, file, first, size, samples, last, needs, **more):
    part, exr = ROOT / f"render/{name}.{k}.part.exr", ROOT / f"render/{name}.{k}.exr"
    sources.setdefault(name, []).append(exr)
    task(f"render {name}.{k}", [script(file, *first, part, *size, samples, *last)], [exr], needs, card=True, after=move(part, exr), env={"BATCH": f"{k}/{of}"}, **more)


for name, (file, first, samples, last, needs, of) in PACKS.items():
    for k in range(of):
        still(name, k, of, file, first, (W, H), spp(samples), last, needs, memory=6.5 if big else 1.5, minutes=2, kind="render")
for name, last in MIRRORS.items():
    still(name, 0, 1, "s1.py", (), (W // 2, H // 2), 1, last, (), memory=3 if big else 1.5, minutes=1, kind="mirror")
for name in (*PACKS, *MIRRORS):
    exrs = sources[name]
    task(name, [script("relight.py", ",".join(str(e) for e in exrs), ROOT / f"pack/{name}")], [ROOT / f"pack/{name}/names.json"], [f"render {name}.{k}" for k in range(len(exrs))], cores=4 if CARD == "1" else 8, card=CARD == "1", memory=4 if big else 1.5, minutes=2, kind="layers",
         after=lambda exrs=exrs: [e.write_bytes(b"") for e in exrs])         # the packed layers are all the edit needs

# --- moving shots, frame by frame
MOVING = {"s3open": ("s3.py", ("open",), 80, 64, ()), "s3close": ("s3.py", ("close",), 100, 64, ()), "s2c": ("s2resin.py", (), 60, 64, ()), "s2d": ("s2deep.py", (), 54, 64, ("deep",)), "s4a": ("s4a.py", (), 80, 64, ())}
for name, (file, first, count, samples, needs) in MOVING.items():
    task(name, [script(file, *first, ROOT / f"render/{name}", 0, count - 1, 1, W, H, spp(samples))], [ROOT / f"render/{name}/f{f:04d}.exr" for f in range(count)], needs, memory=5 if big else 2, minutes=.6, card=True, kind=f"start {name}")

# --- the edit: a look at every shot first, then all of it in pieces, then one film
USES = dict(s1=("s1", "s1m"), stone=("s2a",), polished=("s2d",), steel=("s2b",), resin=("s2c",), block=("s3surface",), open=("s3open",), concrete=("s3concrete",), primer=("s3primer",), seal=("s3resin",), close=("s3close",),
            aisle=("s4a",), xcoat=("xcoat",), drops=("drops",), hangar=("hangar",), draw=(), apply=("epoxy",), test=(), years=("s3hero",), metres=("s1x", "s1xm"), sign=("s1e", "s1em"))
calm = {"GRADE_THREADS": "2", "NUMBA_NUM_THREADS": "2", "OMP_NUM_THREADS": "2"}
wanted = lambda i: sorted({a for j in (i - 1, i, i + 1) if 0 <= j < len(cut.NAMES) for a in USES[cut.NAMES[j]]})
for i, name in enumerate(cut.NAMES):
    a, b = cut.span(name)
    task(f"look {name}", [script("comp.py", "still", 1280, ROOT / f"out/look/{name}.jpg", *(round(a + (b - a) * k, 3) for k in (.22, .55, .86)))], [ROOT / f"out/look/{name}.jpg"], USES[name], cores=2, memory=3, minutes=1.5, kind="look", env={**calm, "COLS": "3"})
pieces = []
for name, i, a, b in export.pieces(cut.NAMES):
    files = [ROOT / f"out/parts/{name}.{i}.{kind}.mov" for kind in export.KINDS]
    parts = [f.with_name("part." + f.name) for f in files]
    task(f"cut {name}.{i}", [script("comp.py", "part", W, a, b, *parts)], files, wanted(cut.NAMES.index(name)), cores=2, memory=2.5 if big else 1, minutes=3, kind="cut", env=calm, after=lambda parts=parts, files=files: [swap(p, f) for p, f in zip(parts, files)])
    pieces.append(f"cut {name}.{i}")
task("join", [script("export.py", "join", ROOT / "out/parts")], [mark("join")], [*pieces, "film", "film_tr"], cores=2, minutes=1, after=mark("join").touch)
tail = "-color_primaries bt709 -color_trc bt709 -colorspace bt709 -movflags +faststart -c:a aac -b:a 320k -ar 48000 -f mp4".split()
x265 = "log-level=error:aq-mode=3:no-sao=1:colorprim=bt709:transfer=bt709:colormatrix=bt709:range=limited:vbv-maxrate=70000:vbv-bufsize=140000"
for lang in ("EN", "TR"):
    source = lambda kind: ROOT / f"out/parts/{kind}{'' if lang == 'EN' else '-tr'}.mov"
    jobs = {f"{NAME}_{lang}_1080p.mp4": ("subtitled", ["-vf", "scale=1920:1080:flags=lanczos+accurate_rnd,format=yuv420p", "-c:v", "libx264", "-preset", "slow", "-crf", "18", "-maxrate", "20M", "-bufsize", "40M", "-profile:v", "high"])}
    for kind in ("subtitled", "clean"):
        jobs[f"{NAME}_{lang}_4K_{kind}.mp4"] = (kind, ["-c:v", "libx265", "-preset", "medium", "-crf", "17", "-pix_fmt", "yuv420p10le", "-tag:v", "hvc1", "-x265-params", x265])
    for file, (kind, how) in jobs.items():
        out = ROOT / "out/final" / file
        task(file, [["ffmpeg", "-v", "error", "-y", "-i", source(kind), *how, *tail, out.with_suffix(".part")]], [out], ["join"], cores=max(3, CORES // 2), memory=5 if big else 2, minutes=4, kind="encode", after=move(out.with_suffix(".part"), out))
task("subtitles", [script("subtitles.py", ROOT / "out/final")], [mark("subtitles")], after=mark("subtitles").touch)

# ---------------------------------------------------------------------------------------------- do it
if WINDOWS:
    ctypes.windll.kernel32.SetThreadExecutionState(0x80000001)                    # the computer stays awake while this runs
say = lambda *words: print(time.strftime("%H:%M:%S"), *words, flush=True)
running, order = [], list(tasks)
only = os.environ.get("ONLY", "").split(",") if os.environ.get("ONLY") else None
ready = lambda t: all(tasks[n].done() for n in t.needs)
todo = [t for t in tasks.values() if not t.done()]
say(f"{len(tasks) - len(todo)} of {len(tasks)} steps are done, {free_memory():.0f} GB of memory free, {CORES} cores for the film, until {time.strftime('%H:%M:%S', time.localtime(UNTIL))}")
while True:
    for t in running[:]:
        code = t.run.poll()
        if code is None:
            continue
        t.log.close()
        spent = (time.time() - t.tick) / 60
        text = (ROOT / "log" / f"{t.name}.log").read_text(encoding="utf-8", errors="replace")
        paused = code == 3 and " pause, " in text
        good = code == 0 or (t.card and "@@" in text and not paused and "Traceback" not in text)      # Blender may stumble on its way out, when all is written
        if good and t.step + 1 < len(t.commands):
            t.step += 1
            t.start()
            continue
        running.remove(t)
        if good and t.after:
            t.after()
        if paused:
            say(f"pause {t.name}: {[l for l in text.splitlines() if ' pause, ' in l][-1].split('pause, ')[1]}")
        elif good and t.done():
            todo.remove(t)
            if t.kind in ("render", "layers", "cut", "look", "encode", "mirror"):
                times[t.kind] = max(times.get(t.kind, 0) * .8, spent * 1.15)
                for other in todo:
                    if other.kind == t.kind:
                        other.minutes = times[t.kind]
                book.write_text(json.dumps(times))
            say(f"done {t.name} {spent:.1f} min")
        else:
            t.failed += 1
            t.step, t.tick = 0, 0
            say(f"FAILED {t.name}: {' | '.join(text.strip().splitlines()[-3:])[-400:]}")
            if t.failed > 1:
                todo.remove(t)
    left = (UNTIL - time.time()) / 60
    if left < -.25 or (ROOT / "STOP").exists():
        for t in running:
            t.run.kill()
            say(f"stopped {t.name}, it starts again next time")
        break
    for t in todo:
        if t in running or t.minutes > left or (only and not any(t.name.startswith(o) for o in only)) or not ready(t):
            continue
        if t.card and any(r.card for r in running):
            continue
        if sum(r.cores for r in running) + t.cores > CORES + 1 or free_memory() < t.memory + 2.5:
            continue
        t.start()
        running.append(t)
        time.sleep(1.5 if big else .1)                       # its memory shows only once it runs
    if not running:
        break
    time.sleep(1 if big else .1)
open_ = [t for t in tasks.values() if not t.done()]
frames = {n: sum(p.exists() for p in tasks[n].makes) for n in MOVING}
say(f"{len(tasks) - len(open_)} of {len(tasks)} steps done; frames", ", ".join(f"{n} {k}/{MOVING[n][2]}" for n, k in frames.items()))
if open_:
    say("open:", ", ".join(t.name for t in open_)[:600])
else:
    say("the film is finished:", ROOT / "out/final")
sys.exit(1 if any(t.failed > 1 for t in tasks.values()) else 0)
