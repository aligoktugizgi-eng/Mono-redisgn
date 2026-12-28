# MONOBLOK film

60 seconds, 16:9, 24 frames a second. Everything here makes the film: scenes, edit, titles, subtitles, sound.

## How it is built

| Step | Files |
| --- | --- |
| Timeline: every cut, cue and voice line, English and Turkish | `cut.py`, `voice.json`, `voice_tr.json` |
| 3D scenes (Blender 5.3 as a Python module, Cycles) | `s1.py` hall and sign, `s2stone.py`, `s2b.py`, `s2resin.py`, `s3.py` layers in motion, `s3b.py` layer close-ups, `s4a.py` aisle, `drops.py`; shared: `studio.py`, `system.py`, `groups.py` |
| Render queue | `farm.sh` runs `jobs/*.job` in name order |
| One render, every lamp apart, relit in the edit | `groups.py`, `relight.py`, `space.py` |
| Edit, titles, burned-in subtitles, grade | `comp.py`, `type.py`, `grade.py`, `tone.py` |
| Sound: voice places and mix (`FILM_LANG=tr` for Turkish) | `sound/voice.py`, `sound/mix.py`; recordings in `audio/` |
| Export and files to hand over | `export.py`, `deliver.sh`, `subtitles.py` |

The scripts expect a work folder with `film/` (these files), `web/` (the website branch, for the floor model and its textures), `site/img/` (official photos), `eleven/` (= `audio/`), `mix/` (= `sound/`), and Python packages numpy, scipy, opencv, bpy, OpenEXR, pyoidn, skia-python, numba, soundfile, pyloudnorm, ncnn.

## Sources

- Words, numbers and claims: monoblok.com.tr only. Layer thicknesses in the 3D floor are illustrative.
- Photos: official site pictures (X-COAT hall, hangar, resin application, test equipment, MonoDizayn drawing), enlarged.
- Three short camera moves (X-COAT hall, hangar, resin application) were generated from those official photos with Veo 3.1 in ElevenLabs, flow `mBxYZMay5XycnMMS8qYh`.
- Voices: ElevenLabs "Oliver Silk" (English) and "Ahmet - Deep, Reassuring and Calm" (Turkish; words and titles follow the official Turkish site). Score and sound effects: ElevenLabs. The Starter plan's music terms cover online and offline commercial use, except film, TV, radio and cinema.

## State

`MONOBLOK_film_v2_1080p.mp4` is a preview: final edit, voice, music, titles and subtitles, but some 3D shots are still small stand-ins (see `jobs/`). Left to do: final 3D renders, polished-concrete close-up with crisp lamp reflections, 4K export, last check of every shot.
