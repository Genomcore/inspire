#!/usr/bin/env bash
# .inspire/bin/review.sh
#
# Composite review — orchestrates the rule scripts and aggregates findings.
# Run by skills (`/inspire-domain review`, `/inspire-feature review`) and
# by the pre-PR hook.
#
# Findings from sub-scripts (JSON lines on stderr) pass through unchanged.
# Stdout receives a human-readable summary.
# Exit code: 0 if all rules pass with no errors; 1 if any error finding; 2 if a
# rule stopped without a verdict (it says why on stderr, as text, not a finding);
# 127 if a tool is missing.
#
# Usage:
#   .inspire/bin/review.sh                # scan whole tree
#   .inspire/bin/review.sh inspire_kb/01_spec/_modules/auth  # scoped scan

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
source "$SCRIPT_DIR/_lib.sh"

sdd_require_tools || exit 127
sdd_require_deriver || exit 127

SCOPE="${1:-$SDD_SPEC_ROOT}"

# Every rule reads links through sdd_links. Read the links of every Markdown file of
# the KB once, in one deriver run, so a rule does not start the deriver per file.
if [ -z "${SDD_LINKS_CACHE:-}" ]; then
  SDD_LINKS_CACHE="$(mktemp -d -t sdd-links.XXXXXX)"
  export SDD_LINKS_CACHE
  trap 'rm -rf "$SDD_LINKS_CACHE"' EXIT
  { find "$SDD_KB_ROOT" "$SDD_SPEC_ROOT" -type f -name '*.md' 2>/dev/null | sort -u > "$SDD_LINKS_CACHE/.list"; } \
    && sdd_deriver links --cache "$SDD_LINKS_CACHE" --list "$SDD_LINKS_CACHE/.list" \
    || true
fi

# Rule scripts to run, in order. The caller can override via the
# SDD_REVIEW_RULES env var (space-separated script names) to run a
# subset.
#
# Ordering: cheap mechanical blockers first, then coherence blockers,
# then lifecycle-progressive (warning-then-blocker), and the advisory
# style checks last — they are the only ones a reader can disagree with.
# Within each tier order is arbitrary but stable.
DEFAULT_RULES="\
frontmatter-mechanics.sh \
acyclic-deps.sh \
component-deps.sh \
sections-present.sh \
no-todos.sh \
links-resolve.sh \
action-fields-in-entity.sh \
entity-coherence.sh \
entity-datastore.sh \
guard-owner.sh \
stable-blockers.sh \
touched-entity-lifecycle.sh \
screen-coherence.sh \
screen-presentation.sh \
design-system-coherence.sh \
field-coverage.sh \
type-cells.sh \
rationale-link.sh \
derive-refusals.sh \
keys-present.sh \
constraints-mechanics.sh \
spec-identity.sh \
face-exposure.sh \
action-reachable.sh \
process-shape.sh \
store-coherence.sh \
cases-match-criteria.sh \
stack-prose.sh \
prose-style.sh"
read -r -a RULES <<< "${SDD_REVIEW_RULES:-$DEFAULT_RULES}"

EXIT_CODE=0

for rule_script in "${RULES[@]}"; do
  rule_path="$SCRIPT_DIR/$rule_script"
  if [ ! -x "$rule_path" ]; then
    echo "warning: rule script not executable: $rule_path" >&2
    continue
  fi
  "$rule_path" "$SCOPE"; rule_code=$?
  if [ "$rule_code" -eq 1 ] && [ "$EXIT_CODE" -eq 0 ]; then
    EXIT_CODE=1
  elif [ "$rule_code" -gt 1 ]; then
    echo "review: $rule_script stopped without a verdict (exit $rule_code)" >&2
    EXIT_CODE=2
  fi
done

# Human-readable summary on stdout.
if [ "$EXIT_CODE" -eq 0 ]; then
  echo "review: PASS — no errors found in scope: $SCOPE"
elif [ "$EXIT_CODE" -eq 2 ]; then
  echo "review: FAIL — one or more rules could not run (see stderr)"
else
  echo "review: FAIL — one or more rules emitted errors (see stderr findings)"
fi

exit "$EXIT_CODE"
