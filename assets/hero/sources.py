"""
The free models and scans the warehouse is built from, all CC0, for any use: Poly Haven (polyhaven.com) and ambientCG
(ambientcg.com). They go into the folder "kit" beside this file, about 110 MB, which git leaves out.

    python sources.py
"""
import io
import json
import zipfile
from pathlib import Path
from urllib.request import Request, urlopen

KIT = Path(__file__).resolve().parent / "kit"
MODELS = ("cement_bag", "barrel_03")
# Poly Haven names the files of a scan in its own way, ambientCG in another.
WOODS = ("raw_plank_wall", "rough_wood", "oriented_strand_board")
SHEETS = ("Cardboard002", "Cardboard004", "Paper002", "Foil003")
KINDS = {"Color": ("Diffuse", "diff"), "NormalGL": ("nor_gl", "nor_gl"), "Roughness": ("Rough", "rough")}


def get(url):
    with urlopen(Request(url, headers={"User-Agent": "Mozilla/5.0"})) as answer:
        return answer.read()


def save(path, url):
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(get(url)); print(path.relative_to(KIT))


def scan(name, kind):
    """One picture of a scan: its Color, NormalGL or Roughness."""
    return KIT / name / (f"{KINDS[kind][1]}.jpg" if name in WOODS else f"{name}_2K-JPG_{kind}.jpg")


def model(name):
    return KIT / name / f"{name}.gltf"


def fetch():
    for name in MODELS:
        if model(name).exists(): continue
        file = json.loads(get(f"https://api.polyhaven.com/files/{name}"))["gltf"]["2k"]["gltf"]
        for path, part in file["include"].items(): save(model(name).parent / path, part["url"])
        save(model(name), file["url"])
    for name in WOODS:
        if all(scan(name, kind).exists() for kind in KINDS): continue
        files = json.loads(get(f"https://api.polyhaven.com/files/{name}"))
        for kind, (theirs, _) in KINDS.items(): save(scan(name, kind), files[theirs]["2k"]["jpg"]["url"])
    for name in SHEETS:
        if all(scan(name, kind).exists() for kind in KINDS): continue
        with zipfile.ZipFile(io.BytesIO(get(f"https://ambientcg.com/get?file={name}_2K-JPG.zip"))) as archive:
            for kind in KINDS:
                path = scan(name, kind); path.parent.mkdir(parents=True, exist_ok=True); path.write_bytes(archive.read(path.name)); print(path.relative_to(KIT))


if __name__ == "__main__":
    fetch()
