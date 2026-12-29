# Lifecycle rules (shared reference)

Every SDD object — **action descriptor** (`inspire_kb/01_spec/_modules/{module}/_domain/{entity}/{entity}.{action}.action.md`), **entity document** (`inspire_kb/01_spec/_modules/{module}/_domain/{entity}/{entity}.entity.md`) and **screen file** (`inspire_kb/01_spec/_faces/{face}/_screens/{slug}.screen.md`) alike — carries a `lifecycle:` field in its frontmatter. The lifecycle controls which quality_lib rules apply and what transitions the agent will offer. The three object kinds share the same 4-state enum and the same state machine; what each state *gates* differs per kind, and each owning skill says so ([`inspire-screens/references/screen-lifecycle.md`](../inspire-screens/references/screen-lifecycle.md) for screens).

## The 4-state enum

| State | Meaning |
|---|---|
| `draft` | In design. Free authoring; very few invariants enforced. |
| `accepted` | Design closed. The contract is being implemented; for entities, the field shape is locked; for screens, the bindings are locked. For actions, every touched entity must be at least accepted, because the INSPIRE Factory builds accepted actions. |
| `stable` | Implementation locked. For actions, all `requires:` deps must be stable, and touched entities stay at least accepted, as from `accepted` on. For screens, every declared component is `**State:** implemented`. Treated as a release contract. |
| `superseded` | Escape hatch. The object exists for backward reference but is no longer authoritative; carries a `superseded_by:` pointer. |

## State diagram

```
                          ┌────────────────┐
                          │   superseded   │ ← reachable from ANY state
                          └────────────────┘
                              ▲ ▲ ▲
                              │ │ │
       ┌────────┐     ┌────────────┐     ┌────────┐
       │ draft  │ ──► │  accepted  │ ──► │ stable │
       └────────┘     └────────────┘     └────────┘
            ▲              ▲                  │
            └──────────────┴──────────────────┘
                  regression permitted
```

Forward progression: `draft → accepted → stable`. Regression (`stable → accepted`, `accepted → draft`) is permitted when a downstream constraint forces it — `/inspire-domain promote` walks both directions, just confirms more carefully on regressions.

`superseded` is the escape hatch. An action in any state can be marked superseded; the descriptor stays in the tree, carries `superseded_by: "[module::entity::new-action](../entity/entity.new-action.action.md)"`, and is dropped from the in-scope `requires` graph (other actions that listed it must be updated separately — `/inspire-domain graph` flags affected callers).

## Per-state rule gates

The quality gate (D24) — rule families across three severity tiers, plus the style checks below them, running at every commit:

### Tier 1 — Mechanical blockers (always error)

| Rule | draft | accepted | stable | superseded |
|---|---|---|---|---|
| `lifecycle-valid` (frontmatter `lifecycle:` present + enum-valid) | error | error | error | error |
| `requires-resolves` (`requires:` resolves to existing action) | error | error | error | error |
| `superseded-by-resolves` (`superseded_by:` resolves when set) | error | error | error | error |
| `acyclic-deps` (no self-loop, no cycle) | error | error | error | error |

### Tier 2 — Coherence blockers (error from draft+, except where a row says otherwise)

| Rule | draft | accepted | stable | superseded |
|---|---|---|---|---|
| `sections-present` (mandatory body sections present + non-empty; `## Touched by` presence-only) | error | error | error | error |
| `sections-present` (canonical section ORDER, entities and actions only) | warning | error | error | warning |
| `no-todos` (no TODO/FIXME markers — D19) | error | error | error | error |
| `action-fields-in-entity` (action touch declarations match entity Fields table) | error | error | error | error |
| `entity-coherence` (field-conflict, write-on-external) | error | error | error | error |
| `entity-coherence` (field-unsourced — the column is the highest lifecycle among the entity and every action reading the field) | warning | error | error | warning |
| `entity-coherence` (field-orphan-write) | warning | warning | warning | warning |
| `action-reachable` (something calls the action) | warning | warning | warning | exempt |
| `entity-datastore` (datastore-missing, datastore-undeclared, datastore-default-undeclared, datastore-unserved, embedded-parent-missing, embedded-chain, embedded-datastore, embedded-constraint) | error | error | error | error |
| `entity-datastore` (reference-crosses-datastore, embedded-reference) | warning | warning | warning | warning |
| `guard-owner` (guard-owner-unknown, guard-owner-not-action, guard-owner-guarded, guard-owner-repeated, guard-owner-cycle) | error | error | error | error |
| `guard-owner` (guard-owner-missing, guard-owner-orders-nothing) | warning | warning | warning | warning |
| `stable-blockers` (`requires:` deps must be stable) | exempt | exempt | error | exempt |
| `touched-entity-lifecycle` (touched entities must be ≥ accepted) | exempt | error | error | exempt |

`sections-present` splits its severity by **artifact type**, because two of the
types it checks carry no `lifecycle:` field at all: a use-case file and an ADR have
no column to read, so nothing there can ramp, and every finding the rule makes on a
`*.feature.md` or `*.adr.md` is a **warning** at every moment of that artifact's
life. The table above is the entity-and-action half. Its second row is the exception
within the exception: the order check *does* ramp, because what a draft may still be
reshaping an accepted or stable object has fixed. The screen half is the § Screens
table below.

`entity-coherence` splits by **kind of finding**. A field-conflict or a write on a
`population: external` entity is a contradiction — one of its declarations is
already wrong — so it is an error from draft on. A field-unsourced is a gap: the
action that writes the field may not be specified yet, which is what a draft is
for. So it ramps, and the lifecycle it reads is the highest of everyone party to
the read: the entity and each action that reads the field. Once any of them is
accepted or stable, someone has endorsed a read of a value nothing produces.
`superseded` counts as history, as it does for every ramped rule.

Some shapes are deliberately presence-only rather than non-empty: an entity's
`## Touched by` (consolidation owns its body, and a zero-toucher entity
legitimately has none — `field-coverage` already reports that fact at tier 3),
and an ADR's `### Breaking changes` (an ADR that breaks nothing still says so).

### Tier 3 — Lifecycle-progressive (draft → warning, accepted / stable → error, superseded → warning)

| Rule | draft | accepted | stable | superseded |
|---|---|---|---|---|
| `field-coverage` (every entity Fields row touched by ≥1 action) | warning | error | error | warning |
| `type-cells` (every Type cell names a universal type or a declared project type on a universal base; records and their rows sit only in Inputs and Outputs, each row under a parent of the right type) | warning | error | error | warning |
| `rationale-link` (≥1 link in Rationale / Purpose / Behavior) | warning | error | error | warning |
| `derive-refusals` — every class the deriver refuses a unit on (`OS-E*` · `OS-A*` · `OS-X*` · `DR-*`) | warning | error | error | warning |

The tier-3 rules ramp severity by the *current object's* lifecycle, not by the lifecycle of the targets they reference. A draft entity missing rationale links emits a warning; the same entity at `accepted` emits an error and blocks promotion. `superseded` de-escalates back to warning: the object is history, kept for the pointer to what replaced it, and no longer worth blocking a commit over.

`links-resolve` is outside the ramp: a wikilink, and a Markdown link whose path names no file or directory, are errors at every lifecycle, because a skill creates a link's target before it writes the link ([kb-links.md](kb-links.md)).

`derive-refusals` runs the deriver, the program INSPIRE Factory builds every unit from, so a unit it reports at `accepted` is a unit the Factory refuses before a run. A unit whose frontmatter does not parse, and one the deriver cannot derive at all, is an error at every lifecycle: its lifecycle could not be read. No class is graded apart: the five *presence* classes (`OS-A1`, `OS-A3`, `OS-A4`, `OS-E1`, `OS-E3`) follow the columns above like every other. `keys-present` (the use-case classes `OS-F1`–`OS-F4`) and `constraints-mechanics` (`W-1`) report warnings only. See [`keyed-heads.md`](keyed-heads.md) § "Severity".

### Screens — the same columns, read on `*.screen.md`

Screen files carry `lifecycle:`, so the columns above are readable there too:

| Rule | draft | accepted | stable | superseded |
|---|---|---|---|---|
| `sections-present` (screen required parts: H1 · `**Features:**` line · non-empty `## Purpose` · non-empty `## Bindings`; and the retired `## Instantiation`) | warning | error | error | warning |
| `screen-coherence` (identity fields, keyed bindings, internal references, the pattern↔region join) | warning | error | error | warning |
| `face-exposure` (every action a screen binds is exposed by one of its face's bundles) | warning | error | error | warning |
| `screen-coherence` (duplicate `id`; two screens deriving one route in one face) | error | error | error | error |
| `screen-coherence` (a `stable` screen declaring a `**State:** to-extract` component) | exempt | exempt | error | exempt |
| `screen-presentation` (layout, `## Render`, breakpoints, touch) and `design-system-coherence` (sections, citations) | warning | warning | warning | warning |

A screen file with **no frontmatter at all** — every screen written before the
identity block existed — reads as `draft` and emits warnings only. That is the
migration path working as designed: nothing authored before 0.9 — which is every
screen any released version wrote — starts blocking a commit, while the same file
at `accepted` does.

The two identity rows that never ramp cannot fire on a pre-0.9 file at all: both
sides need declared frontmatter, and both findings are contradictions rather than
incompleteness. A contradiction blocks at every state.

`prose-style` is deliberately absent from this table. Style findings stay flat
warnings on every artifact type except entities and actions, screens included: a screen ramps on
the rules that describe its contract — its shape, its identity, its bindings —
never on the ones that read its prose.

### Layouts — one severity at every moment

A layout carries no `lifecycle:`, so nothing on a `*.layout.md` ramps:

| Rule | Severity |
|---|---|
| `sections-present` (a header line, between the H1 and the first `##`, whose label `header-lines.tsv` does not list for `layout`: nothing reads it) | warning |
| `sections-present` (the same, when the label is within two edits of a listed one the header does not carry: a misspelling, and the line it meant is missing) | error |

The error blocks the pre-PR hook, which runs the whole review.

### Style — the mechanical subset of the writing contract

| Rule | draft | accepted | stable | superseded |
|---|---|---|---|---|
| `prose-style` R4 glossary synonyms | warning | error | error | warning |
| `prose-style` R1 passive voice · R2 sentence length · R3 noun clusters · R5 paragraph length · R6 historical language · R7 figurative language | warning | warning | warning | warning |

`prose-style` checks the greppable half of
[`writing-style.md`](writing-style.md); the authoring skills carry the whole
contract as judgment. Only R4 ramps with this table's columns, and only on
entities and actions — everywhere else it is a flat warning, because features and
ADRs have no `lifecycle:` for the columns to read and screens have one these
checks deliberately do not read (§ Screens).

R4 is alone because it reads a **declaration**: the glossary records that a word
is rejected, so a hit contradicts something the operator wrote down. Every rule in
the second row states a preference about how a sentence reads, and
[`writing-style.md`](writing-style.md) § Enforcement keeps all of them out of the
ramp — **nothing gates a commit on style.**

R1 and R3 are **English-only**, and outside English R6 and R7 read only the tokens
`00_bootstrap/style-tokens.md` declares: a project whose `output_language` is not
`en` gets one info-level note saying so, and R2, R4 and R5 still run.

A process file (`*.process.md`) carries `lifecycle:` too: every `process-shape` finding ramps with these columns, read from the process's own field. So does a store file (`*.store.md`): its `store-coherence` findings ramp with the store's own field.

Drafts are deliberately permissive on lifecycle-coupled rules (`stable-blockers`, `touched-entity-lifecycle`) but the mechanical and coherence tiers apply unconditionally — type drift, broken references, missing sections, and TODO sludge silently break later promotion otherwise.

## How `promote` walks

Each object kind is promoted by the skill that owns it — `/inspire-domain promote` for actions and entities, `/inspire-screens promote` for screens — and both walk the state machine above. The walk below is the domain one; the screen gates are [`screen-lifecycle.md`](../inspire-screens/references/screen-lifecycle.md) § How `promote` walks.

`/inspire-domain promote {id}` confirms the target state, then re-runs the gates that would apply at that state. If any error finding is emitted, the promotion is refused — operator fixes, then retries.

- `draft → accepted` — confirm explicitly, then run touched-entity-lifecycle; refuse if any touched entity is below `accepted`, and list those entities so the operator promotes them first. The INSPIRE Factory builds accepted actions, and its derive refuses an action whose touched entity fails a rule that is only a warning on a draft (an entity with no `id` row, `OS-E2`, for one). The mechanical and coherence tiers already applied at draft, so the rest of the promotion is a contract-locking act.
- `accepted → stable` — run stable-blockers + touched-entity-lifecycle; refuse if any `requires` target is not yet stable, or any touched entity is below `accepted`. The two gates are **one-directional**: stable actions need their `requires:` deps at `stable`, and accepted and stable actions need their touched entities at ≥ `accepted`. Entities promote independently; the bipartite touch graph means stabilising an entity never has consumer-side preconditions. An INSPIRE Factory run **does not walk this transition at all**: it never writes the knowledge base, so what it built is recorded by its release branch and by the tests citing each claim's fingerprint. `stable` therefore keeps its meaning as the operator's spec-level statement about a contract.
- `stable → accepted` (regression) — confirm explicitly; no gates rerun (the contract is loosening, not tightening).
- `accepted → draft` (regression) — confirm explicitly; no gates rerun (drafts are permissive).
- `{any} → superseded` — confirm explicitly; require `superseded_by` to point to an existing action; do not rerun other gates (the descriptor is being archived, not promoted).
- Reverse from `superseded` — refused; create a new descriptor instead.

After a promotion that changes the action's behavior visible to consumers (typically `→ stable` or `→ superseded`), the agent re-runs the consolidation step so the per-entity document (`{entity}.entity.md`) reflects the new lifecycle state in its writer/reader annotations.

## Regression — when to allow

A `stable → accepted` regression is unusual but legitimate when:

- A downstream constraint surfaces post-promotion (e.g., a new compliance gate requires re-design)
- A dependency was demoted, so this action's `stable-blockers` invariant breaks and the action is demoted in lockstep

Regression to `draft` is rarer; usually it indicates the action should be `superseded` and replaced. `promote` asks which one the operator means.

## `superseded_by` contract

The pointer is required and must resolve to an existing action in the tree. The replacement action need not (and usually does not) live in the same module — supersession can be cross-module. `acyclic-deps` ignores `superseded_by` edges (they're not part of the runtime requires graph).
