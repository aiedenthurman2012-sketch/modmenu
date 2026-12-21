#!/usr/bin/env bash
# Usage: ./run.sh /path/to/game [port]
#        ./run.sh --remove /path/to/game
set -euo pipefail

HERE="$(cd "$(dirname "$0")" && pwd)"
TAG='<script src="modmenu/modmenu.js"></script>'

REMOVE=0
if [ "${1:-}" = "--remove" ]; then REMOVE=1; shift; fi

GAME="${1:-}"
PORT="${2:-8000}"

if [ -z "$GAME" ] || [ ! -f "$GAME/index.html" ]; then
  echo "Usage: ./run.sh [--remove] /path/to/game [port]  (folder must contain index.html)" >&2
  exit 1
fi
command -v python3 >/dev/null || { echo "python3 is required" >&2; exit 1; }

# Add or remove the script tag, leaving the rest of index.html alone.
python3 - "$GAME/index.html" "$TAG" "$REMOVE" <<'PY'
import sys
path, tag, remove = sys.argv[1], sys.argv[2].encode(), sys.argv[3] == "1"
html = open(path, "rb").read()
if remove:
    html = html.replace(tag + b"\n", b"")
elif tag not in html:
    i = html.lower().rfind(b"</body>")
    i = len(html) if i < 0 else i
    html = html[:i] + tag + b"\n" + html[i:]
open(path, "wb").write(html)
PY

if [ "$REMOVE" = 1 ]; then
  rm -f "$GAME/modmenu/modmenu.js" "$GAME/modmenu/mods.json"
  rmdir "$GAME/modmenu" 2>/dev/null || true
  echo "Mod menu removed."
  exit 0
fi

mkdir -p "$GAME/modmenu"
cp "$HERE/modmenu.js" "$HERE/mods.json" "$GAME/modmenu/"

echo "Open http://localhost:$PORT  (Ctrl+C to stop)"
cd "$GAME"
exec python3 -m http.server "$PORT" --bind 127.0.0.1
