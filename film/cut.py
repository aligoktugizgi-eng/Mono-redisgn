"""
The timeline. Picture, titles, subtitles and sound all read their times from here, in seconds.
Every cut sits on the music: 72 beats a minute, a chord every eight or four beats, the music starting 0.70 s before the film.
A voice line is (start, seconds it is expected to last, words). Real lengths replace the estimates once the voice exists.
"""
import json
import os
from pathlib import Path

FPS = 24
MUSIC, BEAT = 0.70, 60 / 72                                              # seconds of music before the first frame; one beat


def beat(n):
    return n * BEAT - MUSIC


# name, start. A shot ends where the next one starts.
SHOTS = [
    ("s1", 0.0),            # the hall lights up, the sign and its mirror image appear
    ("stone", 8.467),       # fresh fracture
    ("polished", 10.967),   # the same concrete, polished
    ("steel", 12.633),      # hooked fibres
    ("resin", 14.30),       # the pour
    ("block", 16.80),       # the finished floor, light crossing it: "a floor is not a surface"
    ("open", 19.30),        # layers separate: "it is a system"
    ("concrete", 22.633),
    ("primer", 24.30),
    ("seal", 25.967),
    ("close", 28.467),      # layers lock
    ("aisle", 32.633),
    ("xcoat", 35.967),
    ("drops", 38.467),
    ("hangar", 40.133),
    ("draw", 42.633),       # designed
    ("apply", 43.744),      # built
    ("test", 44.855),       # tested
    ("years", 45.967),
    ("metres", 49.30),
    ("sign", 52.633),       # back in the hall
    ("end", 60.0),
]
VOICE = [
    (1.9, 1.5, "Before the first wall."),
    (4.1, 1.6, "Before the first machine."),
    (6.5, 1.4, "There is the floor."),
    (9.2, 0.7, "Stone."),
    (12.9, 0.7, "Steel."),
    (15.3, 0.8, "Resin."),
    (18.3, 1.7, "A floor is not a surface."),
    (20.7, 1.3, "It is a system."),
    (23.8, 1.2, "Concrete carries."),
    (25.5, 1.0, "Primer bonds."),
    (27.1, 1.1, "Resin seals."),
    (32.1, 2.9, "Millimetric flatness, down the narrow aisle."),
    (36.0, 3.3, "Resistance to chemicals, to oil, to load."),
    (40.3, 2.5, "Performance, under the heaviest traffic."),
    (43.3, 3.0, "Designed, built and tested by one team."),
    (47.3, 1.9, "For more than twenty-nine years."),
    (49.8, 2.5, "Across more than thirty million square metres."),
    (53.6, 1.0, "Monoblok."),
    (55.3, 2.6, "Every success stands on solid ground."),
]
TURKISH = ["İlk duvardan önce.", "İlk makineden önce.", "Zemin vardır.", "Taş.", "Çelik.", "Reçine.", "Zemin bir yüzey değil,", "bir sistemdir.",
           "Beton taşır.", "Astar bağlar.", "Reçine korur.", "Dar koridorda milimetrik düzlük.", "Kimyasala, yağa, yüke direnç.", "En ağır trafiğin altında performans.",
           "Tasarım, uygulama ve test, tek ekipte.", "Yirmi dokuz yılı aşkın süredir.", "Otuz milyon metrekareyi aşkın zeminde.", "Monoblok.", "Her başarının sağlam bir zemini vardır."]


def spoken(name, words):
    """The real times of a narration, written by the voice step as [[start, seconds], ...]; the estimates until it exists."""
    real = Path(__file__).resolve().parent / name
    times = json.loads(real.read_text()) if real.exists() else [(a, d) for a, d, _ in VOICE]
    assert len(times) == len(words)
    return [(a, d, w) for (a, d), w in zip(times, words)]


VOICES = {"en": spoken("voice.json", [w for _, _, w in VOICE]), "tr": spoken("voice_tr.json", TURKISH)}
VOICE = VOICES[os.environ.get("FILM_LANG", "en")]
START = dict(SHOTS)
END = START["end"]
NAMES = [n for n, _ in SHOTS[:-1]]


def leaves(i, voice=None):
    """When subtitle i goes: a moment after the voice, or with the picture if the shot changes in that moment."""
    voice = voice or VOICE
    start, long_, _ = voice[i]
    end = start + long_
    stop = end + 0.45
    if i + 1 < len(voice):
        stop = min(stop, voice[i + 1][0] - 0.05)
    for _, at in SHOTS:
        if end < at < stop:
            stop = at - 0.01
            break
    return stop


def span(name):
    i = [n for n, _ in SHOTS].index(name)
    return SHOTS[i][1], SHOTS[i + 1][1]


def long(name):
    a, b = span(name)
    return b - a


def at(t):
    """The shot on screen at second t, and the seconds since it began."""
    name, start = SHOTS[0]
    for n, s in SHOTS[:-1]:
        if t >= s - 1e-6:
            name, start = n, s
    return name, t - start


# --- light cues in scene 1 and in the ending, shared by picture and sound
LAMPS_ON = [beat(n) for n in (2, 3, 4, 5, 5.5, 6, 6.5, 7, 7.5)]           # far to near, faster and faster
SIGN_ON = beat(8)                                                        # the second chord
MIRROR_ON = 6.7
LOCKS = [beat(36), beat(37), beat(38)]                                   # primer, coating, top coat land
LAMPS_OFF = [beat(68.5 + .25 * n) for n in range(9)]                     # near to far
SIGN_OFF = beat(71.5)
if __name__ == "__main__":
    for n in NAMES:
        a, b = span(n)
        print(f"{n:9s} {a:6.2f} – {b:6.2f}  {b - a:4.2f} s  {round((b - a) * FPS):4d} frames   " + " | ".join(w for s, d, w in VOICE if a <= s < b))
    for (a, d, w), (b, _, _) in zip(VOICE, VOICE[1:]):
        assert a + d <= b + 1e-6, w
