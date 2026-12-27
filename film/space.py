"""
A camera that moves through a still picture. Every pixel has a depth, so near things pass faster than far ones.
Moves are given in the depth's own unit; f is the focal length in pixels of the output.
"""
import cv2
import numpy as np


class Space:
    def __init__(self, depth, f, vx, vy, size, coarse=4):
        """depth: any resolution, same framing as the picture. f, vx, vy (vanishing point): in output pixels."""
        self.w, self.h = size
        gw, gh = self.w // coarse, self.h // coarse
        d = cv2.resize(np.asarray(depth, np.float32), (gw, gh), interpolation=cv2.INTER_AREA)
        self.d, self.f, self.vx, self.vy, self.k = d, f / coarse, vx / coarse, vy / coarse, coarse
        self.x, self.y = np.meshgrid(np.arange(gw, dtype=np.float32) + 0.5, np.arange(gh, dtype=np.float32) + 0.5)

    def look(self, tx=0.0, ty=0.0, tz=0.0, zoom=1.0, px=0.0, py=0.0):
        """Where every output pixel comes from. tx right, ty up, tz forward. zoom about the vanishing point; px, py: shift in output pixels."""
        x = (self.x - self.vx - px / self.k) / zoom
        y = (self.y - self.vy - py / self.k) / zoom
        qx, qy = x, y
        d = self.d
        for _ in range(6):
            here = cv2.remap(d, (qx + self.vx - 0.5).astype(np.float32), (qy + self.vy - 0.5).astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REPLICATE)
            near = np.maximum(here - tz, here * 0.15)
            nx, ny = (x * near + self.f * tx) / here, (y * near - self.f * ty) / here
            qx, qy = 0.35 * qx + 0.65 * nx, 0.35 * qy + 0.65 * ny
        return qx + self.vx, qy + self.vy

    def map(self, source, **move):
        """Pixel maps for cv2.remap from a picture of the given (h, w)."""
        qx, qy = self.look(**move)
        sx, sy = source[1] / (self.w / self.k), source[0] / (self.h / self.k)
        up = lambda a: cv2.resize(a, (self.w, self.h), interpolation=cv2.INTER_LINEAR)
        return up((qx * sx - 0.5).astype(np.float32)), up((qy * sy - 0.5).astype(np.float32))

    def view(self, picture, **move):
        mx, my = self.map(picture.shape, **move)
        low, high = float(picture.min()), float(picture.max())
        out = cv2.remap(picture, mx, my, cv2.INTER_CUBIC, borderMode=cv2.BORDER_REFLECT)
        return np.clip(out, low, high, out=out)


def tidy(depth, size=5):
    """Depth from a render: single samples at soft edges leave specks."""
    d = np.asarray(depth, np.float32)
    d = np.where(np.isfinite(d) & (d < 1e5), d, np.nan)
    far = np.nanpercentile(d, 99.5)
    d = np.nan_to_num(np.minimum(d, far), nan=far)
    return cv2.medianBlur(cv2.medianBlur(d, size), size)


def room(size, f, vx, vy, ground, ceiling=None, tall=2.5, mirror=1.0, near=0.35):
    """
    Depth of a hall from its lines. ground: points (x, y) where the floor meets walls and objects, left to right.
    The camera stands one unit above the floor. ceiling: points where walls meet the ceiling, `tall` units above the floor.
    mirror > 1: the floor is a mirror, so what is seen in it lies deeper than its surface.
    """
    w, h = size
    x, y = np.arange(w, dtype=np.float32) + 0.5, (np.arange(h, dtype=np.float32) + 0.5)[:, None]
    g = np.interp(x, *zip(*ground))
    wall = f / np.maximum(g - vy, 2)                          # standing things are as far away as their feet
    floor = f * mirror / np.maximum(y - vy, 2)
    d = np.where(y > g[None], np.minimum(floor, wall[None]) if mirror > 1 else floor, wall[None])
    if ceiling:
        c = np.interp(x, *zip(*ceiling))
        d = np.where(y < c[None], np.minimum(f * (tall - 1) / np.maximum(vy - y, 2), wall[None]), d)
    return cv2.GaussianBlur(np.maximum(d, near).astype(np.float32), (0, 0), max(1.0, w / 400))
