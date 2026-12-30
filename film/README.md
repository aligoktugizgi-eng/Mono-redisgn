# MONOBLOK film

60 seconds, 16:9, 24 frames a second. Everything here makes the film: scenes, edit, titles, subtitles, sound.

## How it is built

| Step | Files |
| --- | --- |
| Timeline: every cut, cue and voice line, English and Turkish | `cut.py`, `voice.json`, `voice_tr.json` |
| 3D scenes (Blender 5.3 as a Python module, Cycles) | `s1.py` hall and sign, `s2rock.py` stone (real 3D rocks, dropped with physics), `s2deep.py` polished concrete, `s2b.py` steel, `s2resin.py`, `s3.py` layers in motion, `s3b.py` layer close-ups, `s4a.py` aisle, `drops.py`; shared: `studio.py`, `system.py`, `groups.py` |
| Render queue | `farm.sh` runs `jobs/*.job` in name order |
| One render, every lamp apart, relit in the edit | `groups.py`, `relight.py`, `space.py` |
| Edit, titles, burned-in subtitles, grade | `comp.py`, `type.py`, `grade.py`, `tone.py` |
| Sound: voice places and mix (`FILM_LANG=tr` for Turkish) | `sound/voice.py`, `sound/mix.py`; recordings in `audio/` |
| Export and files to hand over | `export.py`, `deliver.sh`, `subtitles.py` |
| Check of a finished file: odd frames, stutter, black stretches, loudness | `check_film.py` |

`floor/` holds the floor model and its textures (from the website), `photo/` the enlarged official photos. The sound scripts expect `eleven/` (= `audio/`) and `mix/` (= `sound/`) in the work folder, and the packages soundfile and pyloudnorm.

## Making it on one PC

`build.py` makes everything: stone textures, 3D shots, lamp layers, edit, sound and the files to hand over, in 4K. It works in steps, stops in time and goes on where it stopped. A graphics card renders the 3D shots with motion blur.

1. Put this `film/` folder into an empty folder, and `xcoat.mp4`, `hangar.mp4` and `epoxy.mp4` (the camera moves, from the ElevenLabs flow below) into `video/` beside it.
2. Run `bash film/pc.sh 9` until it says that the film is finished. The first run sets up Python and Blender's renderer inside that folder. It needs [uv](https://docs.astral.sh/uv/) and ffmpeg.
3. The film is in `out/final/`, a look at every shot in `out/look/`. Delete the folder and everything is gone.

## Sources

- Words, numbers and claims: monoblok.com.tr only. Layer thicknesses in the 3D floor are illustrative.
- Photos: official site pictures (X-COAT hall, hangar, resin application, test equipment, MonoDizayn drawing), enlarged.
- Three short camera moves (X-COAT hall, hangar, resin application) were generated from those official photos with Veo 3.1 in ElevenLabs, flow `mBxYZMay5XycnMMS8qYh`.
- Voices: ElevenLabs "Oliver Silk" (English) and "Ahmet - Deep, Reassuring and Calm" (Turkish; words and titles follow the official Turkish site). Score and sound effects: ElevenLabs. The Starter plan's music terms cover online and offline commercial use, except film, TV, radio and cinema.

## State

Finished on 28 December 2026 in English and Turkish: 60 seconds, 3840 x 2160, 10 bit, with and without subtitles, plus 1080p versions. All 3D shots were rendered in 4K on one PC with a GeForce RTX 4070 Ti, which took about two hours; the finished files are on that PC in `film-render/out/final/`.

`MONOBLOK_film_v2_1080p.mp4` in this folder is an early preview with small stand-ins for some shots, not the finished film.
