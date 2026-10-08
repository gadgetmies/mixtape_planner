#!/usr/bin/env bash
# Rebuild the headless core and prove it is byte-identical to a vendored copy.
#
#   scripts/check-core-identity.sh <path-to-vendored-setplanner_core.js>
#
# e.g. scripts/check-core-identity.sh \
#        ../track-feature-extractor/apps/desktop/vendor/setplanner_core.js
#
# Runs `build:core` (pinned esbuild, tfe's flags) into build-core/ and `cmp`s
# the output with the given file. Exact identity is required: no header is
# stripped (the recovered sources rebuild the tfe 20510a91 bundle exactly, see
# docs/core-recovery.md). Exit 0 = identical, 1 = differs, 2 = usage/build error.
set -euo pipefail

if [ $# -ne 1 ] || [ ! -f "$1" ]; then
  echo "usage: $0 <path-to-vendored-setplanner_core.js>" >&2
  exit 2
fi
vendored="$1"
root="$(cd "$(dirname "$0")/.." && pwd)"
out="$root/build-core/setplanner_core.js"

cd "$root"
node_modules/.bin/esbuild --version | sed 's/^/esbuild /'
npm run --silent build:core || exit 2

if cmp "$out" "$vendored"; then
  echo "IDENTICAL: $out == $vendored"
else
  echo "DIFFERS: $out vs $vendored" >&2
  diff "$vendored" "$out" | head -40 >&2 || true
  exit 1
fi
