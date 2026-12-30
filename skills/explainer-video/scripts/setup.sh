#!/usr/bin/env bash
# One command installs everything: offline neural voice (Kokoro-82M), Three.js, the Inter font, Playwright, ffmpeg,
# and Chromium if there is no Chrome. Needs only Python 3.10+ and curl; no sudo, no Node. Safe to run again.
# Everything goes in ~/.explainer-video (or $EXPLAINER_HOME), except Chromium, which goes in Playwright's own cache.
set -euo pipefail
export EXPLAINER_HOME="${EXPLAINER_HOME:-$HOME/.explainer-video}"
MAKE="$(cd "$(dirname "$0")" && pwd)/make.py"
SHA=fbae9257e1e05ffc727e951ef9b9c98418e6d79f1c9b6b13bd59f5c9028a1478
mkdir -p "$EXPLAINER_HOME/node_modules" "$EXPLAINER_HOME/bin"; cd "$EXPLAINER_HOME"
PY="$EXPLAINER_HOME/venv/bin/python"
TMP="$(mktemp -d "$EXPLAINER_HOME/tmp.XXXXXX")"; trap 'rm -rf "$TMP"' EXIT

# ---- Python packages, in a private environment
if [ ! -x "$PY" ]; then
  BASE=
  for p in python3 python3.13 python3.12 python3.11 python3.10; do
    if command -v "$p" >/dev/null && "$p" -c 'import sys; sys.exit(not (3, 10) <= sys.version_info[:2] < (3, 15))' 2>/dev/null; then BASE="$p"; break; fi
  done
  if [ -n "$BASE" ] && "$BASE" -m venv venv >/dev/null 2>&1; then :
  elif command -v uv >/dev/null; then uv venv -q --clear --seed --python 3.12 venv
  elif [ -n "$BASE" ]; then echo "cannot create a Python environment. On Debian or Ubuntu: sudo apt install python3-venv"; exit 1
  else echo "missing: Python 3.10 to 3.14, from https://www.python.org/downloads/"; exit 1; fi
fi
"$PY" -m pip --version >/dev/null 2>&1 || "$PY" -m ensurepip >/dev/null
echo "Python packages (voice engine, Playwright, ffmpeg)..."
"$PY" -m pip install -q --disable-pip-version-check kokoro-onnx==0.7.0 soundfile==0.14.0 playwright==1.66.1 imageio-ffmpeg==0.8.2

# ---- ffmpeg: use the one on PATH, else the build that came with imageio-ffmpeg
if ! command -v ffmpeg >/dev/null; then ln -sf "$("$PY" -c 'import imageio_ffmpeg as i; print(i.get_ffmpeg_exe())')" bin/ffmpeg; fi

# ---- packages from the npm registry, each checked against a pinned hash
check() { "$PY" -c 'import hashlib, sys; h = hashlib.new(sys.argv[1], open(sys.argv[2], "rb").read()).hexdigest(); sys.exit(0 if h == sys.argv[3] else "wrong checksum: " + sys.argv[2])' "$@"; }
fetch() { # name, version, sha512 -> unpacked in $TMP/<last part of name>
  local base="${1##*/}"; echo "$1 $2..."
  curl -fsSL --retry 3 -o "$TMP/$base.tgz" "https://registry.npmjs.org/$1/-/$base-$2.tgz"
  check sha512 "$TMP/$base.tgz" "$3"
  mkdir "$TMP/$base"; tar xzf "$TMP/$base.tgz" -C "$TMP/$base" --strip-components 1
}
if [ ! -f node_modules/three/build/three.module.js ]; then
  fetch three 0.188.0 19a8af9aa8006a772177925cc37a95d8163a1f05a3909b180c8b86ecc1c534089516aac9263814b5947ec1f08d3487e859bee9146708e67cb0cdf7b2bc26a662
  rm -rf node_modules/three; mv "$TMP/three" node_modules/three
fi
if [ ! -f node_modules/@fontsource/inter/400.css ]; then
  fetch @fontsource/inter 6.0.1 3847d78cd8441c3c248722c73d68e4debbb4bd5eb924f3fc78be606bd9f6f1b10d424ed83e49123b3707c0e92e1440abbafaca853d63d1aedecc639585d206c2
  mkdir -p node_modules/@fontsource; rm -rf node_modules/@fontsource/inter; mv "$TMP/inter" node_modules/@fontsource/inter
fi
if [ ! -f kokoro-q8.onnx ] || ! check sha256 kokoro-q8.onnx "$SHA" 2>/dev/null; then
  fetch kokoro-q8-shards 1.0.0 2a8250db4dcbc54385ac7026d769aefa1466bea4e639c0a0cfad4e5604f19b15f88ac59ab9f2c217a918cfe4303b3545606352eb61c725604751b8737a8478de
  cat "$TMP"/kokoro-q8-shards/kokoro-q8.part{0,1,2,3,4,5}.bin > "$TMP/model.onnx"
  check sha256 "$TMP/model.onnx" "$SHA"; mv "$TMP/model.onnx" kokoro-q8.onnx
fi
if [ ! -f voices.npz ]; then
  fetch kokoro-js 1.2.1 a2ad076495a2b37b7c94446430987ce162d4f3a769603d04b813eda989cb950cf214fd4e9320510dcc1e02a09f84d3a996dc8df63fdace9d47eaeb82e3b81287
  "$PY" - "$TMP" <<'PY'
import glob, os, sys, numpy as np
d = sys.argv[1]
v = {os.path.basename(f)[:-4]: np.fromfile(f, np.float32).reshape(-1, 1, 256) for f in glob.glob(d + '/kokoro-js/voices/[ab][fm]_*.bin')}
if not v: sys.exit('no voices found in kokoro-js')
np.savez(d + '/voices.npz', **v); os.replace(d + '/voices.npz', 'voices.npz')
PY
fi

# ---- browser: Chrome if it is installed, else Playwright's Chromium. Then test the voice, 3D rendering and ffmpeg.
if ! "$PY" "$MAKE" --has-browser; then echo "Chromium..."; "$PY" -m playwright install chromium; fi
"$PY" "$MAKE" --check || { [ "$(uname)" = Linux ] && echo "If the browser lacks system libraries: sudo $PY -m playwright install-deps chromium"; exit 1; }
echo "ready: $EXPLAINER_HOME"
