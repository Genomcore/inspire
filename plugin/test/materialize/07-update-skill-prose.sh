#!/usr/bin/env bash
# The pair of refusals must not form a closed loop.
# Moved from test-materialize.sh:658-687.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
PLUGIN_ROOT="$HERE/.."
REPO="$(cd -P "$HERE/../.." && pwd -P)"
SCRIPT="$PLUGIN_ROOT/scripts/materialize.sh"
. "$HERE/lib/assert.sh"
. "$HERE/lib/fixtures.sh"

# ---------------------------------------------------------------------------
# THE PAIR OF REFUSALS ABOVE AND BELOW MUST NOT FORM A CLOSED LOOP. init refuses
# an unmigrated pre-0.3 tree and points at /inspire:update (asserted above);
# update/SKILL.md used to refuse when .inspire.lock was absent, telling the
# operator "this project was never initialized" and sending them to
# /inspire:init. But a pre-0.3 project may legitimately have NO lock — the
# install.sh-era installer wrote one only when both a manifest and jq were
# present, and detection works fine without one (test-upgrade.sh: "detect 0.2.1
# with no lock at all"). So the two instructions pointed at each other with no
# exit, and one of them stated something false about the operator's project.
# Prose is all that was wrong, and prose is what is asserted.
# ---------------------------------------------------------------------------
US="$PLUGIN_ROOT/skills/update/SKILL.md"
check "update skill: exists where the assertions below can see it" "[ -f '$US' ]"
# Grep a FLATTENED copy, not the file: markdown wraps, and the sentence this must
# never say again was itself split across two lines ("this project was never" /
# "initialized — direct the operator to /inspire:init"), so a line-oriented grep
# for it passed even before the fix. Whitespace-squeezed, the claim is visible
# however it is wrapped, and so is a re-worded reintroduction of it.
US_FLAT="$(mktemp)"; tr '\n' ' ' < "$US" | tr -s ' ' > "$US_FLAT"
check "update skill: never claims a missing lock means the project was never initialized" \
  "! grep -qi 'never initialized' '$US_FLAT'"
check "update skill: says the version is identified from disk" \
  "grep -qi 'from what is actually on disk' '$US_FLAT'"
check "update skill: names the legitimate no-lock pre-0.3 case" \
  "grep -qi 'may legitimately have no lock' '$US_FLAT'"
check "update skill: warns that redirecting to init is the closed loop" \
  "grep -qi 'closed loop' '$US_FLAT'"
check "update skill: reads only the migrations the update lists" \
  "grep -q '## Step 8 — Migrations' '$US_FLAT' && grep -q 'Read only those, one at a time, and never the others' '$US_FLAT'"
check "update skill: every migration asks, and a skipped one is not offered again" \
  "grep -q 'Every migration asks; none writes before the operator' '$US_FLAT' && grep -q 'no later update offers this migration again' '$US_FLAT'"
check "update skill: a layered KB leaves the concept-KB migrations pending for /inspire:migrate" \
  "grep -q 'needs: concept-kb' '$US_FLAT' && grep -q 'it stays pending, and \`/inspire:migrate\` offers it at its end' '$US_FLAT'"
check "update skill: a migration is settled only once applied, skipped or had nothing to do" \
  "grep -q 'migrations.sh\" settle' '$US_FLAT' && grep -q 'A migration the session never reached stays pending' '$US_FLAT'"
MS_FLAT="$(mktemp)"; tr '\n' ' ' < "$PLUGIN_ROOT/skills/migrate/SKILL.md" | tr -s ' ' > "$MS_FLAT"
check "migrate skill: offers the concept-KB migrations after the links" \
  "grep -q '## Step 5 — The migrations that need the concept KB' '$MS_FLAT' && grep -q 'migrations.sh\" concept-kb' '$MS_FLAT' && grep -q 'migrations.sh\" add' '$MS_FLAT'"
rm -f "$MS_FLAT"
check "update skill: the writes it causes commit nothing" "grep -q 'commits none' '$US_FLAT'"
check "update skill: no one-off release step is left in its body" \
  "! grep -q 'removeQueries' '$US_FLAT' && ! grep -q 'heading-keys.sh' '$US_FLAT' && ! grep -q 'adr-split.sh' '$US_FLAT'"
rm -f "$US_FLAT"

summary
