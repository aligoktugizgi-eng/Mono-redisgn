"""
Cleans the lamp layers of one render and packs them, so the edit can light the shot frame by frame.
    python relight.py render.exr[,more.exr] pack_folder          more: other lamps of the same picture
"""
import os, sys, time, json
from pathlib import Path
import numpy as np, cv2, OpenEXR, pyoidn
import fast  # noqa: F401


def layers(path):
    with OpenEXR.File(str(path)) as f:
        out = {}
        for part in f.parts:
            for name, channel in part.channels.items():
                out[name if part.name() in (None, "", "0") else name] = channel.pixels
        return out


def rgb(parts, name):
    """A layer's three channels, however the file spells them."""
    for key in parts:
        if key.endswith(name) and parts[key].ndim == 3:
            return np.nan_to_num(np.asarray(parts[key][..., :3], np.float32), posinf=100, neginf=0)
    found = {k.rsplit(".", 1)[1]: parts[k] for k in parts if "." in k and k.rsplit(".", 1)[0].endswith(name)}
    names = "RGB" if "R" in found else "XYZ"
    return np.nan_to_num(np.stack([np.asarray(found[c], np.float32) for c in names], -1), posinf=100, neginf=0)


class Cleaner:
    """Intel's denoiser for many layers of one picture, on the graphics card if there is one (CARD=1), else on the processor."""

    def __init__(self, albedo, normal):
        (h, w), self.size = albedo.shape[:2], albedo.shape[0] * albedo.shape[1] * 12
        card = os.environ.get("CARD") == "1" and pyoidn.Device.is_cuda_available()
        self.device = pyoidn.Device(pyoidn.OIDN_DEVICE_TYPE_CUDA if card else pyoidn.OIDN_DEVICE_TYPE_CPU)
        self.device.commit()
        self.room = {name: pyoidn.Buffer(self.device, self.size) for name in ("color", "albedo", "normal", "output")}
        self.filter = pyoidn.Filter(self.device, "RT")
        for name, room in self.room.items():
            self.filter.set_image(name, room, pyoidn.OIDN_FORMAT_FLOAT3, w, h)
        self.filter.set_bool("hdr", True)
        self.filter.set_quality(pyoidn.OIDN_QUALITY_HIGH)
        self.filter.set_int("maxMemoryMB", 2500)
        self.filter.commit()
        self.fill("albedo", albedo)
        self.fill("normal", normal)
        print("cleaning on the", "graphics card" if card else "processor", flush=True)

    def fill(self, name, a):
        self.room[name].write(0, self.size, np.ascontiguousarray(a, np.float32))

    def __call__(self, colour):
        self.fill("color", colour)
        self.filter.execute()
        out = np.empty(colour.shape, np.float32)
        self.room["output"].read(0, self.size, out)
        problem = self.device.get_error()
        assert not problem, problem
        return out


if __name__ == "__main__":
    sources, dst = sys.argv[1].split(","), Path(sys.argv[2])
    dst.mkdir(parents=True, exist_ok=True)
    every = []
    for k, src in enumerate(sources):
        parts = layers(src)
        names = sorted({n.split("Combined_")[1].rsplit(".", 1)[0] for n in parts if "Combined_" in n})
        print(len(parts), "channels", names[:4], "...", len(names))
        clean = Cleaner(rgb(parts, "Denoising Albedo"), rgb(parts, "Denoising Normal"))
        for i, name in enumerate(names):
            t = time.time()
            out = clean(rgb(parts, "Combined_" + name))
            np.save(dst / f"{name}.npy", np.maximum(out, 0).astype(np.float16))
            if i == 0: print(f"{out.shape} {time.time() - t:.1f}s a layer", flush=True)
        depth = [parts[n] for n in parts if "Depth" in n]
        if depth and k == 0: np.save(dst / "depth.npy", np.asarray(depth[0], np.float32).squeeze())
        every += names
    (dst / "names.json").write_text(json.dumps(sorted(every)))
