#!/bin/bash
# Translates src/ into the files at the top level, so that Safari on iOS 12 and later can read them. GitHub Pages serves the top level.
set -e; cd "$(dirname "$0")"; cp src/index.html src/three.min.js .
for f in sound terrain craft world santa game; do npx --yes esbuild@0.25.0 "src/$f.js" --target=es2018 --charset=utf8 --outfile="$f.js" --allow-overwrite --log-level=warning; done
