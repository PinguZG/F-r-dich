#!/usr/bin/env bash
# Aus dem ausgecheckten Wir-Repo die Oberfläche für Port 8443 aktualisieren.
set -euo pipefail
target="${TAG_TARGET:-/home/pingu/wir-dashboard}"
test -d "$target"
build=$(git log -1 --format=%H -- mein-tag shared/pocketbase.umd.js)
test -n "$build"
if grep -Fq "const VERSION = '$build';" "$target/sw.js"; then exit 0; fi
# Nur versionierte Dateien kopieren. Der Worker markiert den abgeschlossenen Stand.
git -C mein-tag ls-files -z | rsync -ac --from0 --files-from=- --exclude=/sw.js mein-tag/ "$target/"
rsync -ac shared/pocketbase.umd.js "$target/"
mkdir -p "$target/finanzen" "$target/gym"
rsync -ac mein-tag/index.html "$target/gym/index.html"
rsync -ac mein-tag/index.html "$target/finanzen/index.html"
sed "s/BUILD_ID/$build/" mein-tag/sw.js > "$target/sw.js.next"
mv "$target/sw.js.next" "$target/sw.js"
echo "Mein Tag aktualisiert ($build)"
