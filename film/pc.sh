#!/bin/bash
# pc.sh [minutes] : makes the film on this PC. The first time it sets up its own Python; every time it goes on where it stopped.
# Everything stays inside the folder above this one: delete that folder and all of it is gone.
cd "$(dirname "$0")/.." || exit 1
here=$(cygpath -m "$PWD" 2>/dev/null || pwd)
export UV_CACHE_DIR="$here/.uv/cache" UV_PYTHON_INSTALL_DIR="$here/.uv/python" UV_LINK_MODE=copy PYTHONUTF8=1
if [ ! -e venv/ready ] || [ film/requirements.txt -nt venv/ready ]; then
  uv venv -q --allow-existing --python 3.13 venv && uv pip install -q --python venv -r film/requirements.txt && touch venv/ready || exit 1
fi
python=venv/Scripts/python.exe
[ -e $python ] || python=venv/bin/python
exec $python film/build.py "${1:-9}" "${2:-3840}" "${3:-1}"
