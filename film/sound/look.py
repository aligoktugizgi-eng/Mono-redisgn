"""Pictures of sounds: loudness and spectrum over time, one row per file."""
import subprocess, sys
import cv2, numpy as np
out, files = sys.argv[1], sys.argv[2:]
rows = []
for f in files:
    raw = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", "1", "-ar", "24000", "-f", "f32le", "-"], capture_output=True).stdout
    x = np.frombuffer(raw, np.float32); sr = 24000
    W, H = 1500, 230
    n, hop = 2048, max(1, len(x) // W)
    pad = np.pad(x, (n // 2, n))
    win = np.hanning(n).astype(np.float32)
    S = np.stack([np.abs(np.fft.rfft(pad[i * hop:i * hop + n] * win)) for i in range(W)], 1)
    fr = np.fft.rfftfreq(n, 1 / sr); edges = np.geomspace(30, 11000, H + 1)
    idx = np.clip(np.searchsorted(fr, edges), 1, len(fr) - 1)
    img = np.stack([S[idx[k]:max(idx[k + 1], idx[k] + 1)].max(0) for k in range(H)])[::-1]
    db = 20 * np.log10(img + 1e-6); db = np.clip((db - db.max() + 80) / 80, 0, 1)
    pic = cv2.applyColorMap((db * 255).astype(np.uint8), cv2.COLORMAP_INFERNO)
    fl = max(1, len(x) // W); e = np.array([np.sqrt(np.mean(x[i * fl:(i + 1) * fl] ** 2) + 1e-12) for i in range(W)])
    L = np.clip((20 * np.log10(e) + 60) / 60, 0, 1); strip = np.zeros((90, W, 3), np.uint8)
    for i in range(W): strip[int(90 - 90 * L[i]):, i] = (200, 170, 120)
    sec = len(x) / sr; step = 5 if sec > 20 else 1 if sec > 3 else .5
    for k in np.arange(0, sec, step):
        cv2.line(strip, (int(k / sec * W), 0), (int(k / sec * W), 90), (70, 70, 70), 1); cv2.putText(strip, f"{k:g}", (int(k / sec * W) + 3, 12), 0, .4, (150, 150, 150), 1)
    cv2.putText(pic, f"{f.split('/')[-1]} {sec:.1f}s peak {20*np.log10(abs(x).max()+1e-9):.1f} rms {20*np.log10(np.sqrt(np.mean(x**2))+1e-9):.1f}", (8, 20), 0, .5, (255, 255, 255), 1)
    rows += [pic, strip, np.zeros((6, W, 3), np.uint8)]
cv2.imwrite(out, np.concatenate(rows))
