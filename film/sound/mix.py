"""
The film's sound: narration, score, effects on their pictures, air of the hall, and a few quiet layers made here (sub, light sweeps, ticks).
    python mix/mix.py            writes mix/film.wav (48 kHz, 24 bit), the stems and a report
"""
import json, os, sys
import numpy as np, soundfile as sf, pyloudnorm
from scipy import signal
from scipy.ndimage import maximum_filter1d, uniform_filter1d
from hits import load, SR
sys.path.insert(0, "film"); import cut
LANG = os.environ.get("FILM_LANG", "en"); TAG = "" if LANG == "en" else "_" + LANG
N = int(cut.END * SR); T = np.arange(N) / SR; S = cut.START
rng = np.random.default_rng(4)
db = lambda v: 10 ** (v / 20)
def lowpass(x, f, o=2): return signal.sosfilt(signal.butter(o, min(f, SR*.45), fs=SR, output="sos"), x, axis=0)
def highpass(x, f, o=2): return signal.sosfilt(signal.butter(o, f, "highpass", fs=SR, output="sos"), x, axis=0)
def pan(x, p): a = (p + 1) * np.pi / 4; return x * np.array([np.cos(a), np.sin(a)]) * np.sqrt(2)
def space(seconds, low, high, pre, seed):
    """Impulse response of a room: decaying noise, the treble dying first, different in both ears."""
    r = np.random.default_rng(seed); n = int(seconds * 1.4 * SR); t = np.arange(n) / SR; out = np.zeros((n, 2))
    for f0, f1, rt in ((90, 350, seconds * low), (350, 1400, seconds), (1400, 4000, seconds * .72), (4000, 9000, seconds * high)):
        b = signal.sosfilt(signal.butter(2, (f0, f1), "bandpass", fs=SR, output="sos"), r.normal(size=(n, 2)), axis=0); out += b * (10 ** (-3 * t / rt))[:, None]
    out *= np.clip(t / .012, 0, 1)[:, None]; out = np.concatenate([np.zeros((int(pre * SR), 2)), out]); return out / np.sqrt((out ** 2).sum(0).mean())
HALL, ROOM = space(2.7, 1.15, .38, .028, 1), space(.95, 1.0, .5, .014, 2)
def reverb(x, ir): return signal.fftconvolve(x, ir, axes=0)[:len(x)]

class Bus:
    def __init__(self): self.dry, self.wet = np.zeros((N, 2)), np.zeros((N, 2))
    def add(self, x, at, gain=0.0, send=None):
        """x: (n, 2), first sample at second `at`."""
        i = int(round(at * SR)); a, b = max(0, -i), min(len(x), N - i)
        if b <= a: return
        y = x[a:b] * db(gain); self.dry[i + a:i + b] += y
        if send is not None: self.wet[i + a:i + b] += y * db(send)
    def out(self): return self.dry + reverb(self.wet, HALL)

_files = {}
def effect(name, start=0.0, stop=None, rise=.004, fall=.08, lp=None, hp=None, p=0.0, wide=1.0, slow=1.0):
    """A sound file cut to size with its peak at 0 dB. slow: played slower and deeper."""
    if name not in _files: _files[name] = load(f"eleven/sfx/{name}.mp3")
    x = _files[name]; x = x[int(start * SR):None if stop is None else int(stop * SR)].copy()
    if slow != 1: n = int(len(x) * slow); q = np.linspace(0, len(x) - 1, n); x = np.stack([np.interp(q, np.arange(len(x)), x[:, c]) for c in (0, 1)], 1)
    if lp: x = lowpass(x, lp)
    if hp: x = highpass(x, hp)
    m = x.mean(1, keepdims=True); x = m + (x - m) * wide; x /= np.abs(x).max() + 1e-9
    a, b = min(int(rise * SR), len(x) // 2), min(int(fall * SR), len(x) // 2)
    if a: x[:a] *= (np.sin(np.linspace(0, np.pi / 2, a)) ** 2)[:, None]
    if b: x[-b:] *= (np.cos(np.linspace(0, np.pi / 2, b)) ** 2)[:, None]
    return pan(x, p)

# --- made here
def sub(f0=58, f1=36.7, long=1.6):
    t = np.arange(int(long * SR)) / SR; f = f1 + (f0 - f1) * np.exp(-t * 7); x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.4 / long) * np.clip(t / .006, 0, 1) * np.clip((long - t) / .2, 0, 1); return np.repeat(x[:, None], 2, 1)
def light(long, p0=-.7, p1=.7, bright=1.0):
    """Light passing over a surface: air that opens and closes, with a trace of glass in the key of the score."""
    n = int(long * SR); t = np.arange(n) / SR; k = t / long; hump = np.sin(np.pi * k) ** 2
    air = rng.normal(size=n); out = np.zeros(n)
    for f, w in ((500, .8), (1100, 1.0), (2300, .9 * bright), (4600, .55 * bright)):
        b = signal.sosfilt(signal.butter(2, (f * .75, f * 1.35), "bandpass", fs=SR, output="sos"), air); c = np.clip(1 - np.abs(np.log2(f / (600 * 2 ** (2.4 * hump * bright)))) / 1.6, 0, 1); out += b / b.std() * w * c
    glass = sum(np.sin(2 * np.pi * f * t + i) * (.5 + .5 * np.sin(2 * np.pi * (.7 + .23 * i) * t + i)) for i, f in enumerate((1174.7, 1760.0, 2349.3, 3520.0)))
    x = (out * .20 + glass * .030) * hump; x /= np.abs(x).max(); a = (np.interp(k, (0, 1), (p0, p1)) + 1) * np.pi / 4; return np.stack([x * np.cos(a), x * np.sin(a)], 1)
def tick(bright=5200, seed=0):
    r = np.random.default_rng(seed); t = np.arange(int(.03 * SR)) / SR; x = r.normal(size=len(t)) * np.exp(-t * 420); x = signal.sosfilt(signal.butter(2, (bright * .6, bright * 1.5), "bandpass", fs=SR, output="sos"), x) + .5 * np.sin(2 * np.pi * 1760 * t) * np.exp(-t * 260); return np.repeat((x / np.abs(x).max())[:, None], 2, 1)
def ease(t):
    lo, hi = np.zeros_like(t), np.ones_like(t)                # the count-up's curve, as in type.py
    for _ in range(18):
        u = (lo + hi) / 2; x = 3 * (1 - u) ** 2 * u * .22 + 3 * (1 - u) * u * u * .2 + u ** 3; lo, hi = np.where(x < t, u, lo), np.where(x < t, hi, u)
    return 3 * (1 - u) ** 2 * u * .8 + 3 * (1 - u) * u * u + u ** 3

def effects():
    b = Bus(); air = Bus()
    # the air of the hall, under the opening and the ending
    loop = effect("hall", rise=.0, fall=.0); long = np.concatenate([loop] * 2)
    for a, e, g in ((0, 8.8, -25), (49.0, 59.9, -27)):
        n = int((e - a) * SR); x = long[:n].copy(); f = np.clip(np.minimum(np.arange(n) / SR / 1.6, (n - np.arange(n)) / SR / .9), 0, 1); air.add(x * (f * f * (3 - 2 * f))[:, None], a, g)
    # scene 1: nine lamps, far to near; the sign; its mirror image
    kit = [("lamp2", .18), ("lamp3", .42), ("lamp4", .11), ("lamp1", .29), ("lamp2", .18), ("lamp4", .11), ("lamp3", .42), ("lamp1", .29), ("lamp4", .11)]
    for i, (at, (name, hit)) in enumerate(zip(cut.LAMPS_ON, kit)):
        k = i / 8; b.add(effect(name, lp=1500 * 6 ** k, stop=1.7, fall=.5, p=.22 * (-1) ** i, slow=1.10 - .08 * k), at - hit * (1.10 - .08 * k), -21 + 9 * k, send=-3 - 7 * k)
    b.add(effect("sign1", rise=.25, fall=.8, lp=2500), cut.SIGN_ON - .55, -17, send=-10); b.add(effect("impact1"), cut.SIGN_ON - .12, -12, send=-14); b.add(sub(66, 36.7, 2.2), cut.SIGN_ON, -13)
    b.add(light(2.4, -.4, .5, .8), cut.MIRROR_ON - .2, -31, send=-8)
    b.add(effect("whoosh1", rise=.2, fall=.3), S["stone"] - 1.27, -15, send=-12)
    # scene 2
    b.add(effect("stone1", .30, 2.95, rise=.15, fall=.2, p=-.25, hp=180), S["stone"] - .02, -16, send=-14); b.add(effect("stone2", .9, 3.4, rise=.3, fall=.4, p=.4, hp=250), S["stone"] + .1, -22, send=-12)
    b.add(light(2.2, -.8, .6), S["stone"] + .1, -33, send=-8)
    b.add(effect("whoosh2", rise=.2, fall=.3), S["polished"] - 1.58, -17, send=-12); b.add(light(1.9, -.7, .8, 1.1), S["polished"] - .1, -26, send=-7)
    b.add(effect("steel2", .1, 2.2, rise=.12, fall=.5, hp=300, p=-.1), S["steel"] - .15, -21, send=-8); b.add(effect("steel1", 2.2, 3.9, rise=.2, fall=.4, hp=500, p=.35), S["steel"] + .2, -27, send=-7); b.add(sub(52, 36.7, 1.4), S["steel"], -20)
    b.add(effect("resin2", .5, 3.5, rise=.5, fall=.5, lp=4200), S["resin"] - .2, -20, send=-14); b.add(effect("resin1", 1.0, 3.8, rise=.6, fall=.6, lp=6500, p=.2), S["resin"] - .1, -28, send=-12)
    b.add(effect("whoosh2", rise=.2, fall=.5, lp=1400), S["block"] - 1.5, -23, send=-10); b.add(light(2.6, -.8, .8, .9), S["block"] - .1, -27, send=-7)
    # scene 3: apart, three layers, together
    b.add(effect("impact2"), S["open"] - .15, -14, send=-12); b.add(effect("slab1", .45, 3.5, rise=.2, fall=.5, lp=5200, wide=1.3), S["open"] + .15, -20, send=-9); b.add(light(3.2, .6, -.6, .7), S["open"] + .1, -32, send=-6)
    for name, p in (("concrete", -.5), ("primer", .5), ("seal", -.3)):
        b.add(effect("whoosh1", rise=.2, fall=.4, lp=1100, p=p * .5), S[name] - 1.27, -23, send=-10); b.add(sub(50, 36.7, 1.2), S[name], -23); b.add(light(cut.long(name) + .3, p, -p, .9), S[name] - .05, -29, send=-7)
    b.add(effect("slab2", .4, 2.9, rise=.3, fall=.4, lp=4500, wide=1.3), S["close"] + .05, -21, send=-9)
    for i, (at, name, hit, g) in enumerate(zip(cut.LOCKS, ("lock4", "lock2", "lock3"), (.54, .68, .70), (-13, -11, -9))):
        b.add(effect(name, .18, 2.4, rise=.05, fall=.8), at - hit + .18, g, send=-11); b.add(sub(60, 36.7, 1.2 + .5 * i), at, -17 + 2.5 * i)
    b.add(light(1.5, -.9, .9, 1.2), cut.LOCKS[-1] - .05, -23, send=-6)
    # scene 4
    b.add(effect("truck1", .3, 4.2, rise=.7, fall=.35, lp=3200), S["aisle"] - .2, -23, send=-12)
    t = np.arange(int(3.1 * SR)) / SR; near = 1 / (1 + ((3.02 - t) * 1.1) ** 2); laser = np.sin(2 * np.pi * 1174.7 * t) + .5 * np.sin(2 * np.pi * 1762 * t + .4 * np.sin(2 * np.pi * 5 * t)); laser = laser * near * np.clip(t / .5, 0, 1) * np.clip((3.1 - t) / .06, 0, 1); b.add(np.repeat((laser / np.abs(laser).max())[:, None], 2, 1), S["aisle"], -36, send=-6)
    b.add(effect("whoosh1", rise=.3, fall=.35, hp=200), S["aisle"] + 2.95 - 1.27, -21, send=-10)
    b.add(effect("impact1", fall=1.2), S["xcoat"] - .12, -17, send=-12); b.add(light(2.2, 0, 0, .8), S["xcoat"] - .1, -28, send=-6); air.add(effect("hangar2", rise=.5, fall=.8), S["xcoat"] - .2, -33)
    b.add(effect("drop1", .2, 2.0, fall=.8), S["drops"] + .42 - .10, -15, send=-5); b.add(effect("drop2", .28, 2.2, fall=.8, p=.35), S["drops"] + 1.05 - .09, -19, send=-5); b.add(effect("whoosh2", rise=.2, fall=.4, lp=2400), S["drops"] - 1.58, -23, send=-10)
    air.add(effect("hangar1", rise=.4, fall=.5), S["hangar"] - .15, -24); b.add(sub(50, 36.7, 1.4), S["hangar"], -22)
    b.add(effect("pen1", .45, 1.75, rise=.06, fall=.2, hp=300), S["draw"] + .02, -26, send=-14); b.add(sub(56, 36.7, 1.4), S["draw"], -19)
    b.add(effect("trowel1", .19, 1.45, rise=.003, fall=.25, hp=200), S["apply"] - .02, -21, send=-11); b.add(effect("whoosh2", 1.0, 2.4, rise=.2, fall=.3, lp=2600), S["apply"] - .5, -27, send=-10)
    b.add(effect("hammer2", .11, .9, rise=.002, fall=.3), S["test"] + .16, -19, send=-6); b.add(effect("hammer1", 0, 1.8, rise=.002, fall=.8, p=-.2), S["test"] + .58, -28, send=-6); b.add(effect("whoosh2", 1.0, 2.4, rise=.2, fall=.3, lp=2600), S["test"] - .5, -27, send=-10)
    # scene 5: the two numbers run up and settle
    b.add(effect("impact2"), S["years"] - .15, -15, send=-12); b.add(effect("impact1"), S["metres"] - .12, -14, send=-12)
    fine = np.arange(0, 1.25, .002); k = ease(fine / 1.25)
    for i, n in enumerate(range(1, 30)): b.add(pan(tick(4200, n), .3 * (-1) ** n), S["years"] + .25 + fine[np.searchsorted(k, n / 29.0001)], -31 + (6 if n == 29 else 0), send=-10)
    for i, n in enumerate(range(1, 46)): b.add(pan(tick(6200, 40 + n), .4 * (-1) ** n), S["metres"] + .25 + fine[min(len(fine) - 1, np.searchsorted(k, n / 45.0001))], -35 + (7 if n == 45 else 0), send=-10)
    for i in range(20): b.add(effect(("lamp2", "lamp4")[i % 2], (.12, .07)[i % 2], .6, fall=.3, lp=3500 * .9 ** i, p=.2 * (-1) ** i), S["metres"] + .05 + .085 * i - (.06, .04)[i % 2], -25 - .85 * i, send=-2)
    # the ending: the sign returns, the lamps go out near to far, then the sign
    b.add(effect("impact2"), S["sign"] - .15, -11, send=-11); b.add(sub(66, 36.7, 2.8), S["sign"], -14); b.add(effect("sign2", .4, 4.3, rise=.5, fall=1.2, lp=2500), S["sign"] + .15, -22, send=-12)
    outs = [("off1", .01), ("lamp2", .18), ("off2", .24), ("lamp4", .11), ("off1", .01), ("lamp3", .42), ("off2", .24), ("lamp2", .18), ("off1", .01)]
    for i, (at, (name, hit)) in enumerate(zip(cut.LAMPS_OFF, outs)):
        k = i / 8; b.add(effect(name, stop=1.6, fall=.6, lp=7500 * .28 ** k, p=.2 * (-1) ** i, slow=1 + .12 * k), at - hit * (1 + .12 * k), -16 - 8 * k, send=-7 + 5 * k)
    b.add(effect("off1", stop=1.2, fall=.7, lp=5200, slow=1.25), cut.SIGN_OFF - .01, -14, send=-4); b.add(sub(48, 32, 1.0), cut.SIGN_OFF, -19)
    return b.out(), air.out()

def score(meter):
    """The chords (72 beats a minute) on a bed: the drone, sped up from 60 to 72 so that its accents meet the cuts and its release the last chord."""
    from pedalboard import Pedalboard, Compressor, time_stretch
    def put(x, at):
        out = np.zeros((N, 2)); i = int(round(at * SR)); a, b = max(0, -i), min(len(x), N - i); out[i + a:i + b] = x[a:b]; return out
    b2 = load("eleven/music/b2.mp3"); b2 = Pedalboard([Compressor(-27, 2.0, 18, 420)])(b2.T.astype(np.float32), SR).T.astype(float); b2 = put(b2, -cut.MUSIC); b2 *= (np.clip(T / 1.4, 0, 1) ** 1.5)[:, None]; b2 *= db(-18.6 - meter.integrated_loudness(b2))
    raw = load("eleven/music/a2.mp3"); fast = time_stretch(raw.T.astype(np.float32), SR, stretch_factor=1.2).T.astype(float)
    late = put(fast, S["sign"] - 48.0 / 1.2); early = lowpass(put(raw, .2), 260, 4)
    x = smooth(12.2, 15.5); bed = late * np.sqrt(x)[:, None] + early * np.sqrt(1 - x)[:, None] * 1.25
    # the drone's own level is flat: the film decides how much of it is there, and how bright
    gain = np.interp(T, (0, 1.0, 5.9, 6.4, 8.4, 12.6, 16.8, 19.3, 25.9, 28.4, 31.0, 32.6, 36.0, 42.6, 45.9, 49.3, 52.5, 52.7, 60), (-40, -30, -27, -20, -23, -22, -20.5, -20, -21, -18.5, -16, -18.5, -19.5, -19, -16.5, -14, -11.5, -10, -10))
    open_ = np.interp(T, (0, 28.4, 31, 32.7, 42.6, 45.9, 51.5), (0, 0, .55, .25, .45, .8, 1)); dark = lowpass(bed, 420, 2); bed = dark + (bed - dark) * open_[:, None]
    bed *= db(gain)[:, None]; bed = highpass(bed, 34); return b2 + bed


def smooth(a, b):
    k = np.clip((T - a) / (b - a), 0, 1); return k * k * (3 - 2 * k)


def follow(x, attack, release):
    """Level of a mono signal in linear terms, quick to rise and slow to fall."""
    e = maximum_filter1d(np.abs(x), int(.01 * SR))[::48]; out = np.empty_like(e); a, r, y = np.exp(-1 / (attack * 1000)), np.exp(-1 / (release * 1000)), 0.0
    for i, v in enumerate(e): c = a if v > y else r; y = c * y + (1 - c) * v; out[i] = y
    return np.interp(np.arange(len(x)), np.arange(len(e)) * 48, out)

def limiter(x, ceiling):
    """Looks ahead 4 ms; works on the 4x oversampled peak."""
    up = np.abs(signal.resample_poly(x, 4, 1, axis=0)).max(1).reshape(-1, 4).max(1); need = np.minimum(1, ceiling / np.maximum(up, 1e-9)); n = int(.004 * SR)
    g = -maximum_filter1d(-need, 2 * n + 1); g = uniform_filter1d(g, n); e = g[::24]; y = np.empty_like(e); v = 1.0; r = np.exp(-1 / (.12 * SR / 24))
    for i, w in enumerate(e): v = w if w < v else r * v + (1 - r) * w; y[i] = v
    g = np.minimum(np.interp(np.arange(len(g)), np.arange(len(y)) * 24, y), g); return x * g[:, None], g

if __name__ == "__main__":
    meter = pyloudnorm.Meter(SR); loud = lambda x: meter.integrated_loudness(x)
    voice = np.load(f"mix/voice{TAG}.npy")[:N].astype(float); talk = follow(voice, .03, .38); talk = np.clip(talk / db(-24), 0, 1)
    v = np.repeat(voice[:, None], 2, 1); v = v + reverb(v, ROOM) * db(-19) + reverb(highpass(v, 220), HALL) * db(-25.5)
    v *= db(-16.5 - loud(v))
    fx, air = effects(); m = score(meter)
    # under the voice the score steps back, most of all where words live; a line that starts on a chord gets more room
    band = signal.butter(4, (300, 5000), "bandpass", fs=SR, output="sos"); a, r = signal.sosfilt(band, v.mean(1)), signal.sosfilt(band, m.mean(1)); room = np.zeros(N)
    for s, d in [(s, d) for s, d, _ in cut.VOICE] if LANG == "en" else json.load(open(f"mix/parts{TAG}.json")):            # part by part, so that pauses inside a line do not count
        i, j = int(s * SR), int((s + d) * SR); over = 10 * np.log10(np.mean(a[i:j] ** 2) / np.mean(r[i:j] ** 2)); room[max(0, i - int(.06 * SR)):j] = np.clip(13.0 - over, 2.5, 12.0)
    room = -np.minimum(uniform_filter1d(-room, int(.16 * SR)), 0); room = signal.sosfiltfilt(signal.butter(1, 3.0, fs=SR, output="sos"), room).clip(0)
    words = signal.sosfiltfilt(signal.butter(2, (700, 4500), "bandpass", fs=SR, output="sos"), m, axis=0)
    m = (m - words * (1 - db(-room * .55))[:, None]) * db(-room * .62)[:, None]; fx = fx * db(-2.6 * talk)[:, None]
    mix = v + m + fx + air; mix = highpass(mix, 24)
    mix *= db(-14.6 - loud(mix)); out, g = limiter(mix, db(-1.25)); more = -14.2 - loud(out); out, g = limiter(mix * db(more), db(-1.25))
    fade = np.clip((cut.END - T) / .35, 0, 1); out *= fade[:, None]
    peak = 20 * np.log10(np.abs(signal.resample_poly(out, 4, 1, axis=0)).max()); print(f"loudness {loud(out):.1f} LUFS, true peak {peak:.1f} dBTP, limiter at most {20*np.log10(g.min()):.1f} dB, below -1 dB for {np.mean(g < db(-1))*100:.1f}% of the time")
    for name, x in (("voice", v), ("music", m), ("effects", fx), ("air", air)): sf.write(f"mix/{name}{TAG}.wav", x, SR, subtype="PCM_24"); print(f"  {name:8s} {loud(x):6.1f} LUFS")
    sf.write(f"mix/film{TAG}.wav", out, SR, subtype="PCM_24")
    # how far the voice stands above everything else, line by line, in the band that carries words
    band = signal.butter(4, (300, 5000), "bandpass", fs=SR, output="sos"); a, r = signal.sosfilt(band, v.mean(1)), signal.sosfilt(band, (m + fx + air).mean(1))
    for (s, d, w) in cut.VOICE if LANG == "en" else [(s, d, "") for s, d in json.load(open(f"mix/parts{TAG}.json"))]:
        i, j = int(s * SR), int((s + d) * SR); print(f"  {s:6.2f}  voice over the rest {10*np.log10(np.mean(a[i:j]**2)/np.mean(r[i:j]**2)):5.1f} dB   {w}")
