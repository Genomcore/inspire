#!/usr/bin/env bash
# plugin/base/bin/test/test-cases-hash.sh — what the hash of the acceptance criteria
# covers: `cases-match-criteria.sh --hash`
#
# The hash is what makes reviewed test cases out of date when a criterion changes. It
# covers the whole section and leaves out the checkbox, the line wrapping and the HTML
# comments. It is the same in every locale.
#
# Usage: bash plugin/base/bin/test/test-cases-hash.sh

set -uo pipefail

HERE="$(cd -P "$(dirname "$0")" && pwd -P)"
CHECK="$HERE/../cases-match-criteria.sh"
W="$(mktemp -d)"
trap 'rm -rf "$W"' EXIT

pass=0; fail=0
ok(){ echo "PASS $1"; pass=$((pass+1)); }
bad(){ echo "FAIL $1"; fail=$((fail+1)); }
same(){ if [ "$2" = "$3" ]; then ok "$1"; else bad "$1 ($2 / $3)"; fi; }
differs(){ if [ "$2" != "$3" ]; then ok "$1"; else bad "$1 (both $2)"; fi; }

# hash_of — the hash of a feature whose criteria section is stdin.
hash_of() {
  {
    printf '# SHR-05: See and remove friends\n\n## UC6: Postconditions\n\nNothing changes.\n\n'
    printf '## UC7: Acceptance criteria\n\n'
    cat
    printf '\n## Notes\n\n%s\n' "${NOTES:-A note.}"
  } > "$W/SHR-05.feature.md"
  "$CHECK" --hash "$W/SHR-05.feature.md"
}

NBSP="$(printf '\302\240')"

BASE="$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"

case "$BASE" in
  [0-9a-f]*) [ "${#BASE}" -eq 64 ] && ok "the hash is a SHA-256" || bad "the hash is a SHA-256 ($BASE)" ;;
  *) bad "the hash is a SHA-256 ($BASE)" ;;
esac

# ── What does not change the hash ───────────────────────────────────────────
same "a criterion marked done keeps the hash" "$BASE" "$(hash_of <<'MD'
- [x] AC-1: The page lists every friend, ordered by name.
- [X] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
same "a criterion wrapped again keeps the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend,
      ordered by name.
- [ ] AC-2: Remove on a friend opens a
  confirmation,   "Remove {name}?".
MD
)"
same "an empty line between two criteria keeps the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.

- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
same "an HTML comment that starts a line keeps the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
<!-- decided in May -->
  <!--
- [ ] AC-3: A criterion that is not written yet.
-->
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
same "a change in another section keeps the hash" "$BASE" "$(NOTES="Another note." hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"

# ── What changes it ─────────────────────────────────────────────────────────
differs "a changed criterion changes the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by date.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
differs "two criteria in another order change the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
- [ ] AC-1: The page lists every friend, ordered by name.
MD
)"
AFTER_EMPTY="$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.

  The list shows at most 50 friends.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
differs "text after an empty line is part of the hash" "$BASE" "$AFTER_EMPTY"
differs "a change in text after an empty line changes the hash" "$AFTER_EMPTY" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.

  The list shows at most 20 friends.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
NO_INDENT="$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend,
ordered by name.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
same "a continuation without indent reads as the same criterion" "$BASE" "$NO_INDENT"
differs "a change in a continuation without indent changes the hash" "$NO_INDENT" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend,
ordered by date.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
NO_BOX="$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
- The owner sees the list within 2 s.
MD
)"
differs "a bullet without a checkbox is part of the hash" "$BASE" "$NO_BOX"
differs "a change in a bullet without a checkbox changes the hash" "$NO_BOX" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
- The owner sees the list within 6 s.
MD
)"
differs "a criterion put inside a comment changes the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
<!-- - [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?". -->
MD
)"

# ── `<!--` that is not a comment hides nothing ───────────────────────────────
differs "a comment after text on its line is part of the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name. <!-- at most 50 -->
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
QUOTED="$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, and a name with `<!--` shows as text.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
differs "a criterion after a quoted \`<!--\` is still part of the hash" "$QUOTED" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, and a name with `<!--` shows as text.
- [ ] AC-2: Delete on a friend opens a confirmation, "Delete {name}?".
MD
)"
UNCLOSED="$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
<!-- to do
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
MD
)"
differs "a criterion after a comment that nothing closes is still part of the hash" "$UNCLOSED" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
<!-- to do
- [ ] AC-2: Delete on a friend opens a confirmation, "Delete {name}?".
MD
)"

differs "text after the end of a comment on its line is part of the hash" "$BASE" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".
<!-- new --> - [ ] AC-3: With no friend, the page shows "No friends yet."
MD
)"
EMPTY="$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
<!-->
- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".

A friend goes from Asked --> Accepted.
MD
)"
differs "a criterion after an empty comment is still part of the hash" "$EMPTY" "$(hash_of <<'MD'
- [ ] AC-1: The page lists every friend, ordered by name.
<!-->
- [ ] AC-2: Delete on a friend opens a confirmation, "Delete {name}?".

A friend goes from Asked --> Accepted.
MD
)"

# ── The locale ──────────────────────────────────────────────────────────────
hash_with_nbsp() {
  printf -- '- [ ] AC-1: The page lists every friend,%sordered by name.\n- [ ] AC-2: Remove on a friend opens a confirmation, "Remove {name}?".\n' "$NBSP" \
    | hash_of
}
IN_C="$(LC_ALL=C hash_with_nbsp)"
for locale in en_US.UTF-8 C.UTF-8 es_ES.UTF-8; do
  same "a no-break space hashes the same under $locale" "$IN_C" "$(LC_ALL="$locale" LANG="$locale" hash_with_nbsp 2>/dev/null)"
done
same "a no-break space reads as a space" "$BASE" "$IN_C"

echo ""
echo "Passed: $pass · Failed: $fail"
[ "$fail" -eq 0 ]
