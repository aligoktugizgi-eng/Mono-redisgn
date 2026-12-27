"""calm.py original enlarged out.png   keeps the enlarger's extra detail only where the original has real detail; flat areas come from a plain enlargement"""
import sys, cv2, numpy as np
a, b = cv2.imread(sys.argv[1]), cv2.imread(sys.argv[2]).astype(np.float32) / 255
h, w = b.shape[:2]; u = cv2.resize(a, (w, h), interpolation=cv2.INTER_CUBIC).astype(np.float32) / 255
g = cv2.cvtColor(u, cv2.COLOR_BGR2GRAY); k = w / 5016
local = np.sqrt(cv2.GaussianBlur((g - cv2.GaussianBlur(g, (0, 0), 14 * k)) ** 2, (0, 0), 14 * k))      # how much really happens here
low, high = (float(x) for x in (sys.argv[4:6] or (.016, .040)))
m = np.clip((local - low) / (high - low), 0, 1); m = (m * m * (3 - 2 * m))[..., None]
if len(sys.argv) > 6:                                        # rows above this share of the height are background: plain enlargement only
    y = np.arange(h, dtype=np.float32)[:, None, None] / h; m = m * np.clip((y - float(sys.argv[6])) / .025, 0, 1)
out = u + (b - u) * m
cv2.imwrite(sys.argv[3], (np.clip(out, 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_PNG_COMPRESSION, 3]); print("detail kept on", round(float(m.mean()) * 100), "% of the picture")
c = lambda i, x, y: i[y:y + 620, x:x + 900]
cv2.imwrite("hist/t.jpg", (np.concatenate([np.concatenate([c(b, 700, 380), c(out, 700, 380)], 1), np.concatenate([c(b, 1500, 1500), c(out, 1500, 1500)], 1)], 0) * 255.0).astype(np.uint8), [1, 88])
