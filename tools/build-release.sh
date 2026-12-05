#!/usr/bin/env bash
# Builds the release download: casework-<version>-web.zip, holding exactly what the arcade deploy
# ships (see .github/workflows/test.yml: the pages and styles, the compiled dist/, the engine files
# and the content packs) inside a top folder casework-<version>-web/, plus both licence files and a
# version.txt. Compiles first, as the deploy does (npm ci, then tsconfig.build.json), but into a
# staging folder: the release workflow passes `dist` as out-dir, which is also tsc's own outDir.
#   tools/build-release.sh <version> [out-dir]   (out-dir defaults to dist-release)
set -euo pipefail
version="${1:?usage: tools/build-release.sh <version> [out-dir]}"
out="${2:-dist-release}"
slug=casework
name="$slug-$version-web"
root="$(cd "$(dirname "$0")/.." && pwd)"
mkdir -p "$out"
out="$(cd "$out" && pwd)"
stage="$(mktemp -d)"
trap 'rm -rf "$stage"' EXIT
(cd "$root" && npm ci --no-audit --no-fund && npx tsc -p tsconfig.build.json --outDir "$stage/compiled")
site="$stage/$name"
mkdir -p "$site"
cp "$root"/*.html "$root"/*.css "$site/"
cp -R "$stage/compiled" "$site/dist"
if [ -d "$root/engine" ]; then mkdir -p "$site/engine" && cp "$root"/engine/*.js "$root"/engine/*.wasm "$site/engine/"; fi
if [ -d "$root/packs" ]; then cp -R "$root/packs" "$site/"; fi
cp "$root/LICENSE" "$root/LICENSE-CONTENT.md" "$site/"
printf '%s\n' "$version" > "$site/version.txt"
rm -f "$out/$name.zip"
(cd "$stage" && python3 -m zipfile -c "$out/$name.zip" "$name")
echo "$out/$name.zip"
