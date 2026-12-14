# The derived contract

The structured, language-neutral projection of one **unit** — what the deriver
prints on stdout, and the single input both INSPIRE Factory's planner and the
unit's agent read. This file owns its JSON shape, the
fingerprint rule, the exit codes and the refusal classes derive names itself.

The old-shape catalogue it shares with authoring-time review is
[`keyed-heads.md`](keyed-heads.md) § "Old shapes"; the `OS-*` rows are never
copied here, because two catalogues of one class is one catalogue too many.

## What a unit is

Nine kinds, and the kind is always given explicitly. Each kind is found by its
typed extension, by a recursive search under `$SDD_SPEC_ROOT`, never by its
directory:

| kind | artifact | id |
|---|---|---|
| `entity` | `{entity}.entity.md` | `auth.user` |
| `action` | `{entity}.{action}.action.md` | `auth.user.create` |
| `screen` | `{slug}.screen.md` | `portal.user-list` (`{face}.{slug}`) |
| `component` | `{name}.component.md` | `data-table` |
| `pattern` | `{name}.pattern.md` | `filtered-list` |
| `layout` | `{name}.layout.md` | `collection` · `shell` |
| `bundle` | `{bundle}.{type}.bundle.md` | `platform` |
| `process` | `{process}.process.md` | `auth.refresh-tokens` (`{scope}.{process}`) |
| `store` | `{face}.store.md` | `portal` (its face's id) |

The kind is given rather than inferred from the id because a 2-segment id is an
entity, a screen *or* a process, and a bare word a component, a pattern, a layout,
a bundle *or* a store. With `--file`, the file's typed extension must name the given kind;
a mismatch is a usage error.

**The typed extension is never part of an id.** Where the frontmatter has `id:`
(entities, actions, screens, processes) it wins. Otherwise the id is the file name
without its typed extension: `filtered-list.pattern.md` is the pattern
`filtered-list`, never `filtered-list.pattern`.

**A catalog entry's id is its file name without the extension**, the opposite of
a screen, whose id is minted write-once and never re-derived from its file. An
entry carries no identity block at all, and the three catalogs are global, in
`_design-system/`, so there is nothing positional to lose. A catalog entry has
no `module` either: a shared pattern, layout or component belongs to every
module that instantiates it, so the key is absent rather than guessed.

**A bundle carries no version.** Its id is `platform`, never `platform@v1`:
publishing a new version of a bundle changes nothing in the specification.

**A bundle's type is part of its file name, never of its id.** The file is
`{id}.{type}.bundle.md`, type one of `api` · `cli` · `sdk` · `library`, read from the
end: `platform.api.bundle.md` is the `api` bundle `platform`. The type decides which
actions have binding claims (§ Binding claims). A bundle has no default type.

**A face is not a unit.** It has no claims of its own; its screens and its store
do. A face's file gives its screens their shell and the bundles they may bind.

**A store is its face's id.** It carries no `id:`; its file name is the face's id
plus `.store.md`, and it is unique per face. Its lifecycle is its frontmatter
`lifecycle:`, like a process's.

**A catalog entry's lifecycle is its `**State:**` line**, over a closed
vocabulary: `to-extract` (authored, no code behind it yet) is the analogue of
`accepted`, and `implemented` the analogue of `stable`. `unit.lifecycle` carries
the analogue, `unit.state` the line as written, and anything else is `DR-C1`.
The line's own meaning is
[`inspire-screens/references/screen-catalog.md`](../inspire-screens/references/screen-catalog.md)
§ "`**State:**` is the entry's lifecycle".

**A use-case file is not a unit.** Its `OS-F*` classes are review's, and nothing
emanates from a use case directly.

## CLI

```
derive <entity|action|screen|component|pattern|layout|bundle|process|store> <id>
derive <entity|action|screen|component|pattern|layout|bundle|process|store> --file <path>
```

The current working directory is the repo root; `SDD_SPEC_ROOT` (default
`inspire_kb/01_spec`) names the specification and `SDD_KB_ROOT` (default
`inspire_kb`) the knowledge base, as everywhere in `.inspire/bin/`. In a project the
command is `.inspire/bin/derive.sh`, which runs the deriver shipped beside it
(`deriver.js`) and needs Bun: without it the script exits `127` and says so. INSPIRE
Factory runs the same deriver, taken from the release.

**It writes nothing** — no file, no log, no KB edit. Stdout is JSON, stderr is
the grouped human report.

| exit | meaning |
|---|---|
| `0` | derived; the contract is on stdout |
| `2` | usage — bad kind, missing id, unknown flag, an id *and* `--file`, a `--file` whose typed extension names another kind |
| `3` | unit not found: no file with that kind's typed extension under `$SDD_SPEC_ROOT` carries that id |
| `4` | **refused** — see below |
| `5` | roots missing: `$SDD_KB_ROOT` or `$SDD_SPEC_ROOT` is not a directory |

## The contract

```json
{ "schema": "inspire.derived-contract/1",
  "unit": { "kind", "id", "path", "lifecycle", "module"?,
            "entity"? , "action"?, "face"?, "screen"?, "state"?, "population"?,
            "datastore"?, "embedded_in"?,
            "package"? },
  "purpose": "…",
  "requires": [ { "kind", "id", "ordering" } … ],
  "guard_owner"?: "…",
  … kind-specific sections …
  "claims": [ { "id", "oracle", "fingerprint" } … ] }
```

- **`unit`** carries the identity as declared, never as inferred from location.
  A screen with no identity block is refused, not renamed. `module` is absent
  for the three catalog kinds and for a bundle, and `state` is the catalog
  kinds' alone. `face` is a screen's, the first segment of its id, and a store's, its id. `package` is
  a bundle's, relative to `source_root`.
- **`unit.population`** is an entity's alone — `internal` (the default a missing
  `population:` field means) or `external`, the marker
  [`inspire-domain/references/format-entity.md`](../inspire-domain/references/format-entity.md)
  § *Externally populated entities* defines. It says **no SDD-layer action writes
  this entity**, which is a fact a phase acts on and would otherwise have to read
  the knowledge base to learn: there is no write path to declare and none to
  test. The refusal object carries it too — a unit does not stop being externally
  populated because its document is malformed.
- **`unit.datastore`** is an entity's alone: the datastore its rows live in, from its
  `datastore:` field or, when it names none, `stack.md`'s `default_datastore:` (a
  single entry in `datastores:` is the default). It is absent when `stack.md`
  declares no `datastores:`, so a project with one database derives what it did
  before. The entity's table follows the `## Persistence` section of the stack skill
  whose `stack:` is the id `datastores:` maps that datastore to, never the backend
  profile's; with no `datastores:`, the backend profile's `## Persistence` is the
  convention, as before. `population: external` changes none of this: the table is
  still built from `## Fields`, and only its rows come from elsewhere. A datastore
  that cannot be resolved this way is `DR-D3`.
- **`unit.embedded_in`** is an entity's alone: the id of the entity whose row holds
  its rows, from its `embedded_in:` field
  ([`format-entity.md`](../inspire-domain/references/format-entity.md) § *Embedded
  entities*). It is absent on every entity that names none, so a project that embeds
  nothing derives what it did before. An embedded entity has no table: its rows sit
  in the parent's row, laid out by the `## Persistence` of the stack skill serving
  the parent's datastore, and its `unit.datastore` is the parent's. Its unit adds
  those columns to the parent's table in a migration of its own and creates no
  table. A parent with no document, one that is itself embedded, or a placement
  that contradicts it is `DR-D4`.
- **`purpose`** is the unit's intent, whitespace-collapsed to one line — the
  `## Purpose` prose, or the `**Purpose:**` header line for a catalog entry,
  which has no such section. It is what the unit's agent would otherwise have to
  reconstruct from links.
- **`requires`** is the dependency edge set, deduplicated and sorted: an
  action's frontmatter `requires:` plus every entity it touches, every entity a
  precondition, postcondition or error head names (`unchanged(…)` names one outside
  `## Entities`, and its test reads that entity's table) and, when it is
  guarded, the guard owner its binding profile names (§ Binding claims); an entity's
  `references(…)` targets and, for an embedded entity, its parent; a screen's data and dispatch actions, its navigation
  targets (including a dispatch outcome that navigates), its pattern, every
  layout its `**Layout:**` line names and its components — plus the shell
  layout, `shell`, whenever that entry exists, since it frames every route and
  no screen names it; a pattern's own `**Components:**` line; a component's
  `**Components:**` and `**Deferred components:**` lines, except a link to the
  component itself, which adds no edge; a layout's
  `**Pattern:**` line; a bundle's member actions, a whole-module entry expanded
  to every action of that module; a process's `## Requires` actions and every
  action its `## Before` and `## After` entries link; for a face process, its
  face's store when its trigger or a step names a store key, every screen a step
  opens and every component a step shows; a store's server-key actions;
  and, for a screen or a shell layout that reads or writes its face's store, that
  store. A shell layout's binding edges are a screen's, store included.
  **Catalog entries order only by an edge one of them declares** (the
  maintainers' design notes call this rule A17). Patterns, components and
  layouts are siblings: no tier between the three catalogs and no position
  inside one orders anything, so a pattern is not built after a component
  because patterns sit "above" components, and a form is not built after a
  `text-field` because it looks bigger. An entry orders after another only when
  it names it on its `**Components:**` or `**Pattern:**` line. A component with
  neither line derives no `requires` at all, as it did before it could declare
  one. Whether a required id exists is
  the planner's question — derive records the edge.
- **`guard_owner`** is the dotted id of the action the binding profile names on its
  `**Guard owner:**` line (§ Binding claims). It is carried by every guarded
  action, which applies the guard that action builds, and by the owner itself, which
  builds it. Every other unit, and every unit of a project that names no owner,
  carries no `guard_owner`.
- **`requires[].ordering`** says whether the edge is a *build-time* dependency —
  whether the target must be finished first. It is `true` everywhere except on a
  **deferred reference** — or on a **deferred component**, a link on a
  component's `**Deferred components:**` line; a component on both lines is an
  ordering edge. A deferred reference is a `references(…)` on an entity **field** whose
  `Constraints:` line does not carry `nonnull`. `nonnull` is what makes a
  reference structural — a row carrying one cannot exist before its target, so
  the target must be built first. Drop it and the column is populated once both
  sides exist, so build order is free. An action **input**'s `references(…)` is
  always `true`: `nonnull` is barred from an input's line (the `Required` column
  owns required-ness), so its absence there says nothing, and the entity an
  argument keys into must exist to be keyed into. An action's edge to an entity that
  only a head names is `false` when that entity's own `requires:` lists the action, so
  the pair is no cycle; otherwise it is `true`. An embedded entity's edge to its
  parent is always `true`: its columns are added to the parent's table, which must
  exist first.
  Whether an ordering edge actually *orders a wave* is still the planner's
  policy, not derive's — `plan` drops navigation and self edges too. Derive
  carries the fact; the planner decides what is done with it.
  One policy is fixed here, because the review of the spec and the planner must
  agree on it: **a deferred component edge orders the other way.** When `comment`
  defers `comment-thread`, the planner builds `comment-thread` after `comment`,
  and `comment-thread`'s unit adds it into the place `comment` left for it. The
  edge that breaks a circle of components is reversed, not dropped, so the build
  order and the agent that completes `comment` are both decided. A cycle of
  ordering edges that is left is the planner's `PR-11` refusal: no unit is ever
  built on a cycle. For components it names every entry of the circle in order,
  and its remedy is to move one link of the circle to `**Deferred components:**`
  in the entry that can be built without the other, or to move the shared part
  into a new component both use. `component-deps.sh` reports the same circles
  before a run.
- **`claims`** is every claim the unit makes, in derivation order: for an entity
  the field constraints in table order, then the invariants, then its embedded
  claim when it has a `unit.embedded_in`, or else its datastore claim when its
  `unit.datastore` is not the default; for an action the
  input constraints, preconditions, behavior steps, postconditions, errors and
  then its three binding claims;
  for a screen the parameter, data, dispatch, navigation and state bindings,
  in the order the file writes them; for a
  component its props then its states; for a pattern its regions; for a layout
  its geometry rows, then its breakpoint rows, then — for a shell alone — its
  binding claims in a screen's order and its mount claim; for a bundle its mount claim, then, for a `cli` bundle, one command claim per entry in the order `## Actions` writes them; for a process its trigger, its
  `## Runs` (a face process that states one), its `## Before` entries, its behaviour steps, then its `## After` entries, in the
  order the file writes them; for a store each server key's load and own
  on-error claims in row order, then each client key's initial and persist
  claims in row order, then its `## On error` rows.

### Shared shapes

A **keyed entry** (invariant · precondition · behavior step · postcondition ·
error) is:

```json
{ "key": "I1", "head": { "word": "unique", "args": ["org_id", "email"] },
  "prose": "…", "oracle": "store" }
```

`head` is `null` for a prose-only entry and for every behavior step (a step
carries no head by design). `oracle` is [keyed-heads.md](keyed-heads.md)'s split: `store` for
`unique` · `nonnull` · `default` · `references` · `immutable`, `test` for
everything else and for every prose-only entry.

**Derive reads a prose-only entry's prose and never its subject**, and it is
right not to: the subject of a sentence is not a shape a strict reader can refuse
over, and refusing the interesting invariants — which are prose-only by design —
would cost far more than it catches. So a `## Invariants` entry whose real
subject is another entity derives here exactly like one about this entity: a
`test` claim over its prose. What follows is that on the wrong entity the claim
has no venue — the only assertable form of it is an absence, green before
anything is built and green through every violation — and derive says nothing
about that. The net is `PR-26` at plan time, a heuristic over the vault's own
identifiers, and the authoring rule it points at
([format-entity.md](../inspire-domain/references/format-entity.md)). Without it, the defect would
surface only when the unit's agent tries to test the claim.

A **type** is `{ "name", "base" }`, always. Every `Type` cell must resolve —
`## Entities` field-touch rows included — and an empty one is `DR-T2` rather than
a `null`: a field whose type nothing states is a rendering the unit's agent would
have to guess at. `base` is the universal semantic type from
[`type-mapping.md`](../inspire-domain/references/type-mapping.md); a project's
own type from `00_bootstrap/semantic-types.md` resolves to its declared base
type. The parametric universal row `enum<A,B,C>` has base name `enum`, so a
field typed `enum<draft|active>` resolves to `{"name": "enum<draft|active>",
"base": "enum"}`. A list has base `list` once its element resolves: `list<uuid>` is
`{"name": "list<uuid>", "base": "list"}`, and an element that does not resolve, is
missing or is itself a list is `DR-T1`. `record` has base `record`. The rows under a
record (`items[].quantity`, `buyer.id`) are inputs or outputs of their own, named by
that path. A bare `list` is not universal, so it resolves only as a project type, and a
`record` the project declares in `00_bootstrap/semantic-types.md` resolves as that project
type, not as the universal one.

A **constraint** is `{ "word", "args": [...], "oracle" }`, from the closed V1
vocabulary. Its oracle is [`keyed-heads.md`](keyed-heads.md) § Oracles': `enum`, `min`,
`max`, `len` and `pattern` are `store` on an entity field and `test` on an action input,
and every other V1 word is `store`.

### Kind-specific sections

| kind | sections |
|---|---|
| `entity` | `fields` (each `{name, type, notes, constraints[]}`) · `invariants` |
| `action` | `inputs` (each `{name, type, required, description, constraints[]}`) · `outputs` · `entities` · `preconditions` · `behavior` · `postconditions` · `errors` · `private: true`, only on an action that the project's binding profile would route and no `api` bundle lists (§ Binding claims) |
| `screen` | `features` · `pattern` · `layouts` · `components` · `bindings` · `route` |
| `component` | `structure` · `variants` · `props` (each `{name, carries}`) · `states` (each `{key, when, presentation}`) |
| `pattern` | `structure` · `variants` · `regions` (each `{region, fill, accepts, holds}`) |
| `layout` | `frame` · `geometry` (each `{element, property, value, source}`) · `breakpoints` (each `{range, region, change, source}`) · `composition` · `variants` · `bindings` (a shell's, else absent) |
| `bundle` | `members` (sorted action ids) · `commands` (a `cli` bundle's alone: each `{action, command}`, in the order `## Actions` writes them) |
| `process` | `trigger` · `runs` (`once per tab`, `once per device`, or absent) · `before` · `behavior` · `after` (each `before` / `after` item `{action, prose}`) · `affects` (entity ids) |
| `store` | `server` (each `{key, action, load, on_error}`) · `client` (each `{key, type, initial, persist}`) · `on_error` (each `{class, outcome}`) |

- **`outputs`** is `{ "entity", "fields" }`. The whole-entity one-liner
  (`An array of [auth::user](../user/user.entity.md) entities.`) sets `entity` and leaves
  `fields` empty — the entity document is the canonical field shape and
  duplicating it here would drift.
- **`entities`** is one object per touched entity: `{id, as_input, effect,
  fields, datastore?, embedded_in?}`, `datastore` being that entity's
  `unit.datastore` and `embedded_in` its `unit.embedded_in` when it has one, so an
  action knows which database it reads or writes, and that an embedded entity is
  read and written through its parent's row, without opening the entity's
  document. Each touched field carries **the entity document's own
  constraints** for that field. They are carried, never claimed: the claim about
  a field belongs to the entity's contract and is minted exactly once, there.
- **`pattern`** is `{id, path}` or `null`; **`layouts`** is a list of
  `{id, path}`, one per link on the `**Layout:**` line in the order written —
  a frame nested in another names both; **`components`** is a list of
  `{id, path, state}` where `state` is the entry's `**State:**` line. The shell
  edge is in `requires` only: no line names it, so the screen declares nothing
  about it.
- **`bindings`** is `{parameters, data, dispatches, navigation, states}`. A
  parameter is `{key, in, type, required, notes}`, its `type` resolved like
  every other `Type` cell. A data row and a navigation row carry `params`, the
  `param \`{key}\`` tokens written in them, in order. A dispatch's
  `on_success` / `on_error` are canonicalized to `nav:{screen-id}` ·
  `state:{key}` · `refresh:{key}` · `store-set:{key}` · `store-refresh:{key}` ·
  `none`; a navigate outcome that passes parameters appends them,
  `nav:{screen-id}({key},{key})`, and a cell of several outcomes joins their
  canonical forms with `;` in the order written. A data row that reads the store
  carries `store:{key}` where an action row carries the action id. A navigation
  row carries `then`, canonicalized to `store-set:{key}<-{param}` (several joined
  by `;`), or `none`. A shell's `bindings` has the same shape, without
  `parameters`.
- **`server`**, **`client`** and **`on_error`** carry a store's three tables row by
  row. `load` is `start-up`, `first-read` or `on-change:{key}`; `on_error` on a
  server key is `default` when its cell is `—`, else its outcome; an outcome is
  `keep`, `clear` or `nav:{screen-id}`. `type` resolves like every other `Type`
  cell, and `initial` is `null` for `—`.
- **`route`** is `{module, screen, default, path}`. The inputs are the declared
  `module:` and `screen:` fields, never the id string, so `portal.user-list`
  (`module: users`, `screen: list`) renders `/users/list`. `path` lists the
  `path` parameters in row order, and `default` is the stack-agnostic rendering
  `/{module}/{screen}` with one `/{key}` segment per entry of `path`; the
  prefix, the face's `shell`, and the exact rendering belong to the framework
  profile.
- **`structure`**, **`frame`**, **`composition`** and **`variants`** are the
  list items of `## Structure`, `## Frame`, `## Composition` and `## Variants`,
  ordinals stripped. Both are **carried and never claimed**: a
  structural bullet is prose no oracle checks, and a claim no oracle can cover
  reads as covered by construction. The tokens paragraph those sections sit
  beside points at the design system and restates nothing the entry owns, so it
  is not read at all. An item is its marker line **plus its indented
  continuation lines**, joined: a vault wrapped at 80 columns says the same
  thing as one that is not. An indented sub-bullet opens its own item.
- **`## Notes` is not carried.** A pattern entry's Notes holds caveats, related
  patterns and navigation rules, a layout's holds the gaps the reference shows,
  a component entry has no such section at all, and carrying it would invent a
  contract half for one kind of entry. A requirement written there reaches no
  agent: it belongs in `## Structure`, `## Frame`, `## Composition`,
  `## Variants`, or the table that owns it. A layout's `## Adopters` is not
  carried either: the adopting screens already declare the edge.
- **`regions`** carries the pattern's holes verbatim, `Fill` and `Accepts`
  lowercased by nobody: the two vocabularies are `screen-coherence.sh`'s own
  (`required` | `optional`, and one or more of `data` · `dispatch` · `nav` ·
  `static`), and a value outside them is `DR-C5` — an empty cell or a dash
  excepted, since that rule owns the join and tolerates both. A region is a hole
  — it says what kind of content it takes, never which fields that content shows.
- **`geometry`** and **`breakpoints`** carry a layout's two tables row by row,
  cells whitespace-collapsed and nothing else. `source` is carried so the
  unit's agent can tell a decided value (`design-system.md §…`,
  `design-system.tokens.json`) from a proposal (`reference`, `generated`, `undecided`);
  it is never part of a claim, because promoting a row's source without
  changing its value changes nothing the code renders.
- **`members`** is every action the bundle's `## Actions` names, a whole-module
  entry (`[orders](../_modules/orders/orders.module.md) (whole module)`) expanded to every `*.action.md` of that
  module, deduplicated and sorted bytewise.
- **`commands`** is a `cli` bundle's: one `{action, command}` per `## Actions` entry,
  `command` being the words after the link's dash, backticks stripped and whitespace
  collapsed (`- [auth::user::invite_by_link](…) — superuser invite` gives
  `superuser invite`). A `cli` entry has no whole-module form (`DR-N6`).
- **`affects`** is carried and never claimed: `process-shape.sh` checks it
  against what the required actions touch, so no test covers it. A
  `## Requires` action is a `requires` edge, never a claim: each action is
  already tested as its own unit.

## Claim ids

Domain claim ids are exactly [keyed-heads.md](keyed-heads.md) § Keyspaces, screen claim ids
exactly [format-screen.md](../inspire-screens/references/format-screen.md) § Claims; a catalog entry's are keyed by its own
declared key, the way every other kind's are:

```
{module}.{entity}/field/{field}/{op}     {module}.{entity}/inv/I{n}
{module}.{entity}/datastore            {module}.{entity}/embedded
{action}/input/{param}/{op}              {action}/pre/P{n}
{action}/step/B{n}                       {action}/post/Q{n}
{action}/error/{code}
{action}/binding/route                   {action}/binding/dispatch
{action}/binding/guard
{screen-id}/param/{key}                  {screen-id}/data/{key}
{screen-id}/dispatch/{key}               {screen-id}/nav/{key}
{screen-id}/state/{key}
{component-id}/prop/{name}               {component-id}/state/{key}
{pattern-id}/region/{key}
{layout-id}/geometry/{element}/{property}
{layout-id}/breakpoint/{range}/{region}
{layout-id}/mount/every-route
{layout-id}/data/{key}                   {layout-id}/dispatch/{key}
{layout-id}/nav/{key}                    {layout-id}/state/{key}
{bundle-id}/mount/every-action           {bundle-id}/command/{action-id}
{process-id}/trigger                     {process-id}/step/B{n}
{process-id}/before/{action-id}          {process-id}/after/{action-id}
{process-id}/runs
{face}/store/{key}/load                  {face}/store/{key}/on-error
{face}/store/{key}/initial               {face}/store/{key}/persist
{face}/store/on-error/{class}
```

`{op}` is the constraint word itself, one claim per word, so changing a
constraint retires that claim and mints the new one while every sibling stays
covered. A row keyed by nothing, or by a key already taken in the same table, is
`DR-C4`: both break the claim's one job, which is to name one thing.

**A layout row is keyed by its first two cells together**, since neither alone
names one measurement. Each becomes a segment the way a `@claim` token can carry
it: backticks stripped, whitespace collapsed, every remaining space a dash —
`registry rail` · `padding on the toggle edge` is
`shell/geometry/registry-rail/padding-on-the-toggle-edge`, and `every supported
width` · `records area` is
`collection/breakpoint/every-supported-width/records-area`. Breakpoint rows
sharing a range and a region are one claim, their changes in table order: an
author writes the measured change and the proposal beside it as two rows, and
both say how that one region behaves in that range. A **shell** — the layout
entry a face names in `shell_layout:`, `shell` by default — makes one more claim, that the application mounts it
around every route: its geometry claims hold on the frame, this one on the
application, and without it a shell can be built, tested and still frame
nothing.

**An entity outside the default datastore makes one more claim**,
`{module}.{entity}/datastore`: its table exists in that datastore, built under that
datastore's `## Persistence`. Its oracle is `store`, like the field constraints the
table carries. Moving an entity out of the default adds the claim, so the table is
built where it now belongs; moving it between two other datastores makes the claim
stale; moving it back to the default removes it. An entity in the default datastore
makes no such claim, whether it names the default or names nothing, and neither
does an entity in a project without `datastores:`. Its claims are what they were,
so declaring `datastores:` in an emanated project rebuilds only the entities placed
outside the default. The default is therefore the database the project's tables
are already in. A change of `default_datastore:` moves the entities that rely on it
without touching a claim; an entity that has to move is given its datastore by name.

**An embedded entity makes one more claim**, `{module}.{entity}/embedded`: its rows
live in its parent's row, laid out under the `## Persistence` of the skill serving the
parent's datastore, and it has no table of its own. Its oracle is `store`. It takes
the place of the datastore claim, which an embedded entity never makes, since it has
no table to place. Embedding an entity that is already built adds this claim and
retires its datastore claim if it had one, so that entity alone is rebuilt: its unit
adds the parent's columns and keeps its old table, since the units that touch it keep
their claims and their code still uses that table. Moving it to another parent, or its
parent to another database, makes the claim stale. The parent's contract does not
change, so embedding an entity never rebuilds its parent.

**A grouping bundle makes exactly one claim**, `{bundle-id}/mount/every-action`:
the bundle's package exposes every one of its member actions. It is the
aggregate claim the shell's mount claim models, cited by a test that starts the
bundle's application and checks each member is exposed by it. An action's own
`binding/route` proves the action is exposed somewhere; this claim proves this
package exposes it. Adding a member makes this one claim stale, and nothing
else: the bundle requires its members, so its run comes after the new action's,
and **that run changes test files only**, a `cli` bundle's excepted.

**A `cli` bundle makes one more claim per entry**, `{bundle-id}/command/{action-id}`:
running the command runs the action, with the action's inputs as the command's
arguments, and prints the action's outputs. Its oracle is `test`, cited by a test
that runs the command. The bundle names each command (`commands`), and nothing
derives one from the action's id. Renaming a command makes its claim stale and
nothing else; changing an action's inputs or outputs makes the command claim of
every `cli` bundle that lists it stale. **A `cli` bundle's run writes the command code
and its tests** in the application its `package` names: each command calls its
action's service with no caller and never changes the service. An action with an
`actor(…)` precondition is refused in a `cli` bundle (`DR-N8`), because a command
runs with no caller. A bundle that produces another artifact of its own (an SDK, a
library, a backend for a frontend) makes further claims about that code; this
contract does not define them yet.

**A shell's bindings are claims of the shell**, keyed by its layout id exactly as a
screen's are keyed by the screen id, so the shell's data and dispatches are tested
where they are declared. It has no parameter claims.

**A store makes one claim per declaration**: a server key its load trigger and,
when its `On error` is not `—`, its own failure outcome; a client key its starting
value and its persistence; each `## On error` row its class's outcome. A store read
or write is the reading or writing row's claim, never the store's.

**A process makes one claim per keyed entry**, on the action's model: one for its
trigger, one per behaviour step `B{n}`, and one per `## Before` and `## After`
entry, keyed by the action the entry links, so their order is tested. A face
process that states `## Runs` makes one more, for it. A step that writes the
store, opens a screen or shows a component is a step claim like any other: its
prose carries the form. Its `## Requires` actions make no claim, and neither does
`## Affects`.

## The fingerprint

`sha256:<hex>` over the claim's **payload bytes** — its derived content, with no
trailing newline. Never the raw line, and never the position: the markdown
ordinal is not read at all, so renumbering a list changes nothing.

The payload is the fields below, in that order, joined by **U+001E**, each one
whitespace-collapsed and trimmed:

| claim family | payload fields |
|---|---|
| entity field constraint · action input constraint | the canonical constraint token |
| entity datastore | `datastore` · the datastore id · the stack id it maps to |
| entity embedded | `embedded` · the parent's id · the stack id the parent's datastore maps to (empty when `stack.md` declares no `datastores:`) |
| invariant · precondition · postcondition · error | the canonical head text (empty when there is none) · the prose |
| behavior step | the canonical head text (always empty) · the prose |
| binding route | `route` · the input names, sorted and comma-joined · the route rows · the plural row |
| binding dispatch | `dispatch` · the input names, sorted and comma-joined · the route rows · the plural row |
| binding guard | `guard` · the roles, sorted and comma-joined, or `public` · the input names, sorted and comma-joined · the route rows · the plural row · the guard rows |
| screen parameter | in · type name · required · notes |
| screen data | action id · notes |
| screen dispatch | action id · trigger · canonical `on_success` · canonical `on_error` |
| screen navigation | target screen id, with `({key},…)` appended when it passes parameters · trigger · the canonical `then`, a field present only when the row declares one |
| screen state | when · presentation |
| component prop | what it carries |
| component state | when · presentation |
| pattern region | fill · accepts · what it holds |
| layout geometry | value |
| layout breakpoint | every change for that range and region, in table order |
| shell mount | `every route` |
| shell data · dispatch · navigation · state | as the screen's |
| store load | action id · canonical load |
| store key on-error | canonical outcome |
| store initial | type name · initial value, or empty |
| store persist | persist value |
| store on-error class | canonical outcome |
| bundle mount | the member action ids, sorted and comma-joined · the bundle's `package` |
| bundle command | `command` · the command · the action's input names, sorted and comma-joined · its output entity id · its output field names, sorted and comma-joined |
| process trigger | the `## Trigger` prose |
| process runs | the `## Runs` value: `once per tab` or `once per device` |
| process behaviour step | the canonical head text (always empty) · the prose |
| process before · after | the action id · the action ids of the entries before it in that section, in order, comma-joined · the prose |

The **canonical head text** is `word` or `word(a1,a2)` with each argument
trimmed, so `len(3, 64)` and `len(3,64)` are one claim. A dispatch's outcomes
feed its own fingerprint (A14 §2): changing an outcome re-emanates that one
dispatch and nothing else.

Two consequences worth stating. Two files differing only in whitespace or in
markdown ordinals produce byte-identical claim lists. And two claims with
identical content — `nonnull` on two different fields — carry the same
fingerprint; they are told apart by their ids, which is what ids are for.

`requires` feeds no payload. Adding, removing or deferring a link on a
`**Components:**` line moves no fingerprint, so a component that is already
built is not built again because its entry now declares what it renders.

### Binding claims

**Only an action that an `api` bundle lists has binding claims.** A bundle lists an
action by name or by its whole module, and one `api` bundle is enough. Every other
action is **private**: it carries no binding claims, its contract carries
`private: true` when the project has a binding profile, and its unit builds a service
method that other actions and processes call, with no route, controller or guard.
`cli`, `sdk` and `library` bundles give their actions no claim of their own; each
keeps its mount claim, and a `cli` bundle has a command claim of its own per action
it lists. Two consequences for built code: an action that leaves
every `api` bundle loses its binding claims, so the next run removes its route,
controller and HTTP tests and keeps its service method; and editing an `api`
bundle's `## Actions` makes the actions that enter or leave it drift, and nothing
else.

An action that an `api` bundle lists is reachable only through the application its
backend profile renders, so the profile's `## Bindings` section
([`stack-skills.md`](stack-skills.md)) derives three claims per such action with no
authoring: **the route exists** · **it
dispatches to this action's service method** · **its guard matches the
`actor(…)` preconditions**. Without them a unit can be satisfied by tests that
build its service by hand, and the running application never exposes it.

The claims are identities only: the contract carries no binding section, and an
implementer reads the profile and the action's preconditions itself. They are
derived by the deriver.

- **The profile set** is the project-wide one: `stack.md`'s frontmatter
  `profiles:` list, plus the language each declared skill names in `language:`.
  Nothing is inferred from `stack.md`'s headings: no `profiles:`, no stack
  skills. Each id reads the skill whose frontmatter `stack:` is that id; an id
  no skill declares is skipped.
  A face's or bundle's own `profiles:` list is not consulted: exposure stays
  on the action, whichever bundle publishes it. A bundle decides only whether the
  action has binding claims, by being an `api` bundle that lists it.
- **The binding profile** is the one profile in that set whose frontmatter says
  `layer: backend` and whose `## Bindings` section is not blank. None: the action
  carries no binding claims. More than one: `DR-B1`.
- **The binding rows** are the rows of that section's tables, each row's cells
  with backticks dropped, whitespace-collapsed and joined by ` | `, keyed by its
  first cell. When the section has a `### Routes`, `### Plurals` or `### Guard`
  subsection, each kind of row comes from its own subsection; otherwise every
  table of the section serves all three. An action selects:
  - **the route rows**: the row keyed by its verb, else the rows keyed `*` and
    `* with id`, joined by U+001F;
  - **the plural row**: the row keyed by its entity, else the row keyed `*`;
  - **the guard rows**: with an `actor(…)` precondition, the rows whose key
    starts with `actor(`; without one, the row keyed `public`; joined by U+001F.

  A row the action does not select, the prose of the section and its links are
  never hashed. Rewording the section moves no fingerprint; editing a row moves
  the binding fingerprints of the actions that select it, and only those.
  A rule written only as prose is therefore not hashed at all. The shipped
  `inspire-code-nestjs` seed has one table, the five verbs, with no `*` or
  `* with id` row, no plural row and no guard row: its rules for named
  operations, for plurals and for the guard are prose. With that seed a named
  operation's route hashes no row, no action hashes a plural or guard row, and
  editing any of those three rules moves no fingerprint, so built code keeps the
  old rule. To have them move fingerprints, declare them as rows: `*` and
  `* with id` under `### Routes`, `### Plurals`, and `### Guard`. Adding those
  rows moves, once, the binding fingerprints of every action that selects them.
  A moved fingerprint is not a rebuild: INSPIRE Factory first checks whether the
  test that cites the claim still proves it, and changes code only when it does
  not. When an action's `binding/route` moves, the built screens that call the
  action check their calls to it as well.
  INSPIRE Factory hashed the whole section before; each run re-stamps, before it
  plans and with no agent, the citations of those fingerprints whose selected
  rows did not change.
- **The roles** are the first argument of every `## Preconditions` entry whose
  head word is `actor`, deduplicated and sorted bytewise.
- **The guard owner** is the one action that builds the guard code, which every
  guarded action applies to its route. An action is **guarded** when its guard is
  not public, which today means an `actor(…)` precondition. The binding profile
  names the owner once, on a
  `**Guard owner:**` line in `## Bindings`, by its action id in backticks (`::` reads
  as `.`; a line inside a fenced block is an example, not a declaration). Every
  guarded action requires the owner with one ordering edge, so the planner builds
  it after the owner and its agent applies the guard the owner built. A public
  action, and any other kind of unit, gains no edge. The owner is an action: a
  bundle, a process or a screen requires the actions it exposes or calls, so as the
  owner it would wait on the guarded actions that wait on it. The owner reaches what the
  guard reads (the session, the API key, the users, their memberships) through its
  own contract, typically as an internal action that resolves the caller and their
  roles. The planner orders by every ordering edge, direct or not, so those units
  are built before the owner and therefore before every guarded action, but only
  when the owner's own edges reach them: the entities it touches and the actions
  its `requires:` lists. An owner with no such edge orders nothing, and the guarded
  actions start before what their guard reads, as if no owner were named. The line
  is never hashed into a binding claim: a binding claim hashes what its test sends and
  checks, and the guard test sends the same request whoever builds the guard.
  Adding, changing or removing the line moves no fingerprint; it changes only the
  order of the next plan, so an owner that is already realized is not built again
  and never builds a guard it did not build before. Unless the guard code already
  exists, name an accepted action that is not yet realized, or re-emanate it. With no line, a
  guarded action requires what it required before. A line that names nothing, no
  unit of the knowledge base, a unit that is not an action, or a guarded action
  (which would wait on itself or on another guarded action), and two such lines,
  each refuse every guarded action with `DR-B2`. An owner whose `requires:` reaches a
  guarded action, directly or through other actions, closes a cycle, which the
  planner refuses with `PR-11`. `guard-owner.sh` reports all of these before a run,
  and warns when some action is guarded and the profile names no owner, or when
  neither the owner nor any action it requires touches an entity.
- **The input names** feed the route: whether the action takes the entity's
  identifier decides its path.

The claims are `test` claims. One is satisfied only by a test that sends a
request to the application assembled the way production assembles it — never by
a controller or service the test constructs by hand.

## Refusal

An old shape is a **derivation error**, never a silently-empty section (design
D7). On exit `4` stdout carries every class found, not the first, and no
`claims` key at all — a refused unit makes no claims:

```json
{ "schema": "inspire.derived-contract/1",
  "unit": { … },
  "refused": [ { "class", "target", "message", "remedy" } … ] }
```

`remedy` names the owning skill's touch command — `/inspire-domain update {id}`,
`/inspire-screens update {id}`, or `/inspire-screens extract {kind} {id}` for a
catalog entry, `/inspire-face` for a bundle, `/inspire-process` for a process,
`/inspire-store update {face}` for a store. Nothing machine-edits the knowledge base: naming an invariant is
judgment, and judgment happens inside the touch interview.

**Derive refuses on every `OS-E*`, `OS-A*` and `OS-X*` class regardless of the
severity review reported it at.** The 0.9 grace that keeps the five presence
classes at warning exists so an upgraded vault is not red everywhere — 0.8.0
shipped without those classes, so that is every vault there is; the strictness
lives here instead. `W-1` is never a refusal — recognising a
constraint word inside prose is a heuristic, and a heuristic does not get to
block anything.

### How the classes are checked

Each `OS-*` class has exactly one implementation: the review rule that owns it.
Derive **runs those rules** over the unit's own directory and reads their JSON
findings back, filtered to the artifacts this derivation must read. There is no
second copy of a check to drift. The rules consulted, and nothing else:

| kind | rules |
|---|---|
| `entity` · `action` | `keys-present` · `constraints-mechanics` · `head-referents` · `sections-present` |
| `screen` | `screen-coherence` · `sections-present` · `store-coherence` |
| `bundle` | `spec-identity` |
| `process` | `process-shape` |
| `store` | `store-coherence` · `spec-identity` |
| `layout` carrying `## LAY8: Bindings` | `screen-coherence` · `store-coherence` |
| `component` · `pattern` · any other `layout` | none |

Nothing a consulted rule reports against the unit is ignored. A message carrying
an `OS-*` prefix is filed under that class; the rest map to the `DR-*` ids below;
anything neither is filed under `DR-U1` rather than dropped.

**The catalog kinds consult none, and that is a fact about the rules rather than
a relaxation.** No review rule owns a catalog entry's own shape:
`screen-coherence` reaches a pattern only through an adopting screen, so a
pattern-scoped run finds no screen to reach it from and a consulted rule would
report nothing at all — silence that would read as a clean entry. The `DR-C*`
classes below are therefore the whole of the strictness for these three kinds,
not half of it. A shell is the exception, and only for its `## LAY8: Bindings`:
both rules read a layout that carries one, so its bindings are checked like a
screen's while its geometry stays `DR-C*`'s.

### `DR-*` — the classes derive names itself

`DR-T*`, `DR-R*`, `DR-B*`, `DR-C*`, `DR-N*` and `DR-P*` are derive-only: no rule owns them, because they
are questions only a reader that has to *render* the unit needs answered — and
for `DR-C*`, because no rule owns a catalog entry's shape at all. `DR-S*`,
`DR-K*` and `DR-D1` are shapes the screen, store and section rules already report
and no catalogue had numbered; derive numbers them so a golden fixture, a finding and
this table name the same thing.

| id | shape | remedy |
|---|---|---|
| `DR-T1` | a `Type` cell names a semantic type in neither the universal vocabulary nor `00_bootstrap/semantic-types.md` | touch the artifact |
| `DR-T2` | a `Type` cell that must declare a type declares none | touch the artifact |
| `DR-T3` | a project semantic type declares no universal base type | declare a `Base type` in `00_bootstrap/semantic-types.md` |
| `DR-B1` | more than one profile in the stack is `layer: backend` and declares `## Bindings`, so no single rule renders the action's route | declare one backend profile with `## Bindings` in `00_bootstrap/stack.md` |
| `DR-B2` | the binding profile's `**Guard owner:**` line names nothing, a unit the knowledge base does not have, a unit that is not an action, or a guarded action, or `## Bindings` has two such lines; reported against each guarded action | name on `**Guard owner:**` one action of the knowledge base that is not a guarded action |
| `DR-R1` | an action's `## Entities` names an entity with no document on disk | touch the artifact |
| `DR-R2` | a screen binding names an action id that resolves to no descriptor | touch the screen |
| `DR-R3` | a transition target — a `### Navigation` row, or a `→ [{screen-id}](…)` dispatch outcome — resolves to no screen id | touch the screen |
| `DR-R4` | a `**Pattern:**`, `**Layout:**` or `**Components:**` link resolves to no catalog entry | touch the screen |
| `DR-S1` | the screen identity block is absent or incomplete — the pre-0.9 screen | touch the screen |
| `DR-S2` | the identity contradicts itself or the vault: lifecycle enum, an id not shaped `{face}.{slug}` or naming a face no `*.face.md` declares, `superseded_by`, a duplicate id, a route collision | touch the screen |
| `DR-S3` | a route authored into the H1 | touch the screen |
| `DR-S4` | a required screen part absent or empty — the H1, `**Features:**`, `## Purpose`, `## Bindings` | touch the screen |
| `DR-S5` | `## Instantiation`, retired, still present | touch the screen |
| `DR-S6` | a bindings subsection outside the closed set, or rows under none | touch the screen |
| `DR-S7` | a binding row with no key, or a key used twice in one subsection | touch the screen |
| `DR-S8` | a dispatch outcome outside the three declared forms, route-shaped included | touch the screen |
| `DR-S9` | a navigation target that is not a linked screen id | touch the screen |
| `DR-S10` | a state whose `When` anchors nothing declared | touch the screen |
| `DR-S11` | the pattern join: a required region finds no binding of a kind it accepts | touch the screen |
| `DR-S12` | a `stable` screen declaring a `to-extract` component | touch the screen |
| `DR-S13` | a parameter whose `In` is neither `path` nor `query`, whose `Required` is neither `yes` nor `no`, or a `path` one that is not required | touch the screen |
| `DR-S14` | a `param \`{key}\`` naming a parameter the screen — or, for a transition, its target — does not declare | touch the screen |
| `DR-C1` | a catalog entry's `**State:**` is absent, or outside the closed pair `implemented` \| `to-extract` — so its lifecycle is unstated and no run can place it | touch the entry |
| `DR-C2` | a component entry declares no `## API / Slots` props table, or one with no rows: its props are the whole of what it owns | touch the entry |
| `DR-C3` | a pattern entry declares no `## Regions` table, or one with no rows: it has no holes to inject and nothing to join a screen against | touch the entry |
| `DR-C4` | a keyed row in a catalog table carries no key — for a layout, either of its two key cells is empty — or repeats one already taken in that table; a layout's `## Breakpoints` rows may share one, and make one claim | touch the entry |
| `DR-C5` | a region's `Fill` or `Accepts` value falls outside the closed vocabularies `screen-coherence.sh` reads for the join | touch the entry |
| `DR-C6` | a layout entry declares no `## Geometry` table, or one with no rows: its measurements are the whole of what it owns | touch the entry |
| `DR-N1` | a bundle declares no `package`, so its mount claim names no application | touch the bundle |
| `DR-N2` | a bundle's `## Actions` entry resolves to no module or action, or the bundle names no action at all | touch the bundle |
| `DR-N3` | a bundle's file name declares no type, a type outside `api` · `cli` · `sdk` · `library`, or an id that is a type word. INSPIRE Factory refuses the run and names the bundle, because no action's binding claims can be decided while one bundle's type is unknown | `/inspire-face type` |
| `DR-N4` | the project has a binding profile and no `api` bundle, so every action would be private. INSPIRE Factory refuses the run | `/inspire-face type` |
| `DR-N5` | a `cli` bundle's `## Actions` entry names no command after its link | `/inspire-face type` |
| `DR-N6` | a `cli` bundle lists a whole module, so its actions have no command each | `/inspire-face type` |
| `DR-N7` | a `cli` bundle uses one command for two entries | touch the bundle |
| `DR-N8` | a `cli` bundle lists an action with an `actor(…)` precondition: a command runs with no caller | touch the bundle, or the action |
| `DR-P1` | a process's `## Trigger` is absent or empty | touch the process |
| `DR-P2` | a `## Before` or `## After` entry links no action, or links one already linked in that section | touch the process |
| `DR-P3` | a process's `## Runs` is neither `once per tab` nor `once per device`, or a process that is not scoped to a face has one | touch the process |
| `DR-K1` | a store's file name names no face a `*.face.md` declares, or two stores share a face | touch the store |
| `DR-K2` | a store row with no key or a key used twice; a `Load`, `Persist`, `Class` or outcome outside its closed vocabulary; an `on change of` naming no key of the store, or a chain of them that loops | touch the store |
| `DR-K3` | a store read or write names a key the face's store does not declare, or a `refresh` a client key, or a `Then` a server key | touch the screen or the shell |
| `DR-K4` | a shell that binds data serves no single face | touch the shell |
| `DR-D1` | a mandatory body section of a domain artifact is absent or empty | touch the artifact |
| `DR-D3` | an entity's datastore cannot be resolved: `stack.md` declares two or more `datastores:` and no `default_datastore:` and the entity names none; its `datastore:` names one `datastores:` does not declare, or `stack.md` declares no `datastores:`; the `default_datastore:` it falls to is not declared; or the stack id its datastore maps to is not in `profiles:`, or no stack skill with that `stack:` has a `## Persistence` section | `/inspire-domain update {id}` for the entity's field; `/inspire-bootstrap` for `stack.md` |
| `DR-D4` | an embedded entity's placement contradicts itself: `embedded_in:` names no entity document, or the entity itself; the parent is itself embedded; its `datastore:` names a datastore other than its parent's; or a field other than `id` carries `unique` or `immutable` | `/inspire-domain update {id}` |
| `DR-D2` | an entity document's sections sit outside the canonical order (the action shape carries `OS-A10`; the entity one carries no class id of its own) | touch the artifact |
| `DR-U1` | a consulted rule reported a shape this table has no id for | read the message; then give the shape an id here |

`DR-U1` is the catch-all, and it refuses like every other class. A finding derive
cannot name is still a finding: a strict parser that dropped what it did not
recognise would be exactly the silent-green trap the strictness exists to close.

## Consumers

INSPIRE Factory's planner aggregates the stdout objects — it must never parse
stderr — and turns refusals into readiness findings grouped by owning skill. Its
gate reads `claims` and matches them against citing tests, and the unit's agent
reads everything else. All of them read this file for what a field means.
