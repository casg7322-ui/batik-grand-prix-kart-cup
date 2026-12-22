#!/usr/bin/env bash
# Regenerate screenshots/ from the game's own deterministic ?shot= scenes.
# Needs a Chromium/Chrome binary in $CHROME and python3+Pillow for JPEG encoding.
set -euo pipefail
cd "$(dirname "$0")/.."
CHROME="${CHROME:-chromium}"
python3 -m http.server 8791 --directory . >/dev/null 2>&1 &
SERVER=$!
trap 'kill $SERVER' EXIT
sleep 1
mkdir -p screenshots /tmp/batik-shots
for pair in "1-cover cover" "2-race race" "3-cup-standings standings" "4-champion trophy"; do
  set -- $pair
  "$CHROME" --headless=new --disable-gpu --no-sandbox --hide-scrollbars \
    --window-size=1280,720 --virtual-time-budget=15000 \
    --screenshot="/tmp/batik-shots/$1.png" \
    "http://127.0.0.1:8791/game/index.html?shot=$2" >/dev/null 2>&1
  python3 -c "
from PIL import Image
im = Image.open('/tmp/batik-shots/$1.png').convert('RGB')
assert im.size == (1280, 720), im.size
im.save('screenshots/$1.jpg', quality=84, optimize=True)
print('screenshots/$1.jpg', im.size)
"
done
ls -l screenshots/
