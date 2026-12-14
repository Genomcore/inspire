#!/usr/bin/env bash
# Maintainer tool: rebuild the deriver from its source.
#
#   build-deriver.sh [--out FILE]
#   build-deriver.sh --source-hash
#
# Reads plugin/deriver-src/src/ and writes one file, plugin/base/bin/deriver.js, or
# FILE. The file starts with three comment lines: what it is, the sha256 of its source
# (--source-hash prints it) and the Bun version that built it. Needs Bun. The source
# has no dependency to install, so the build reads no registry and writes nothing
# inside the repository but the file.
#
# Exit codes: 0 built or printed · 1 build failed · 2 usage or no Bun.
set -euo pipefail
HERE="$(cd -P "$(dirname "$0")" && pwd -P)"
SRC="$HERE/../deriver-src"
OUT="$HERE/../base/bin/deriver.js"
. "$HERE/lib/common.sh"

die() { echo "build-deriver.sh: $2" >&2; exit "$1"; }

# One hash over every file under src/ and the section-id table the source includes,
# by path and content, in a fixed order.
source_hash() {
  local all f
  all="$(mktemp)"
  ( cd "$SRC" && find src -type f | LC_ALL=C sort | while IFS= read -r f; do
      printf '%s\n' "$f"; cat "$f"
    done
    printf '%s\n' "base/bin/section-ids.tsv"; cat "$HERE/../base/bin/section-ids.tsv" ) > "$all"
  sha256_of "$all"
  rm -f "$all"
}

mode=build
while [ $# -gt 0 ]; do
  case "$1" in
    --out)         [ $# -ge 2 ] || die 2 "--out needs a file"; OUT="$2"; shift 2 ;;
    --source-hash) mode=hash; shift ;;
    -h|--help)     sed -n '2,13p' "$0"; exit 0 ;;
    *)             die 2 "unknown argument $1" ;;
  esac
done

if [ "$mode" = hash ]; then source_hash; exit 0; fi

command -v bun >/dev/null 2>&1 || die 2 "bun is required (https://bun.sh)"

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
if ! ( cd "$SRC" && bun build src/deriver.ts --target=bun --outfile="$work/deriver.js" ) >"$work/log" 2>&1; then
  cat "$work/log" >&2
  die 1 "bun build failed"
fi

mkdir -p "$(dirname "$OUT")"
{
  echo "// The INSPIRE deriver. Built by plugin/scripts/build-deriver.sh; edit plugin/deriver-src/ instead."
  echo "// source-sha256: $(source_hash)"
  echo "// bun: $(bun --version)"
  cat "$work/deriver.js"
} > "$OUT"
echo "built $OUT"
