"""
Runs a script of this folder inside an installed Blender, which knows the graphics card:

    blender -b --python-use-system-env -P in-blender.py -- bake.py full 4096 128

Blender brings its own Python without Pillow and SciPy. Put them into a folder and name it in PYTHONPATH, see README.md.
"""
import runpy
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
sys.path.insert(0, str(here)); sys.argv = sys.argv[sys.argv.index("--") + 1:]
runpy.run_path(str(here / sys.argv[0]), run_name="__main__")
