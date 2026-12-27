"""check_clip.py clip.mp4 out.jpg [first last]   how a camera-move clip holds up: first frame against the photo, sharpness, brightness, jumps between frames, and enlarged details over time"""
import sys, cv2, numpy as np
clip, out = sys.argv[1:3]
c = cv2.VideoCapture(clip); f = []
while True:
    ok, a = c.read()
    if not ok: break
    f.append(a)
g = [cv2.cvtColor(cv2.resize(a, (960, 540), interpolation=cv2.INTER_AREA), cv2.COLOR_BGR2GRAY).astype(np.float32) for a in f]
flow = cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM); mv, err = [], []
yy, xx = np.mgrid[0:540, 0:960].astype(np.float32)
for a, b in zip(g, g[1:]):
    d = flow.calc(b.astype(np.uint8), a.astype(np.uint8), None); mv.append(float(np.median(np.hypot(d[..., 0], d[..., 1]))))
    err.append(float(np.abs(cv2.remap(a, xx + d[..., 0], yy + d[..., 1], cv2.INTER_LINEAR) - b)[20:-20, 20:-20].mean()))
print(len(f), "frames", f[0].shape)
print("mean brightness first/mid/last", [round(float(g[i].mean()), 1) for i in (0, len(g) // 2, -1)])
print("motion per frame (px of 960), quarters:", [round(float(np.mean(mv[i:i + len(mv) // 4])), 2) for i in range(0, len(mv), max(1, len(mv) // 4))][:4], "largest step", round(max(mv), 2), "at", int(np.argmax(mv)))
print("unexplained change per frame: median", round(float(np.median(err)), 2), "largest", round(max(err), 2), "at", int(np.argmax(err)))
print("sharpness first/mid/last", [round(float(cv2.Laplacian(f[i][..., 1], cv2.CV_64F).var()), 0) for i in (0, len(f) // 2, -1)])
