#!/usr/bin/env bash
# .inspire/bin/features.sh in a project (T6/AC-3): it lists the features of the spec with
# the shipped deriver.js and nothing else, one line each with id, title, priority and
# state, finds them by text in their id or title, reads its roots from SDD_KB_ROOT and
# SDD_SPEC_ROOT, writes nothing, and says what is missing when Bun is not installed.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$(cd -P "$HERE/.." && pwd -P)"
. "$HERE/lib/assert.sh"

BIN="$PLUGIN_ROOT/base/bin"

# write <root> <path> — the body comes on stdin.
write() {
  mkdir -p "$(dirname "$1/$2")"
  cat > "$1/$2"
}

# A project that holds the two shipped files and a KB of three features in two modules,
# one feature set aside by /inspire:migrate and a feature template: no INSPIRE Factory
# checkout, no deriver source, no node_modules.
project() {
  local root="$1" spec="$2"
  mkdir -p "$root/.inspire/bin"
  cp "$BIN/features.sh" "$BIN/deriver.js" "$root/.inspire/bin/"
  write "$root" "$spec/_modules/accounts/_features/ACC-01.feature.md" <<'EOF'
# ACC-01: Sign in

**State:** 🔵 In progress
**Priority:** Core

## UC7: Acceptance criteria
- [ ] AC-1: A member with a valid password is signed in.
EOF
  write "$root" "$spec/_modules/accounts/_features/ACC-02.feature.md" <<'EOF'
# ACC-02: Sign out

**Priority:** Nice-to-have
EOF
  write "$root" "$spec/_modules/billing/_features/BIL-01.feature.md" <<'EOF'
---
id: BIL-01
---
# BIL-01: Monthly invoice report

**State:** 🟡 Planned
**Priority:** Important
EOF
  write "$root" "$spec/_migration/unplaced/ACC-99.feature.md" <<'EOF'
# ACC-99: Set aside by migrate
EOF
  write "$root" "$spec/_modules/accounts/_features/feature.template.md" <<'EOF'
# {ID}: {Title}
EOF
}

work="$(mktemp -d)"
trap 'rm -rf "$work"' EXIT
project "$work/p" inspire_kb/01_spec

out="$(cd "$work/p" && PATH="/usr/bin:/bin" bash .inspire/bin/features.sh 2>&1)"
eq "T6/AC-3 without Bun features.sh exits 127" "$?" "127"
has "T6/AC-3 and names Bun and where to get it" "$out" "Install it from https://bun.sh"

if command -v bun >/dev/null 2>&1 && command -v jq >/dev/null 2>&1; then
  before="$(cd "$work/p" && find . -type f | LC_ALL=C sort | xargs shasum | shasum)"

  out="$(cd "$work/p" && bash .inspire/bin/features.sh 2>"$work/err")"
  eq "T6/AC-3 with no text features.sh lists every feature of the spec: exit 0" "$?" "0"
  eq "T6/AC-3 one line each: id, title, priority and state, by id; none for a missing state" "$out" \
"ACC-01  Sign in  [Core]  🔵 In progress
ACC-02  Sign out  [Nice-to-have]  none
BIL-01  Monthly invoice report  [Important]  🟡 Planned"
  hasnt "T6/AC-3 a feature set aside under _migration/ is not listed" "$out" "ACC-99"
  hasnt "T6/AC-3 a template is not listed" "$out" "{ID}"

  eq "T6/AC-3 a text finds by id, in any case" \
     "$(cd "$work/p" && bash .inspire/bin/features.sh acc-0 | cut -d' ' -f1 | tr '\n' ' ')" "ACC-01 ACC-02 "
  eq "T6/AC-3 a text of several words finds by title, in any case" \
     "$(cd "$work/p" && bash .inspire/bin/features.sh MONTHLY invoice | cut -d' ' -f1)" "BIL-01"

  out="$(cd "$work/p" && bash .inspire/bin/features.sh "nothing like it" 2>"$work/err")"
  eq "T6/AC-3 no match prints nothing and exits 0" "$? [$out]" "0 []"

  out="$(cd "$work/p" && bash .inspire/bin/features.sh --json sign 2>"$work/err")"
  eq "T6/AC-3 --json gives id, title, path, priority and state of each feature found" \
     "$(printf '%s' "$out" | jq -c '[.[] | [.id, .title, .path, .priority, .state]]')" \
     '[["ACC-01","Sign in","inspire_kb/01_spec/_modules/accounts/_features/ACC-01.feature.md","Core","🔵 In progress"],["ACC-02","Sign out","inspire_kb/01_spec/_modules/accounts/_features/ACC-02.feature.md","Nice-to-have",null]]'

  printf 'preload = ["./preload.ts"]\n' > "$work/p/bunfig.toml"
  printf 'import { writeFileSync } from "node:fs"\nwriteFileSync("preloaded", "")\n' > "$work/p/preload.ts"
  printf 'SDD_SPEC_ROOT=missing\n' > "$work/p/.env"
  (cd "$work/p" && bash .inspire/bin/features.sh >/dev/null 2>"$work/err")
  eq "T6/AC-3 a bunfig.toml and a .env in the project configure nothing: exit 0, no preload" \
     "$? $([ -e "$work/p/preloaded" ] && echo preloaded || echo clean)" "0 clean"
  rm -f "$work/p/bunfig.toml" "$work/p/preload.ts" "$work/p/.env"
  eq "T6/AC-3 features.sh writes nothing in the project" \
     "$(cd "$work/p" && find . -type f | LC_ALL=C sort | xargs shasum | shasum)" "$before"

  project "$work/q" docs/spec
  (cd "$work/q" && bash .inspire/bin/features.sh >/dev/null 2>"$work/err")
  eq "T6/AC-3 a spec outside inspire_kb/01_spec/ exits 5 with no override" "$?" "5"
  eq "T6/AC-3 SDD_SPEC_ROOT names the spec, as for every script in bin/" \
     "$(cd "$work/q" && SDD_SPEC_ROOT=docs/spec bash .inspire/bin/features.sh --json invoice | jq -r '.[].path')" \
     "docs/spec/_modules/billing/_features/BIL-01.feature.md"
  project "$work/r" docs/kb/01_spec
  eq "T6/AC-3 SDD_KB_ROOT names the KB the spec lies in" \
     "$(cd "$work/r" && SDD_KB_ROOT=docs/kb bash .inspire/bin/features.sh --json invoice | jq -r '.[].id')" "BIL-01"
else
  skipped 13 "T6/AC-3 features.sh lists the features of a project (needs bun and jq)"
fi

summary
