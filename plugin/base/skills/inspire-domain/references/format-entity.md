# Entity document format

The format spec for entity documents. SKILL.md owns the interview cadence and lifecycle; this file owns the on-disk shape.

An entity document lives at `inspire_kb/01_spec/_modules/{module}/_domain/{entity}/{entity}.entity.md`, in the same directory as the action descriptors of that entity (`{entity}.{action}.action.md`). The typed extension is what tells the tooling the two object kinds apart. The id is the frontmatter `id:` (`auth.user`, read as `auth::user`), and a link names it as `[auth::user](user.entity.md)`.

The entity document is a **design-discipline artefact** — it captures *why* this entity exists as a discrete object and *what motivates* its field shape — not a thin projection of the actions that touch it.

## Canonical shape

```markdown
---
id: auth.user
module: auth
entity: user
lifecycle: draft           # draft | accepted | stable | superseded
# datastore: analytics     # only when stack.md declares datastores: and this entity is not in the default
# embedded_in: auth.org    # only when this entity's rows live inside another entity's row
---

## Purpose
Operator-facing prose stating what this entity is and why it exists as a discrete object, with inline prosaic links back to feature/ADR. Required, non-empty.

## Rationale
feature/ADR grounding for the design decisions — why this entity exists at all, why these fields are the right shape, what motivates the structure. Inline prosaic links throughout. Adding or changing a field requires updating this section: that is the discussion-forcing discipline.

## Invariants
- `I1` — unique(org_id, email) — Email is unique per organisation, not globally, because the identity model in [adr-identity-model](../../../../_adr/identity-model.adr.md) scopes principals to an org.
- `I2` — A suspended account keeps every row it wrote; suspension changes what may be read, never what exists.

## Fields

| Field          | Type      | Notes                                  |
|----------------|-----------|----------------------------------------|
| `id`           | uuid      | Primary key.                           |
| `org_id`       | uuid      | The owning organisation.               |
| `email`        | email     | The canonical identity handle.         |
| `password_hash`| string    | Algorithm decided system-wide.         |
| `created_at`   | timestamp | The audit-timeline anchor.             |

### id
Constraints: `nonnull, unique, immutable`

### org_id
Constraints: `nonnull, immutable, references(auth.org)`

### email
Constraints: `nonnull, pattern(/.+@.+/)`

Per-field rationale follows the Constraints line, in prose, with inline links where a claim needs sourcing — here, why the pattern is deliberately permissive and defers to [the email-validation rules](../../_features/auth-email-validation.feature.md).

### password_hash
Constraints: `nonnull`

Use the per-field H3 for fields that need rationale, design notes, or non-obvious behavior — e.g. why the hash algorithm is a system-level setting rather than a per-field choice, with inline link to [adr-password-hashing](../../../../_adr/password-hashing.adr.md).

### created_at
Constraints: `nonnull, immutable, default(now)`

## Touched by

| Action                                                  | Touch  | Notes                          |
|---------------------------------------------------------|--------|--------------------------------|
| [auth::user::create](user.create.action.md)                 | write  | Inserts the row.               |
| [auth::user::find](user.find.action.md)                     | read   | Looks up by `id` or `email`.   |
```

## Externally populated entities

_Reference material about the `population: external` frontmatter marker below — not
a section of an entity document; the entity document's own section list is defined
in [Section conventions](#section-conventions)._

Some entities' rows are populated outside the SDD action layer — build-time catalogs (e.g. `platform::action`), sync mirrors of external systems, vendor feeds. Set `population: external` in frontmatter to mark these:

```markdown
---
id: platform.action
module: platform
entity: action
lifecycle: draft
population: external
---
```

The enum is `internal` (default, omit the field) | `external`. The marker is a **structural claim**: no SDD-layer action writes this entity. It is not a runtime-immutability claim about the data itself — the rows may still be mutated by mechanisms outside SDD scope.

Four tooling consequences:

- `entity-coherence`'s `field-unsourced` check is suppressed for fields on `population: external` entities (no SDD writer is the design, not a gap).
- `field-coverage` skips `population: external` entities entirely (whole-entity reads do not enumerate fields, so per-field coverage is not a meaningful check).
- A new `write-on-external` check errors when any action declares a write touch (`create`, `update`, `delete`, `append`, `replace`) on a `population: external` entity. The marker is a contract, not just a permission slip.
- The derived contract carries it as `unit.population`, so an emanation phase acts on it without reading this vault: there is no write path to declare and none to test. See [`_references/derived-contract.md`](../../_references/derived-contract.md).

The marker does not move the table out of the project. The entity's table is still built from `## Fields`, in its datastore (below); a mechanism outside the spec only fills it.

## Datastore

_Reference material about the `datastore:` frontmatter field below — not a section of an entity document._

A project with more than one database names them in `00_bootstrap/stack.md`'s `datastores:`, each mapped to the stack id whose skill carries that database's `## Persistence`, and may name one `default_datastore:` ([`_references/stack-skills.md`](../../_references/stack-skills.md) § *Datastores*). An entity then says which one its rows live in:

```markdown
---
id: genomics.variant
module: genomics
entity: variant
lifecycle: draft
population: external
datastore: analytics
---
```

| `stack.md` | entity without `datastore:` | entity with `datastore:` |
|---|---|---|
| no `datastores:` | the backend profile's `## Persistence`, as before | error: nothing declares it |
| one datastore | that datastore | that datastore, or an error if it names another |
| two or more, with `default_datastore:` | the default | that datastore, or an error if undeclared |
| two or more, no default | error: the entity must name one | that datastore, or an error if undeclared |

The field is `datastore`, never `store`: a store is a face's application state (`{face}.store.md`). Name it only when the entity lives outside the default, or when the stack declares no default. The default is the project's choice, written in `stack.md`; the skills never pick one for an entity.

Three tooling consequences:

- `entity-datastore` reports an entity whose datastore is missing or undeclared, a default `datastores:` does not list, and a datastore whose stack id is not in `profiles:` or has no skill with a `## Persistence` section. Each is an error at every lifecycle.
- `entity-datastore` warns when a `references(…)` names an entity in another datastore: no foreign key spans two engines, so the application keeps the reference. It does not block, since a design may need the link.
- The derived contract carries it as `unit.datastore`, adds it to each entity an action touches, and derives one more claim, `{module}.{entity}/datastore`, for an entity outside the default, so moving an entity out of the default rebuilds its table where it now belongs. An entity in the default makes no such claim, so declaring `datastores:` in a project that is already built rebuilds only the entities placed outside it. See [`_references/derived-contract.md`](../../_references/derived-contract.md).

## Embedded entities

_Reference material about the `embedded_in:` frontmatter field below — not a section of an entity document._

Some entities have no table of their own: their rows are kept inside the row of another entity. A columnar store often keeps a finding's per-sample calls as arrays in the finding's row, one array per field and one element per call. The entity says so by naming the entity whose row holds it:

```markdown
---
id: findings.finding_call
module: findings
entity: finding_call
lifecycle: draft
population: external
embedded_in: findings.molecular_finding
---
```

Each row of the parent holds zero or more rows of the embedded entity. The embedded entity keeps its whole document, and its fields are declared here, never copied onto the parent. The parent names nothing.

- **Its datastore is its parent's.** It may repeat it in `datastore:`, never name another, and is never asked to name one.
- **One level deep.** The parent is not itself embedded.
- **The parent's datastore lays the rows out**, in the `## Persistence` section of the stack skill that serves it: one array per field in a columnar store, one JSON column holding an array of objects in the shipped NestJS seed.
- **Only constraints that hold per element.** `nonnull` and `default(…)` describe each element. A `references(…)` into or out of an embedded entity is kept by the application, since no foreign key reaches an element of an array. `unique` and `immutable` are errors on any field but `id`: write such a rule as an invariant.

Write it only when an ADR or the stack keeps the rows in another entity's row. A nested value that belongs to one action's inputs or outputs is a `record` or a `list<record>` ([`type-mapping.md`](type-mapping.md)), not an embedded entity.

Three tooling consequences:

- `entity-datastore` reports a parent with no document (`embedded-parent-missing`), a parent that is itself embedded (`embedded-chain`), a `datastore:` other than the parent's (`embedded-datastore`) and a `unique` or `immutable` field other than `id` (`embedded-constraint`). Each is an error at every lifecycle.
- `entity-datastore` warns when a `references(…)` points into or out of an embedded entity (`embedded-reference`).
- The derived contract carries it as `unit.embedded_in` and in each entity an action touches, makes the embedded entity require its parent, and derives one more claim, `{module}.{entity}/embedded`, in place of a datastore claim. The parent's contract does not change. See [`_references/derived-contract.md`](../../_references/derived-contract.md).

## Section conventions

Six sections, in order: 4 mandatory (`## Purpose`, `## Rationale`, `## Invariants`, `## Fields`), 1 per-field H3 (`### {field-name}` sub-sections, placed immediately after the Fields table — mandatory for a constrained field, opt-in otherwise), 1 auto-populated (`## Touched by`).

- **`## Purpose`** — non-empty, operator-readable prose stating what the entity is and why it exists as a discrete object. Back-sourcing is **prosaic**: links weave into the sentence that makes the claim.
- **`## Rationale`** — operator-authored, feature/ADR-grounded. The **discussion-forcing function**: when an action introduces a new field, the agent surfaces the rationale question and waits for the operator to update this section *before* the new field row lands in `## Fields`. This is what keeps the entity shape an act of design rather than an emergent residue of action authoring.
- **`## Invariants`** — operator-authored, and **keyed**: each entry is `` - `I{n}` — {head} — {prose} `` (or `` - `I{n}` — {prose} `` when no head fits), per [`keyed-heads.md`](../../_references/keyed-heads.md). Heads come from V2 there — the multi-field and relational predicates a single field's own line cannot express. `None beyond Fields constraints.` remains the valid one-line body; the section must be present, but brevity is welcome when there is genuinely nothing extra to assert.
- **`## Fields`** — `| Field | Type | Notes |` table with backticked field names, **unchanged**: constraints do not live in the table. The row set is **largely emergent** — populated and reconciled by the agent during consolidation from every action descriptor's `## Entities` declarations — but each row exists because some action touches the field, and adding one forces a `## Rationale` update. [`type-mapping.md`](type-mapping.md) is the authority for the `Type` vocabulary and `Mapping` tokens, and the project's own types in `00_bootstrap/semantic-types.md`.
- **`### {field-name}`** — per-field sub-section, immediately under the Fields table, in field-table order. Its **first line carries the field's constraints** when it has any: `` Constraints: `nonnull, unique, immutable` `` — the closed V1 vocabulary of [`keyed-heads.md`](../../_references/keyed-heads.md). A `Constraints:` line further down the body is read and checked too, and reported as misplaced (`OS-E8`) rather than ignored. Everything after that line is the per-field rationale prose: what motivates the design, which ADR or feature grounds it, what consumers need to know. A constrained field **must** carry the H3, even when the Constraints line is all it has to say; an unconstrained field needs one only when its design needs narrating. Every H3 names a row of the table: one that names none is reported as `OS-E9`, since its constraints bind no field.
- **`## Touched by`** — auto-populated by consolidation: `| Action | Touch | Notes |` table. **Touch values**: `read` · `write` · `list` · `delete`. Action ids are links (`[module::entity::action](../../../module/_domain/entity/entity.action.action.md)`). Operators do not hand-edit this section; it is rewritten on every consolidation pass.

**No `## Findings`, no `## Used by`.** Files state present truth only: findings live in `review` output, where git history is the audit trail. `## Touched by` is the section that records which actions reach an entity, with explicit touch semantics.

## Constraints and invariants

Two homes, split by how many fields a rule spans. The grammar, the closed
vocabularies, the derived claim ids and the oracle split all live in
[`keyed-heads.md`](../../_references/keyed-heads.md); what follows is only what
is specific to entity documents.

**One field → its own `Constraints:` line.** `` Constraints: `nonnull, unique, immutable` ``, the first line of that field's H3. The list is closed
vocabulary V1, comma-separated, inside one backtick span. A word outside V1, or
a V1 word at the wrong arity, is an error — it is a typo, not prose, and a typo
in a constraint is a claim that silently stops being asserted.

The reader lives up to that sentence: it takes a `Constraints:` line **wherever
in the H3 it sits**, not only as the first line, and checks it there. A line
written after a paragraph of rationale used to be skipped in silence, which made
the very failure this rule exists to prevent — a claim quietly ceasing to be
asserted — the thing a misplaced line *caused*. Placement is still the format:
a line that is not the H3's first content line is reported as `OS-E8`, and a
second `Constraints:` line under one H3 is reported the same way. Constraints
first, then the prose that explains them.

The **regex inside `pattern(/…/)` is unrestricted**. Commas, parentheses and
escaped delimiters inside the `/…/` belong to the regular expression, so
`` Constraints: `nonnull, pattern(/^[a-z]{3,8}@.+$/)` `` is two constraints, not
three, and `pattern`'s argument is one, not two.

**Two or more fields, or a relation → a named invariant.** `` - `I3` — unique(org_id, email) — {prose} `` in `## Invariants`. This is why the
composite case has a home at all: a rule about a tuple has no single field to
live under.

**A rule spanning two entities is filed on the side that declares the
reference.** `` Constraints: `nonnull, references(auth.org)` `` already says every
row of this entity resolves to an organisation, and it derives as a store claim
the migration carries. The same rule written as an invariant on the *referenced*
entity — "every user reference resolves to a row here" — mints a claim that
entity cannot assert: the rows are another entity's, the foreign key is another
entity's, and nothing this one emits enforces it. **The headed spelling is
already an error** — every argument of a V2 head must be a row in this entity's
own `## Fields` table ([`keyed-heads.md`](../../_references/keyed-heads.md)
§ Coherence). The prose-only spelling is caught by nothing at authoring time, and
at plan time only by the heuristic `PR-26` warns on, which is why the rule is
stated here, for the author.

**An invariant's subject is the entity it is filed on.** That is the whole of it,
and three shapes break it:

- **A rule about another entity** goes on that entity, or on the referrer where
  the reference is — the paragraph above.
- **A rule about behaviour** goes on the action. An entity states **structure**:
  what a row may hold, which tuples may coexist, what may never change once
  written. What happens when something is invoked, who may invoke it, and what
  follows from it are the action's `## Preconditions`, `## Behavior`,
  `## Postconditions` and `## Errors`. "A suspended account keeps every row it
  wrote" is the suspension action's postcondition, not the account's invariant;
  filed on the entity it derives a `test` oracle whose only assertable form is an
  absence, which is green before anything is built.
- **A restatement of something already declared** is not an invariant at all. A
  `population:` marker already says a catalog ships with the platform and no
  action writes it; an action's `Q` head already says what that action leaves
  true; a `references(…)` on the referrer already says every row of it resolves.
  Saying any of them again here mints a second claim that asserts nothing and
  can drift from the first.

Prose-only is still the normal case for the interesting invariants. The test is
not whether a head fits — it is whether **this entity's own rows** are what the
rule constrains.

**Fields are nullable by default.** There is no `nullable` word — absence of
`nonnull` is nullability. The quiet case is the common one; the marked case is
the requirement.

**Beside a `references(…)`, `nonnull` also decides build order**, so state it
deliberately. `` Constraints: `nonnull, references(auth.org)` `` says the row
cannot exist before its organisation, and INSPIRE Factory builds `auth.org`
in an earlier wave. Leave `nonnull` off and the reference is a **back-pointer**
— `case.current_report_id` next to `report.case_id` — populated once both sides
exist. When neither side is built yet, the Factory still builds the target first
if that closes no cycle. When it would close one, as in that mutual pair, it builds
the units of the cycle as one update of at most 8 units, every table first and
then the foreign keys. That is what lets a mutual pair plan at all; ordering on
both directions would be a cycle. A larger cycle, or one beside a datastore
cutover, stays deferred, and the plan carries a warning. See
[`keyed-heads.md`](../../_references/keyed-heads.md) § V1.

**Two per-field rules that are not conventions but checks:**

- **`id` always carries a Constraints line.** Every entity has an `id`, and its
  constraints are always real (`nonnull, unique, immutable` at minimum). That
  makes the `id` H3 the **deterministic marker** distinguishing an entity
  written in this format from one written before it — which is why a strict
  reader can refuse the old shape per-artifact instead of guessing. An entity
  with no `id` row at all is a separate defect, reported separately, so the
  marker can never pass vacuously. In 0.9 review reports a missing `id`
  Constraints line as a **warning at every lifecycle**, not an error at
  `accepted` — see "What review blocks on" below.
- **A constraint stated twice drifts.** Once a constraint is on the Constraints
  line, the `Notes` cell says what the constraint *means* to a reader, not that
  it exists. "Unique across rows" in Notes next to `unique` on the line is two
  spellings of one fact; `review.sh` reports the leftover as a warning — a
  warning, because recognising a constraint word inside prose is a heuristic and
  a heuristic does not block anything. The heuristic reads the `Notes` **cell**
  only, never the per-field H3 prose: prose under an H3 is exactly where a
  constraint's meaning is supposed to be explained.

**What review blocks on.** The catalogue splits in two, and
[`keyed-heads.md`](../../_references/keyed-heads.md) § "Severity — two tiers"
states it once for both object kinds. What a *keyed entry says* — an
out-of-vocabulary word, a wrong arity, a duplicate key, a misplaced
`Constraints:` line, an unresolvable referent — ramps with the artifact's own
lifecycle: warning at `draft`, **error at `accepted` and `stable`**, at pre-commit,
at pre-PR and at `promote` alike. Whether the *keyed shape is there at all* —
no `Constraints:` line on `id` (`OS-E1`), prose or unkeyed `## Invariants`
(`OS-E3`) — is a **flat warning at every lifecycle in 0.9**, because those are
the shapes an upgrade inherits — 0.8.0 shipped without these classes, so that is
every entity written to date — and a vault that upgrades cleanly may not go red
on every entity it already had. `derive` refuses an old-shape entity regardless,
and the presence classes ramp in the release after 0.9.

## Entity lifecycle (symmetric with actions)

Entity documents carry a `lifecycle:` frontmatter field with the **same 4-state enum** as actions: `draft → accepted → stable → superseded`. The states have the same meaning per [lifecycle-rules](../../_references/lifecycle-rules.md) — `draft` is permissive design space, `accepted` locks the shape, `stable` is release-grade, `superseded` is the terminal escape hatch. `define` creates entities at `draft`; `promote` and `demote` walk both object kinds through the same state machine.

**Promotion gating is one-directional.** A `lifecycle: accepted` or `stable` action requires every entity it touches (every entry in its `## Entities` section) to be at `lifecycle: accepted` or higher. The INSPIRE Factory builds accepted actions and reads every entity they touch, so a draft entity's warnings would become a refusal at run time. Entities promote **independently** of the actions touching them — promoting an entity never requires its callers to be at any particular lifecycle. The rule enforces only one direction: accepting an action forces its touched entities to be at least accepted; nothing forces the reverse.

The touch graph is **bipartite** (actions ↔ entities only) and therefore cycle-free by construction — cross-object cycles cannot form, so the gate is a simple per-action scan rather than a transitive walk. The action-to-action `requires:` graph is governed separately by `acyclic-deps` + `stable-blockers`.

Tooling: the gate is enforced by `.inspire/bin/touched-entity-lifecycle.sh` (severity: error), wired into `review.sh`'s default rule list. The rule scans every `lifecycle: accepted` or `stable` action, resolves each touched entity id (colon form, e.g. `auth::user`) to its entity document on disk, and emits a finding if the document's `lifecycle:` is below `accepted` (or the document is missing). It does **not** apply to draft actions — those may touch entities at any lifecycle, including `draft`.

## Link convention

Identical to actions ([kb-links.md](../../_references/kb-links.md)): `[module::entity](../../../module/_domain/entity/entity.entity.md)` for entity refs, `[module::entity::action](../../../module/_domain/entity/entity.action.action.md)` for action refs.
