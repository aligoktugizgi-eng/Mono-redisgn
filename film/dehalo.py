"""
Takes the thin bright outlines off a clip: lines a few pixels wide that run along the edge between something dark and something lighter.
    python dehalo.py clip_folder out_folder [first last]
"""
import sys, os
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path
import cv2
import fast  # noqa: F401
import numpy as np

cv2.setNumThreads(1)
disc = lambda n: cv2.getStructuringElement(cv2.MORPH_ELLIPSE, (n, n))


ZONE = (1880, -100, 2720, 1330)      # where the worker is, in pixels


def clean(a, amount=0.9):
    """a: picture, 8 bit, 3840 wide."""
    f = a.astype(np.float32) / 255
    y = cv2.cvtColor(f, cv2.COLOR_BGR2GRAY)
    soft = cv2.GaussianBlur(y, (0, 0), 1.0)
    line = np.maximum(soft - cv2.morphologyEx(soft, cv2.MORPH_OPEN, disc(13)), 0)              # thin and brighter than both sides
    low = cv2.GaussianBlur(cv2.erode(cv2.GaussianBlur(y, (0, 0), 2.5), disc(19)), (0, 0), 3)    # the dark side
    side = cv2.GaussianBlur(cv2.medianBlur(cv2.dilate((cv2.GaussianBlur(y, (0, 0), 9) * 255).astype(np.uint8), disc(9)), 5).astype(np.float32) / 255, (0, 0), 6)
    near = np.clip((0.36 - low) / 0.10, 0, 1) * np.clip((side - low - 0.02) / 0.06, 0, 1)      # dark on one side, lighter on the other
    h, w = y.shape
    v, u = np.mgrid[0:h, 0:w].astype(np.float32)
    x0, y0, x1, y1 = ZONE
    near *= np.clip((u - x0) / 60, 0, 1) * np.clip((x1 - u) / 60, 0, 1) * np.clip((v - y0) / 60, 0, 1) * np.clip((y1 - v) / 60, 0, 1)
    cut = cv2.GaussianBlur(line * near * amount, (0, 0), 0.8)
    gain = np.clip((soft - cut) / np.maximum(soft, 1e-3), 0.3, 1)[..., None]
    return np.clip(f * gain * 255 + 0.5, 0, 255).astype(np.uint8), near, line


def one(job):
    src, dst = job
    cv2.imwrite(dst, clean(cv2.imread(src))[0], [cv2.IMWRITE_PNG_COMPRESSION, 1])


if __name__ == "__main__":
    src, dst = Path(sys.argv[1]), Path(sys.argv[2]); dst.mkdir(parents=True, exist_ok=True)
    files = sorted(src.glob("*.png"))
    if len(sys.argv) > 4: files = [f for f in files if int(sys.argv[3]) <= int(f.stem) <= int(sys.argv[4])]
    with ProcessPoolExecutor(int(os.environ.get("WORKERS", "2"))) as pool: list(pool.map(one, [(str(f), str(dst / f.name)) for f in files]))
    print(len(files), "frames")
