# Subcommand: review

Read-only quality check. Runs the quality_lib rules against the scope and surfaces findings. Never auto-fixes.

## Flow

1. Invoke `.inspire/bin/review.sh` for the scope.
2. Collect findings from stderr (JSON Lines format — see [`findings-format.md`](../../../_references/findings-format.md)).
3. Render each finding as a markdown sub-section using the shared format: heading `### {severity} · {rule} — {target}`, then **Issue** and **Suggested follow-up**.
4. Summary at the top: counts by severity, pass/fail.

`review` suggests a follow-up action (`/inspire-domain update`, `promote`, etc.) per finding but does not apply it.

## The quality gate (per D24)

The gate composes rule families across three severity tiers, plus the style checks below them. `review` runs every check regardless of the current lifecycle; severity scales by tier and by the object's own state.

**Tier 1 — Mechanical blockers (always error, any lifecycle):**

| Rule | What it catches |
|---|---|
| `lifecycle-valid` | Missing or non-enum `lifecycle:` frontmatter value |
| `requires-resolves` | `requires:` entries that don't resolve to existing action descriptors |
| `superseded-by-resolves` | `superseded_by:` set but pointing to a non-existent target |
| `acyclic-deps` | Self-loops and cycles in the action→action `requires` graph |

**Tier 2 — Coherence blockers (error from draft+):**

| Rule | What it catches |
|---|---|
| `sections-present` | Missing or empty mandatory body sections. Actions: the pre-0.9 core six (`## Purpose` · `## Inputs` · `## Outputs` · `## Entities` · `## Behavior` · `## Errors`); entities: four. Section ORDER is checked against the full canonical eight, so a misplaced `## Preconditions` or `## Postconditions` is caught here while their *presence* is `keys-present`'s, where in 0.9 it is a warning at every lifecycle rather than an error from `accepted` |
| `no-todos` | `TODO` / `FIXME` / `XXX` / `HACK` markers in body (D19: files state present truth only) |
| `action-fields-in-entity` | Action touches a field the entity doc's `## Fields` table does not declare |
| `entity-coherence` | field-conflict (error), field-unsourced (warning while the entity and every action reading the field are draft; error once any is accepted or stable), field-orphan-write (warning), write-on-external (error) across actions sharing an entity |
| `entity-datastore` | an entity's `datastore:` against `stack.md`'s `datastores:` and `default_datastore:` — missing, undeclared, an undeclared default, or a datastore no stack skill's `## Persistence` serves (error); an `embedded_in:` whose parent is missing or itself embedded, a `datastore:` other than the parent's, or a `unique` or `immutable` embedded field other than `id` (error); a `references(…)` into another datastore, or into or out of an embedded entity (warning) |
| `guard-owner` | the binding profile's `**Guard owner:**` line once an action in scope has an `actor(…)` precondition: a line naming no unit of the KB, a unit that is not an action, or an action with an `actor(…)` precondition, or two such lines, or an owner whose `requires:` reaches such an action (error); no line, or an owner that orders no entity (warning) |
| `stable-blockers` | `stable` actions whose `requires:` targets are not yet stable |
| `touched-entity-lifecycle` | `accepted` or `stable` action touching an entity below `accepted` |

**Tier 3 — Lifecycle-progressive (draft → warning, accepted / stable → error, superseded → warning):**

| Rule | What it catches |
|---|---|
| `keys-present` | An entry that cannot be named: prose invariants instead of keyed `I{n}`; an unkeyed `## Behavior` or `## Main flow` step; an absent or empty `## Preconditions` / `## Postconditions`; a head outside its closed vocabulary; a key used twice. Finding messages carry the old-shape class id (`OS-A1`, `OS-E3`, …) from [`keyed-heads.md`](../../../_references/keyed-heads.md) |
| `constraints-mechanics` | A `Constraints:` line that is malformed, carries a word outside the closed V1 vocabulary, uses one at the wrong arity, or sits somewhere other than its H3's first content line (`OS-E8` — the line is read and checked wherever it sits, so only its placement is the finding); an entity whose `id` carries no Constraints line (the pre-keying marker) or no `id` row at all; a `### {field}` sub-section whose field is no row of `## Fields` (`OS-E9`); `nonnull` on an input line, where the `Required` column already owns required-ness |
| `head-referents` | A head naming something that is not there: a written `unique` field with no matching `unique(...)` error head; an invariant head naming a field absent from `## Fields`; a `P`/`Q` head naming an untouched entity; `returns(...)` naming a missing output; an unresolvable `references(...)` |
| `field-coverage` | Entity Fields row declared but no action touches the field |
| `type-cells` | A Type cell in entity `## Fields` or action `## Inputs` / `## Outputs` / `## Entities` that is empty, a rejected alias (`int`), a type in neither the universal vocabulary nor `00_bootstrap/semantic-types.md` (a `list<T>` whose element is, included), or a project type with no universal base; a `record` outside Inputs and Outputs; a row under a `list<…>` of scalars, or a record with no row under it. A nested-row shape written before `list<record>` and `record` (rows under `json` or another type, a dotted row with no parent, `x[]`, a dotted entity field) is a flat warning naming the type or row to use |
| `rationale-link` | Entity `## Rationale` (or action `## Purpose` ∪ `## Behavior`) has no link back-source |
| `links-resolve` | A wikilink in body, or a Markdown link whose path names no file |

`constraints-mechanics` also emits the one **permanent** flat-warning finding in
this family, `W-1`: a constraint still narrated in a `Notes` or `Description`
cell after its machine-readable form moved to a `Constraints:` line. It scans
those table cells only, never per-field H3 prose. It never ramps and never
blocks — recognising a constraint word inside prose is a heuristic, and a
heuristic does not get to fail a gate.

**Five classes in the three keyed-head rules do not ramp in 0.9** and sit
outside the table above: `OS-A1` (no `B{n}` on the first `## Behavior` step),
`OS-A3` / `OS-A4` (no `## Preconditions` / `## Postconditions`), `OS-E1` (no
`Constraints:` line on `id`) and `OS-E3` (prose or unkeyed `## Invariants`).
These are the *presence* classes — the shape an upgrade inherits, indistinguishable
from a new artifact someone forgot to key — so they are **warnings at every
lifecycle state**, at pre-commit, pre-PR and `promote` alike, and their messages
end `— derive refuses old-shape artifacts`. 0.8.0 shipped without these classes,
so the inherited shape is what every existing vault holds, not an older tail of
one. Everything else these rules report ramps exactly as the table says. The five
ramp too, in the release after 0.9.

**Style — the mechanical subset of the writing contract:**

| Rule | What it catches |
|---|---|
| `prose-style` R4 | A synonym the glossary rejects. Same ramp as tier 3 — it reads the object's own `lifecycle:`, and it is the one style check that can reach `error`, because the glossary declared the term. |
| `prose-style` R1 · R2 · R3 · R5 · R6 · R7 | Passive voice; a sentence over 35 words; a run of four or more stacked nouns; a paragraph over 8 sentences; one of the historical-language tokens; one of the intensifier tokens. **Warning at every lifecycle, never ramping.** Report R2 and R5 as an invitation to re-read the sentence. |

R1 and R3 are English-only, and outside English R6 and R7 read only the tokens
`00_bootstrap/style-tokens.md` declares. A project whose `output_language` is not
`en` gets a single info-level note saying so, and R2, R4 and R5 still run.
Report that note as it stands, and do not present the run as a full style check:
the contract in
[`writing-style.md`](../../../_references/writing-style.md) still binds as
authoring judgment.

The full per-state gate table is in [`lifecycle-rules.md`](../../../_references/lifecycle-rules.md). Implementation in `.inspire/bin/*.sh` (see `.inspire/bin/README.md` for the script catalog).
