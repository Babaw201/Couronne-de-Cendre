#!/usr/bin/env bash
set -euo pipefail

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
project_root="$(cd "${script_dir}/.." && pwd)"
test_tmp="$(mktemp -d)"

cleanup() {
  rm -r -- "${test_tmp}"
}
trap cleanup EXIT

"${project_root}/node_modules/.bin/esbuild" \
  "${project_root}/tests/game-rules.test.ts" \
  --bundle \
  --format=esm \
  --platform=node \
  --outfile="${test_tmp}/game-rules.test.mjs"

node --test "${test_tmp}/game-rules.test.mjs"
