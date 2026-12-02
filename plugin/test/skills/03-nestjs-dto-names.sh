#!/usr/bin/env bash
# The NestJS skill tells agents to name every DTO class after its module, so two units
# of one run do not declare the same generic class: the OpenAPI document keeps one
# schema per class name, and check-schema-names.mjs is only the backstop.
set -uo pipefail
HERE="$(cd -P "$(dirname "$0")/.." && pwd -P)"
SKILL="$HERE/../base/skills/inspire-code-nestjs/SKILL.md"
. "$HERE/lib/assert.sh"

# Markdown wraps, so the rule is read from a whitespace-squeezed copy.
flat="$(tr '\n' ' ' < "$SKILL" | tr -s ' ')"
has "every DTO class name starts with its module's name" "$flat" \
  "Every DTO class name MUST start with its module's name (\`BillingAddressRequest\`)"
has "the rule names the generic names it forbids" "$flat" \
  "never a generic one (\`AddressRequest\`, \`PaginationQuery\`, \`IdParam\`)"
has "the rule says why" "$flat" "the OpenAPI document keeps one schema per class name"

summary
