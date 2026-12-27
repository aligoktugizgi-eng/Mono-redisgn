"""Mixes the lamp layers of a pack into one linear picture."""
import json
from pathlib import Path
import numpy as np


class Pack:
    def __init__(self, folder):
        self.folder = Path(folder)
        self.names = json.loads((self.folder / "names.json").read_text())
        self.maps = {}

    def layer(self, name):
        if name not in self.maps:
            self.maps[name] = np.load(self.folder / f"{name}.npy", mmap_mode="r")
        return self.maps[name]

    def strips(self, prefix="s"):
        return [n for n in self.names if n.startswith(prefix) and n[len(prefix):].isdigit()]

    def light(self, weights):
        out = None
        for name, w in weights.items():
            w = np.asarray(w, np.float32)
            if not w.any():
                continue
            part = self.layer(name).astype(np.float32) * w
            out = part if out is None else out + part
        return out if out is not None else np.zeros_like(self.layer(self.names[0]), dtype=np.float32)


def bar(names, at, width, power=1.0, colour=(1, 1, 1), soft=0.6):
    """A bar of light `width` strips wide, centred on strip `at` (may be fractional)."""
    out = {}
    for i, n in enumerate(names):
        d = abs(i - at) - width / 2
        w = float(np.clip(0.5 - d / max(soft, 1e-3) / 2, 0, 1))
        if w > 0:
            out[n] = np.array(colour, np.float32) * (power * w * w * (3 - 2 * w))
    return out


def join(*many):
    out = {}
    for one in many:
        for k, v in one.items():
            out[k] = out.get(k, 0) + np.asarray(v, np.float32)
    return out
