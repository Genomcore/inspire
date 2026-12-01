# Keyed entries and machine-readable heads

The shared grammar behind every *named* claim in the domain (`*.entity.md`,
`*.action.md`) and feature (`*.feature.md`) formats: how an entry is keyed, what a machine-readable
head may say, which claim id an entry derives, and — at the foot of this file —
the exhaustive catalogue of **old shapes**, the pre-keying spellings that a
strict reader refuses rather than silently reads as empty.

Scope: entity documents, action descriptors and use-case files. Screen files
declare their own keys and their own bindings; `inspire-screens` owns that half
and states it there.

Referenced, never restated: the format specs
([`format-entity.md`](../inspire-domain/references/format-entity.md),
[`format-action.md`](../inspire-domain/references/format-action.md), the
use-case template) say *which* sections carry keyed entries; this file says what
a keyed entry **is**.

## Why keys exist

A claim about the system has to be nameable to be tracked. An unkeyed bullet is
identified only by its position, so inserting a second invariant above it
renames it — and anything that had cited it now cites something else. Keys make
the referent explicit, which is what lets a change to one entry leave every
other entry's derived claim untouched.

**The key contract, identical to the `AC-N` contract use-case files already
carry:**

- **Write-once.** A key is minted when the entry is written and never changes.
- **Never renumbered.** Deleting `I2` leaves a gap between `I1` and `I3`. Gaps
  are the contract working, not a defect.
- **Never reused.** A deleted key is retired; the next entry takes the next
  free number.
- **Unique within its keyspace, per file.** Two `B2` steps in one descriptor is
  an error — the file has two entries with one name.

For numbered-list sections (`## Behavior`, `## Main flow`) the markdown ordinal
is **presentation only**. A reader takes the key and never the ordinal, so
`3. `B7` — …` is well-formed: the list renumbers itself, the key does not.

## The entry grammar

Two shapes, and only two:

```markdown
- `{key}` — {head} — {prose}
- `{key}` — {prose}
```

…and the same two for a numbered-list section:

```markdown
1. `{key}` — {head} — {prose}
2. `{key}` — {prose}
```

- The key is **backticked**, sits first, and is followed by the separator.
- The separator is ` — ` — space, em dash, space. It is the separator the
  shipped `## Errors` convention already uses.
- The **head is bare** (never backticked) and is recognized by shape: a segment
  is a *head attempt* when it is nothing but a lowercase identifier, optionally
  followed by a parenthesized argument list — `unique`, `actor(admin)`,
  `len(3, 64)`, `pattern(/.+@.+/)` — or by an argument list that opens and never
  closes, `actor(admin`. Prose never has any of those shapes, so the two never
  collide.
- A head attempt whose identifier is **outside the section's vocabulary**, whose
  argument count is wrong for it, or whose argument list never closes, is a
  defect — not prose. This is what keeps a typo (`uniqe`) from silently
  degrading a store-oracle claim into a prose one.
- An entry with no head is **prose-only** and legal. It derives a test-oracle
  claim rather than a store-oracle one (see [Oracles](#oracles)).

**Declared-none bodies.** A section with genuinely nothing to say declares that
explicitly rather than standing empty: a body whose single content line begins
with `None` and ends with a period. The shipped `None beyond Fields
constraints.` is the entity-invariant spelling; `None.` is the general one. The
section still has to be present — an absent section and a section that says
"nothing holds here" are different claims.

### What the grammar does not catch

Recognition by shape has a boundary, and the boundary is stated here rather than
claimed away. In each case below the entry is still *well-formed* — as a
**prose-only** entry — so nothing is reported, and the claim the author meant to
make silently becomes the weaker one:

| written | read as | why |
|---|---|---|
| `` - `P1` – actor(admin) – … `` | prose-only | the separator is the em dash `—`; an en dash `–` or a hyphen `-` is not it, and the whole remainder is then one prose segment |
| `` - `P1` — Actor(admin) — … `` | prose-only | heads are lowercase; `Actor` is not a head attempt, and a capitalised word opening a sentence is ordinary prose |
| `` - `P1` — actor(admin) `` | prose-only | a head with no prose after it has no second separator, so the head *is* the whole remainder and reads as the prose |

None of the three is a mistake the reader can distinguish from a deliberate
prose-only entry without guessing, and guessing is what the shape rule exists to
avoid. The remedy is the same in all three: write the separator, lowercase the
head, and say in prose what the head means. An **unclosed** argument list is the
one near-miss that *is* reported (`actor(admin`), because no prose opens a
parenthesis directly onto a bare lowercase identifier.

## Keyspaces

| host section | artifact | key | derived claim id |
|---|---|---|---|
| `## Invariants` | entity | `I{n}` | `{module}.{entity}/inv/I{n}` |
| `## Fields` → per-field H3 `Constraints:` | entity | the field name | `{module}.{entity}/field/{field}/{op}` |
| `## Behavior` | action | `B{n}` | `{module}.{entity}.{action}/step/B{n}` |
| `## Preconditions` | action | `P{n}` | `{module}.{entity}.{action}/pre/P{n}` |
| `## Postconditions` | action | `Q{n}` | `{module}.{entity}.{action}/post/Q{n}` |
| `## Errors` | action | the error code | `{module}.{entity}.{action}/error/{code}` |
| `## Inputs` → per-input H3 `Constraints:` | action | the parameter name | `{module}.{entity}.{action}/input/{param}/{op}` |
| `## Main flow` | use case | `B{n}` | `{feature-id}/step/B{n}` |
| `## Preconditions` | use case | `P{n}` | `{feature-id}/pre/P{n}` |
| `## Postconditions` | use case | `Q{n}` | `{feature-id}/post/Q{n}` |
| `## Acceptance criteria` | use case | `AC-{n}` (unchanged) | `{feature-id}/ac/AC-{n}` |

`P` and `Q` are the Hoare-triple letters: a descriptor reads `{P} B {Q}` — what
must hold, what happens, what holds afterwards. `I` is the invariant, which by
definition holds on both sides of every `B`.

An action also carries three claims no section keys: `{action}/binding/route`,
`{action}/binding/dispatch` and `{action}/binding/guard`, derived from the backend
profile's `## Bindings` and its `actor(…)` preconditions — see
[`derived-contract.md`](derived-contract.md) § Binding claims. An entity carries
one, `{module}.{entity}/datastore`, when it lives outside the default datastore, or
instead `{module}.{entity}/embedded`, when its rows live inside another entity's row —
see [`derived-contract.md`](derived-contract.md) § Claim ids.

Claim ids use the **dotted** id form (`auth.user`, `auth.user.create`), matching
the on-disk filename, never the colon display form. `{op}` in a field claim is
the constraint word itself (`auth.user/field/email/unique`). Changing a
constraint therefore changes the claim: the old claim retires and a new one
enters, which is the correct reading of a changed constraint.

## Vocabularies

Every vocabulary below is **closed**. A project extends its semantic *types*
(that is what `00_bootstrap` and the language profiles are for); it does not
extend these words, because a word a downstream reader has never heard of
carries no meaning it could act on. Adding one is a runtime change.

### V1 — field and input constraints

The `Constraints:` line's vocabulary — the first line of a per-field or
per-input H3, a comma-separated list inside a single backtick span:

```markdown
### email
Constraints: `nonnull, unique, pattern(/.+@.+/)`
```

| word | arity | means |
|---|---|---|
| `nonnull` | 0 | a value is required |
| `unique` | 0 | no two rows share this value |
| `immutable` | 0 | set once, never updated afterwards |
| `default(v)` | 1 | absent input takes `v` (`now`, `false`, a literal) |
| `enum(a\|b\|…)` | 1 (`\|`-separated members) | the value space is exactly these members |
| `min(n)` | 1 | lower bound (numeric value, or length for a string type) |
| `max(n)` | 1 | upper bound |
| `len(n,m)` | 2 | length between `n` and `m` inclusive |
| `pattern(/…/)` | 1 | the value matches this regular expression |
| `references({module}.{entity})` | 1 | the value is a key into that entity |

**The regex inside `pattern(/…/)` is unrestricted.** The delimiters are the
grammar's; everything between them is the regular expression's, commas,
parentheses and `\/` escapes included — `pattern(/^[a-z]{3,8}@.+$/)` is one
argument, not two. A reader that split it on the comma would report a correct
field as wrong-arity, so the `/…/` span is read as one atomic token wherever an
argument may begin.

**The line's home is the H3's first content line.** A `Constraints:` line
written after a sentence of prose is still read and still checked — silence
there is how a typo'd constraint stops being asserted without anyone noticing —
but the placement itself is reported (`OS-E8`). Constraints first, then the
prose that explains them.

**Fields are nullable by default.** There is no `nullable` word: absence of
`nonnull` *is* nullability. This makes the common case the quiet one and the
requirement the marked one.

**`nonnull` beside a `references(…)` carries build-order meaning too**, so it is
never redundant next to a foreign key. A `nonnull` reference is STRUCTURAL — the
row cannot exist before its target — and emanation builds the target first.
Without it the reference is DEFERRED: the column is populated once both sides
exist. When neither side is built yet, INSPIRE Factory still builds the target
first if ordering on the reference closes no cycle. When it would close one, as
in a mutual pair (a case pointing at its current report, the report carrying a
`nonnull` case id), the Factory builds the units of the cycle as one update of
at most 8 units, every table first and then the foreign keys; that is what lets
a mutual pair plan at all. A larger cycle, or one beside a datastore cutover,
stays deferred, and the plan carries a warning. State `nonnull` where the key
is genuinely required and leave it off a back-pointer, and the ordering follows.

Two locality rules follow from where the line lives:

- **A field's own H3 is the only home for its single-field constraints.** A
  constraint spanning two or more fields cannot be written there, and is a named
  invariant instead (V2).
- **`## Inputs` keeps its `Required` column** and that column is the *only*
  home for an input's required-ness. `nonnull` on an input's Constraints line is
  therefore not allowed: two spellings of one fact drift.

### V2 — invariant heads

A named invariant carries a head when a single relational or multi-field
predicate captures it. The words are V1's, restricted to the forms that a single
field's own line cannot express, with an argument list of **this entity's field
names**:

| head | means |
|---|---|
| `unique(f1, f2, …)` | the tuple is unique across rows |
| `nonnull(f1, f2, …)` | none of these may be null (typically a co-presence rule) |
| `immutable(f1, f2, …)` | none of these may be updated after insert |
| `references({module}.{entity})` | referential integrity toward that entity |

Anything narrower than that — a bound, a pattern, an enum, a default — belongs
on the field's own `Constraints:` line, where it stays next to the field it
constrains. An invariant that no head captures is written **prose-only**, and
that is the normal case for the interesting ones.

### V3 — precondition heads (`P{n}`)

| head | means |
|---|---|
| `actor({role})` | only that role may invoke the action |
| `exists({module}.{entity})` | the row the inputs identify must already exist |
| `absent({module}.{entity})` | no row may exist for the identifying inputs |
| `state({module}.{entity}, {value})` | that row must be in the named state |

`actor(...)` is where a trust-boundary claim belongs. "Only an administrator may
suspend a tenant" is true wherever the action runs, so it is a precondition of
the action and never a face- or bundle-side annotation.

**Writing that rule as prose instead does not make it a weaker claim — it makes
it no claim at all.** A framework profile derives the route's guard from
`actor({role})` and derives a public route from its absence, so a prose access
rule renders nothing and is asserted by nobody. `PR-25` warns about the shape at
plan time (INSPIRE Factory's planner); it is a heuristic and never a refusal, so the head is still the author's
to write.

### V4 — postcondition heads (`Q{n}`)

| head | means |
|---|---|
| `created({module}.{entity})` | a row now exists that did not before |
| `updated({module}.{entity})` | an existing row's declared fields changed |
| `deleted({module}.{entity})` | the row no longer exists |
| `unchanged({module}.{entity})` | that entity was **not** written — the regression guard, and the one head that legitimately names an entity outside `## Entities` |
| `returns({field})` | the named `## Outputs` field is populated |

### V5 — error heads

An error's head names **the thing whose violation this error reports**, so its
vocabulary is V1 ∪ V3:

```markdown
- `email_exists` — unique(email) — operator-facing message: "An account already exists with that email."
- `forbidden` — actor(admin) — operator-facing message: "Only an administrator may do that."
```

A head is optional here too, and a bullet that is not an error at all (an
inheritance note, a pointer at another descriptor's catalogue) stays plain
prose.

## Oracles

Which oracle can assert a derived claim is decided by its head, and this split
is what makes the head worth writing:

| oracle | claims |
|---|---|
| **store** — asserted against the schema | `unique` · `nonnull` · `default` · `references` · `immutable` (V1 and V2 alike); `enum` · `min` · `max` · `len` · `pattern` on an entity field |
| **test** — asserted by the suite | `enum` · `min` · `max` · `len` · `pattern` on an action input; every V3, V4 and V5 head; **every prose-only entry** |

A prose-only entry is therefore never worthless — it is a test-oracle claim
whose assertion a human or an agent has to write, rather than one a schema
carries for free.

**`immutable` is a store claim because nothing else can hold it.** It sat with
the test oracle through 0.9.2, and the venue that reading assumes does not exist:
the write path a test would go through is a repository, which the entity that
declares the field never emits; a `readonly` in the declaration is erased before
any write happens; and the store, told nothing, updates the column on request. A
raw `UPDATE` changes a primary key in one statement. The claim was asserted by
nobody while reading as asserted by somebody, which is the one failure mode the
split exists to prevent.

So the constraint takes a column form, the way `unique` takes an index: the
migration that creates the field also carries the rule that rejects a changed
value — a `BEFORE UPDATE` trigger in a SQL store, whatever the equivalent is
elsewhere — and the framework profile's `## Persistence` declares which. Two
consequences follow, and both are the ordinary store-claim ones rather than
anything new: an uncited `immutable` is `store-uncited`, counted and never a
finding, and a store-violation test may
still cite it, green on arrival by design. A profile that declares **no** form
for it is a rendering hole, so the unit's agent refuses the emission and names the
file to edit — it never emits a field whose immutability nothing enforces.

**`enum`, `min`, `max`, `len` and `pattern` on an entity field are store claims
for the same reason.** They sat with the test oracle through 0.24.0, on the idea that a rule
every store cannot hold is safer asserted in code for all of them. A run showed
what that reading costs: the migration of an entity whose `title` was
`len(1,100)` and whose `isbn` was a `pattern(/…/)` carried no rule for either. The
agent wrote both into a domain validator with its own unit test, which cited
every `len` and `pattern` claim while no write path called the validator. The
claims read as asserted, and a raw `INSERT` still wrote a 500-character title.
Even a validator that every action calls is invisible to raw SQL and to the next
repository.

So each rule is asserted as close to the store as the stack allows, and the
rule's oracle is decided by its word and where the word sits, never by the
stack. The oracle is part of the derived contract, and the contract is derived
from the KB, never from a stack profile, so "store where the profile declares a
column form, test otherwise" cannot be written as an oracle: the same claim would
have two oracles in two projects.

The same words on an **action input** stay test claims. An input is a request
parameter, not a column: no store holds it, and it reaches the store only
through an entity field, which carries its own claim. A `password` input bound by
`len(12, 128)` is hashed before it is written, so only the action's boundary can
assert it.

What follows is the `immutable` rule, word for word:

- **The profile declares a column form for each word.** The framework profile's
  `## Persistence` says how its store rejects a value outside the rule, the way
  `unique` takes an index. In a SQL store that is one `CHECK` per claim, in the
  migration that creates the field.
- **No form is a rendering hole.** A profile that declares no form for a word, or
  a store that cannot hold it, makes the unit's agent refuse the emission and name
  the file to edit. It never emits a field whose rule nothing enforces.
- **A pattern the store cannot read is the same hole.** A store reads a regular
  expression in its own dialect. The profile names the constructs its dialect does
  not accept, and a `pattern(/…/)` that uses one is refused, with the construct
  named. The fix is a pattern written in what the store reads, or a form the
  profile adds for it.
- **The test asserts the store.** A store claim's citing test writes through the
  store and expects the store to reject the value, never a mock and never a
  validator called on its own. A unit test of a validator does not cover a store
  claim.
- **The application keeps its own check.** The store is what holds the rule, not
  the first thing that says no. An action still validates its inputs at its
  boundary, so a caller gets the validation error of the wire convention
  ([`conventions/rest.md`](conventions/rest.md), *Validation failure*) with the field named, and never a
  constraint violation the store raised.

## Coherence, beyond grammar

Four joins are checkable once the heads exist, and each one is a real defect
when it fails:

1. **`unique` implies a conflict error.** A field carrying `unique` — on its own
   `Constraints:` line or inside a `unique(...)` invariant head — that some
   action *writes* obliges that action to declare an error whose head is
   `unique(...)` covering the field. A uniqueness constraint with no error path
   is a constraint whose violation the contract does not describe. **`id` is
   exempt**: every entity's `id` carries `unique` by construction, and its
   uniqueness is structural rather than a business rule — the action mints the
   value, so no caller can collide with it. The join is about business-key
   uniqueness: the email, the slug, the external id a caller supplies.
2. **An invariant head names real fields.** Every argument of a V2 head is a row
   in that entity's `## Fields` table.
3. **A `P`/`Q` head names a touched entity.** Every entity id inside a V3 or V4
   head appears in the descriptor's `## Entities` section. A postcondition about
   an entity the action never declares touching is one of the two documents
   being wrong. **`unchanged(...)` is the exception, necessarily**: its whole
   point is naming an entity the action does *not* touch, so it is checked
   against the entity documents on disk instead — a guard about a nonexistent
   entity asserts nothing.
4. **`returns({field})` names a real output.** The field is a row in
   `## Outputs`.

**All four joins need a head, and that is their limit.** A prose-only invariant
has none, so **no rule reads its subject**: nothing here separates a rule about
this entity from a rule about another entity filed on it, and the
`draft → accepted` gate passes both. The claim such an entry derives is a `test`
oracle, and on the wrong entity the only assertable form of it is an absence —
no column, no writer, no sentinel row — which is green before anything is built
and stays green through every violation.

`PR-26` is the safety net, at plan time and over the vault's own identifiers
(INSPIRE Factory's planner), the way `PR-25` is the net for an access rule stated in prose. Like `PR-25` it is
a heuristic and never a refusal, so where the subject is filed stays the
author's.

## Old shapes — the refusal catalogue

A strict reader (the derived-contract parser) **refuses** an artifact in any of
the classes below and names the skill to touch it with; it never reads the
section as silently empty. Authoring-time review reports the same classes as
findings.

The class ids are stable; they are what a reader's own goldens are keyed on.

The strict reader is INSPIRE Factory's deriver, and it refuses on every
entity, action and cross-artifact class below **whatever severity review
reported it at** — the grace in the next section is review's alone. Use-case
files are not one of its kinds, so `OS-F*` stays review's entirely.
[`derived-contract.md`](derived-contract.md) is its own half of the catalogue:
the shapes that no rule here numbers (an unresolvable reference, a semantic type
nothing recognizes, a screen's own old shapes) carry `DR-*` ids there, alongside
the contract's JSON shape and the fingerprint rule.

### Severity — two tiers

Review's severity splits the catalogue in two, and the split is a design
decision rather than a tuning knob.

**Content classes ramp with the artifact's own lifecycle** — warning at `draft`,
error at `accepted` and `stable`, warning again at `superseded`. A draft is
design space; an `accepted` artifact has been declared emanable, and
`draft → accepted` is the human pre-flight gate where a keyed entry that is
*there but wrong* has to block. This covers everything about the content of a
keyed entry: vocabulary, arity, duplicate keys, referents, the `unique`+`create`
join, a misplaced `Constraints:` line — `OS-E4`–`OS-E9`, `OS-A2`, `OS-A5`–`OS-A10`,
`OS-F2`–`OS-F5`, `OS-X1`–`OS-X4`.

**The five presence classes are flat warnings at every lifecycle state in 0.9**
— `OS-A1`, `OS-A3`, `OS-A4`, `OS-E1`, `OS-E3`, the same posture `W-1` carries.
Their messages end `— derive refuses old-shape artifacts`, so the operator can
see what the warning costs.

The reason is that **"new but unkeyed" and "pre-0.9" are the same shape on
disk.** A presence class fires on exactly the artifacts an upgrade inherits: no
`B{n}` on the first step, no `## Preconditions`, no `Constraints:` line on `id`,
prose invariants. Ramping them with the lifecycle would put every `accepted` and
`stable` artifact of an upgraded vault into error at pre-PR and at `promote` —
and an upgrade that leaves a vault broken is not an upgrade, whatever the
version file claims. A grace is the only posture that keeps that promise while
the format is still arriving.

**And 0.9 is where the keyed shape first ships at all.** 0.8.0 released from
`main` carrying none of these classes, so there is no older tail to reason about
separately: every vault on every released version holds artifacts the five fire
on, and the grace covers the whole installed base rather than its older part.

The strictness has a home regardless: **`derive` refuses an old-shape artifact
outright** (design D7), so nothing emanates from an unkeyed descriptor no matter
how quietly review reported it. The five are **scheduled to ramp with the
lifecycle in the release after 0.9**, by which time a touch pass will have had a
release to run.

### Entity document

| id | old shape |
|---|---|
| `OS-E1` | the `id` field row carries no per-field H3 with a `Constraints:` line anywhere in its body — the deterministic marker of a pre-keying entity |
| `OS-E2` | `## Fields` has no `id` row at all (its own class, so `OS-E1` can never be vacuous) |
| `OS-E3` | `## Invariants` carries content that is neither a declared-none body nor keyed `I{n}` entries — prose invariants |
| `OS-E4` | a `Constraints:` line carries a word outside V1, or a V1 word at the wrong arity |
| `OS-E5` | a keyed invariant's head attempt is outside V2 |
| `OS-E6` | two entries share one key in one keyspace |
| `OS-E7` | a `references(...)` argument resolves to no entity document |
| `OS-E8` | a `Constraints:` line is not its H3's **first content line** — detected by counting the H3's content lines (blank and comment-only lines excluded) and reporting every `Constraints:` line after the first of them; a second `Constraints:` line under one H3 is therefore reported too, since at most one line can be first. The line is still **read and checked** wherever it sits: ignoring it is what let a typo'd constraint silently stop being asserted. Also the class for a misplaced per-input `Constraints:` line in an action descriptor — one shape, one id |
| `OS-E9` | a `### {field}` sub-section under `## Fields` names no row of the table — its constraints bind no field. It happens by deletion: the row goes and its sub-section stays |

### Action descriptor

| id | old shape |
|---|---|
| `OS-A1` | the first `## Behavior` step carries no `B{n}` key — the deterministic marker of a pre-keying descriptor |
| `OS-A2` | `## Behavior` mixes keyed and unkeyed steps |
| `OS-A3` | `## Preconditions` absent |
| `OS-A4` | `## Postconditions` absent |
| `OS-A5` | `## Preconditions` / `## Postconditions` carries content that is neither a declared-none body nor keyed `P{n}` / `Q{n}` entries |
| `OS-A6` | a `P` / `Q` head attempt is outside V3 / V4 |
| `OS-A7` | a per-input `Constraints:` line is outside V1, or carries `nonnull` (the `Required` column owns required-ness) |
| `OS-A8` | an `## Errors` head attempt is outside V5 |
| `OS-A9` | two entries share one key in one keyspace |
| `OS-A10` | `## Preconditions` / `## Postconditions` sit outside the canonical section order |

A misplaced per-input `Constraints:` line is reported under **`OS-E8`**, in the
entity table above: the shape is identical on a field H3 and on an input H3, one
reader checks both, and one shape gets one id.

### Use-case file

| id | old shape |
|---|---|
| `OS-F1` | the first `## Main flow` step carries no `B{n}` key |
| `OS-F2` | `## Main flow` mixes keyed and unkeyed steps |
| `OS-F3` | `## Preconditions` / `## Postconditions` carries content that is neither a declared-none body nor keyed entries |
| `OS-F4` | two entries share one key in one keyspace |
| `OS-F5` | an acceptance criterion is not of the `- [ ] AC-N: …` shape |

### Cross-artifact

| id | old shape |
|---|---|
| `OS-X1` | a written `unique` field's action declares no `unique(...)` error head covering it |
| `OS-X2` | an invariant head names a field absent from `## Fields` |
| `OS-X3` | a `P` / `Q` head names an entity absent from `## Entities`. Two message shapes share this id, because `unchanged(...)` is resolved differently by design: for every other V3/V4 head the finding says the named entity *is not touched by this descriptor*, and for `unchanged(...)` — whose whole point is naming an untouched entity — it says the named entity *resolves to no entity document on disk* |
| `OS-X4` | `returns({field})` names a field absent from `## Outputs` |

### The one warning-only class

| id | shape |
|---|---|
| `W-1` | constraint words lingering in a **table cell** — the entity `## Fields` `Notes`, the descriptor `## Inputs` `Description`, the descriptor `## Entities` field-touch `Notes` — after the constraint itself moved to a `Constraints:` line |

`W-1` scans **those three columns and nothing else**. Per-field and per-input H3
prose is deliberately out of scope: prose under an H3 is where a constraint's
*meaning* is supposed to be explained, so scanning it would fire on the writing
the format asks for. The cells are the narrow case where a constraint word is
almost always a leftover.

`W-1` is **never** a refusal. Detecting it means scanning prose for words that
have legitimate prose uses, so it is a heuristic, and a heuristic does not get
to block anything. It is a flat warning at every lifecycle — the same posture
the prose-style heuristics carry.

## Remediation

Every class above is fixed the same way: **touch the artifact through its owning
skill** — `/inspire-domain update` for an entity or action, `/inspire-feature
update` for a use case. The touch flow rewrites the artifact in the current
format and refreshes its trust stamp; naming an invariant or stating a
postcondition is judgment, and judgment happens inside the interview where it
already lives. Nothing machine-edits the knowledge base.
