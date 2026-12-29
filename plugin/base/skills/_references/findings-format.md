# Findings format (shared reference)

Conversational skills that report SDD-layer issues — `/inspire-domain review`, `/inspire-module scan`, `/inspire-feature scan`, source/show traces — use a single rendering format so operators can read every report the same way.

## Underlying machine format

Bash rule scripts under `.inspire/bin/*.sh` emit findings as **JSON Lines on stderr**, one finding per line:

```json
{"severity":"error","rule":"entity-coherence","target":"auth::user","message":"field-conflict: auth::user.id has differing types across actions: uuid/integer"}
```

Fields:

- `severity` — `error` | `warning` | `info`
- `rule` — short identifier. The quality gate (D24) emits findings under: `lifecycle-valid`, `requires-resolves`, `superseded-by-resolves`, `acyclic-deps`, `component-deps`, `sections-present`, `no-todos`, `action-fields-in-entity`, `entity-coherence`, `entity-datastore`, `guard-owner`, `stable-blockers`, `touched-entity-lifecycle`, `screen-coherence`, `screen-presentation`, `design-system-coherence`, `field-coverage`, `type-cells`, `rationale-link`, `links-resolve`, `derive-refusals`, `action-reachable`, `keys-present`, `constraints-mechanics`, `prose-style`.
- `target` — path or id the finding applies to (a file path or a `module::entity[::action]` id)
- `message` — human-readable description prefixed with the finding *type* (e.g. `field-conflict:`, `self-loop detected:`)

## Operator-facing rendering

When skills surface findings in conversation, render each one as a markdown sub-section. One sub-section per finding — never a wall of JSON, never a flat bullet list when there's more than one.

```markdown
### error · entity-coherence — auth::user

**Issue.** field-conflict: `auth::user.id` has differing types across actions (`uuid` in `auth::user::create`, `integer` in `auth::user::read`).

**Suggested follow-up.** Reconcile the type. Either rewrite the read action to expect `uuid`, or change create to write `integer`. Re-run `/inspire-domain review auth::user` after.
```

Three required slots:

1. **Heading** — `### {severity} · {rule} — {target}`
2. **Issue** — the message, lightly humanized (link ids to their files where helpful)
3. **Suggested follow-up** — what action to take. If the rule's catalog entry doesn't supply one, ask the operator.

## Finding type catalog (closed set)

The set of finding types is closed — every rule emits one of these. If a rule needs a new type, add it here first.

### Mechanical-blocker errors (always)

| Type | Rule | Meaning |
|---|---|---|
| `missing required frontmatter field: lifecycle` | lifecycle-valid | Frontmatter has no `lifecycle:` key. |
| `invalid lifecycle value` | lifecycle-valid | `lifecycle:` set but value is not one of `draft / accepted / stable / superseded`. |
| `requires target does not resolve` | requires-resolves | A `requires:` entry points to an id not present in the SDD tree. |
| `superseded_by target does not resolve` | superseded-by-resolves | `superseded_by:` is set but the pointed id is not present in the SDD tree. |
| `self-loop detected` | acyclic-deps | Action's `requires` list contains its own id. |
| `cycle in requires graph` | acyclic-deps | Action participates in a multi-node cycle in the action→action graph. |
| `circle of components` | component-deps | Component entries whose `**Components:**` and `**Deferred components:**` links leave no build order. The message names every entry of the circle in order and the line of each link on it. |
| `component link names no component entry` | component-deps | A link on `**Components:**` or `**Deferred components:**` names a file that is not a `*.component.md` entry. |

### Coherence-blocker errors (from draft+)

| Type | Rule | Meaning |
|---|---|---|
| `missing required section(s)` | sections-present | One or more mandatory `## Section` headers absent from the body. Error on entities and actions; every other artifact type emits the warning variants below. `## Touched by` counts as present when the header is there — consolidation owns its body, so an empty one is not a finding. |
| `empty section(s)` | sections-present | Section header present but body has no non-blank content. Error on entities and actions; warning elsewhere. |
| `body contains TODO marker` / `FIXME` / `XXX` / `HACK` | no-todos | Outstanding-work marker in body. Move to `inspire_kb/99_tracker/tickets/`. |
| `the entity document's '## Fields' table does not declare it` | action-fields-in-entity | Action touches a field the entity doc has not declared. |
| `no entity document found at expected path` | action-fields-in-entity | Action touches an entity id but no `{entity}.entity.md` carries that id. |
| `field-conflict` | entity-coherence | Same field on same entity declared with differing types across actions. |
| `field-unsourced` | entity-coherence | Field has at least one `Touch=read` declaration but no `Touch=written` declaration. |
| `datastore-missing` | entity-datastore | `stack.md` declares two or more datastores and no `default_datastore:`, and the entity names none with `datastore:`. |
| `datastore-undeclared` | entity-datastore | The entity's `datastore:` names a datastore `stack.md` does not declare. |
| `datastore-default-undeclared` | entity-datastore | The entity names no datastore and `default_datastore:` is not in `datastores:`, or `stack.md` sets a default with no `datastores:`. |
| `embedded-parent-missing` | entity-datastore | The entity's `embedded_in:` names no entity document, or the entity itself. |
| `embedded-chain` | entity-datastore | The entity's `embedded_in:` names an entity that is itself embedded. |
| `embedded-datastore` | entity-datastore | An embedded entity's `datastore:` names a datastore other than its parent's. |
| `embedded-constraint` | entity-datastore | A field of an embedded entity other than `id` carries `unique` or `immutable`, which no store enforces on one element of an array. |
| `guard-owner-unknown` | guard-owner | The binding profile's `**Guard owner:**` line names nothing, or a unit the knowledge base does not have. INSPIRE Factory refuses every guarded action (`DR-B2`). |
| `guard-owner-not-action` | guard-owner | The binding profile's `**Guard owner:**` line names a unit that is not an action. A bundle, process or screen requires the actions it exposes or calls, so as the owner it would wait on the guarded actions. INSPIRE Factory refuses every guarded action (`DR-B2`). |
| `guard-owner-guarded` | guard-owner | The binding profile's `**Guard owner:**` line names an action with an `actor(…)` precondition, which would be planned after itself. INSPIRE Factory refuses every guarded action (`DR-B2`). |
| `guard-owner-repeated` | guard-owner | The binding profile's `## Bindings` has more than one `**Guard owner:**` line. One action builds the guard. |
| `guard-owner-cycle` | guard-owner | The owner's `requires:`, directly or through other actions, reaches an action with an `actor(…)` precondition, which waits on the owner. INSPIRE Factory refuses the plan (`PR-11`). |
| `datastore-unserved` | entity-datastore | The entity's datastore maps to a stack id `profiles:` does not list, or no stack skill with that `stack:` has a `## Persistence` section. |
| `requires target not found` | stable-blockers | A `requires` entry points to an id not present in the SDD tree. |
| `stable action requires X which is at lifecycle: Y` | stable-blockers | A stable action lists a non-stable target in `requires`. |
| `{accepted\|stable} action touches entity X which is at lifecycle: Y` | touched-entity-lifecycle | An accepted or stable action touches an entity below `accepted`. |

### Lifecycle-progressive (draft → warning, accepted / stable → error, superseded → warning)

| Type | Rule | Meaning |
|---|---|---|
| `OS-A10: {kind} section order` (action descriptors; entity documents keep the unprefixed form) | sections-present | The known `## Section` headers of an action descriptor or entity document appear in a different relative order than its format spec fixes. Extra and optional sections skip cleanly — only the canonical ones are ordered. Entities and actions only. |
| `field-uncovered` | field-coverage | Entity Fields row declared but no action touches the field. |
| `type-empty` | type-cells | A Type cell is empty, `-` or `—`. |
| `type-alias` | type-cells | A Type cell names a rejected alias (`int`, `bool`, `text`, `varchar(N)`, `numeric(p,s)`); the message names the type to use. |
| `type-unknown` | type-cells | A Type cell names a type that is neither universal nor a row of `00_bootstrap/semantic-types.md`. |
| `type-no-base` | type-cells | A Type cell names a project type whose `Base type` is empty or not universal. |
| `type-record-misplaced` | type-cells | A `record` or `list<record>` types an entity's `## Fields` row or an `## Entities` touch row; records are declared only in an action's `## Inputs` and `## Outputs`. |
| `type-record-rows` | type-cells | A nested row sits under a row typed with a new type that holds no record (`codes[].x` under `list<uuid>`), or a `record` / `list<record>` row has no row under it. |
| `has no link in '## Rationale'` / `## Purpose` or `## Behavior` | rationale-link | No back-source link in the rationale-bearing section(s). |
| `link does not resolve` | links-resolve | A Markdown link in a KB file (any `.md` but a template or a file under `_migration/`) has a path that, joined to the linking file's directory, names no file and no directory; a path that starts with `/` joins the repository root. Screen files are checked alongside entities and actions, so a dangling navigation target is reported here. Fix it by correcting the path or by creating the target first ([kb-links.md](kb-links.md)). |
| `wikilink [[…]]` | links-resolve | A wikilink in a KB file. It is an error at every lifecycle; `/inspire:migrate` converts it, or settles it: a draft of the artifact it names, or its text. |
| `OS-E*` · `OS-A*` · `OS-X*` · `DR-*` | derive-refusals | The deriver refuses the unit on that class, so INSPIRE Factory would refuse it before a run. The message is `{class}: {what is wrong} — remedy: {what to do}`; the classes are catalogued in [`keyed-heads.md`](keyed-heads.md) and [`derived-contract.md`](derived-contract.md). Error on a unit at `accepted` or `stable`, warning on any other. |

### Standalone warnings

| Type | Rule | Meaning |
|---|---|---|
| `component used without an edge` | component-deps | A catalog component named in a component's `## CMP1: Structure`, in backticks or by a link, is on neither its `**Components:**` nor its `**Deferred components:**` line. A heuristic, since a name there is not always a use, so a flat warning forever. |
| `component lists itself` · `component listed on both lines` | component-deps | A component's own entry on one of its lines, which adds no edge, or one component on both lines, which is built first, as `**Components:**` says. |
| `guard-owner-missing` | guard-owner | Some action in scope has an `actor(…)` precondition, and the binding profile's `## Bindings` has no `**Guard owner:**` line, so the guarded actions are planned without the action that builds their guard. Reported once, against the profile. |
| `guard-owner-orders-nothing` | guard-owner | Neither the owner nor any action its `requires:` reaches touches an entity, so nothing the guard reads is built before the guarded actions. |
| `field-orphan-write` | entity-coherence | Field has at least one `Touch=written` declaration but no `Touch=read` declaration. Writing for no-one. |
| `action-unreachable` | action-reachable | Nothing calls the action: no bundle lists it, no screen, shell, store, process or guard uses it, and no reachable action `requires:` it. A private action that something calls is not reported. The action may still be live, with a caller the KB does not declare. If something runs it, declare that: bind it in its screen, list a command in a `cli` bundle, or give queued, scheduled or start-up work a process that requires it. Delete the action only if nothing runs it. While its callers are still to be written, the warning waits on them. |
| `type-record-legacy` | type-cells | A nested-row shape written before `list<record>` and `record` existed: rows under a row of any other type (`json`, a project type, a scalar), a dotted row with no parent row, a row named `x[]`, or a dotted name in an entity's `## Fields`. The message names the type or row to use. A flat warning at every lifecycle, so a project that wrote these goes no redder on upgrade. |
| `reference-crosses-datastore` | entity-datastore | A `references(…)` names an entity in another datastore. No foreign key spans two engines, so the application keeps the reference. |
| `embedded-reference` | entity-datastore | A `references(…)` points into or out of an embedded entity. No foreign key reaches an element of an array, so the application keeps the reference. |
| `OS-F1` · `OS-F2` · `OS-F3` · `OS-F4` | keys-present | A keyed section of a use-case file is unkeyed or wrong: a `## Main flow` step with no `B{n}`, keyed and unkeyed steps mixed, a `## Preconditions` / `## Postconditions` holding neither a declared-none body nor keyed entries, a key used twice. |
| `W-1` | constraints-mechanics | A constraint word still narrated in a `Notes` or `Description` **cell** after the constraint moved to a `Constraints:` line. Table cells only; per-field H3 prose is where a constraint's meaning belongs and is never scanned. A heuristic, so a flat warning forever. |
| `use-case file missing required section(s)` / `has empty section(s)` | sections-present | A `*.feature.md` use-case file is missing one of `## Actor` · `## Preconditions` · `## Main flow` · `## Alternative flows` · `## Error flows` · `## Postconditions` · `## Acceptance criteria`, or has one with no body. |
| `OS-F5: AC-id format` | sections-present | A top-level bullet inside `## Acceptance criteria` is not of the form `- [ ] AC-N: …`. Indented sub-bullets and wrapped continuation lines are not criteria and are not checked. |
| `AC-id duplicate` | sections-present | One `AC-N` id is used by two criteria in the same use-case file. Gaps in the numbering are never a finding: ids are stable, never renumbered and never reused. Numbers compare as written, so `AC-01` and `AC-1` are two distinct ids rather than a duplicate. |
| `ADR is in the single-file shape` | sections-present | A `*.adr.md` has no `**Rationale:**` line and no `*.adr.rationale.md` beside it: it predates the decision/rationale pair. `/inspire-adr migrate` splits it. Its five sections are still checked, as the next row describes. |
| `ADR missing required section(s)` / `has empty section(s)` | sections-present | A single-file ADR is missing one of `## Context` · `## Decision` · `## Consequences` · `## Alternatives considered` · `## Related ADRs`, or has one with no body. |
| `ADR decision missing required section(s)` / `ADR rationale missing required section(s)` (or `has empty section(s)`) | sections-present | A decision lacks `## Decision`, or a rationale lacks one of `## Context` · `## Consequences` · `## Alternatives considered` · `## Related ADRs`. |
| `ADR decision carries rationale section(s)` / `ADR rationale carries the decision` | sections-present | A section sits in the wrong file of the pair. Move it; the message names where. |
| `ADR decision names a rationale that does not exist` / `ADR decision does not link its rationale` / `ADR rationale has no decision beside it` | sections-present | The pair is broken: the `**Rationale:**` line and the `*.adr.rationale.md` file must exist together, and a rationale always has its decision. |
| `ADR missing required subsection` | sections-present | `### Breaking changes` is nowhere in the ADR. Presence-only: an ADR that breaks nothing still says so. |
| `ADR subsection … is present but not under …` | sections-present | `### Breaking changes` exists but sits under some other `## Section`, where it answers a different question. Distinct from the type above so the operator is told to move a heading rather than write one. |
| `layout header line …: is not one the layout format defines, and nothing reads it` | sections-present | Warning. A `**Label:**` line between a `*.layout.md`'s H1 and its first `##` whose label `header-lines.tsv` does not list for `layout`. Nothing reads it. Rewrite it as prose, move it into a section, or delete it. A layout carries no `lifecycle:`, so it never ramps. |
| `layout header line …: … looks like …: misspelt` | sections-present | **Error.** The same, when the label is within two edits of a listed one, case aside, that the header lacks: a misspelling, and the line it meant is missing. Fix the label, or add the missing line. Blocks the pre-PR hook. The message names the label, never a line number. |
| `pattern entry declares no '## Regions' table` | screen-coherence | A pattern entry some screen names carries no `## Regions`, so the screen-to-layout join cannot be checked at all. |
| `pattern region value outside the closed vocabulary` | screen-coherence | A `## Regions` row's `Fill` is outside `required` / `optional`, or its `Accepts` names something outside `data` · `dispatch` · `nav` · `static`. The join ignores a token it does not know, so an unrecognized `Accepts` buys the region silence rather than a check. The message names every offending value. |

The last two are reported on the **pattern** file — that is the file to change,
and an adopting screen did nothing wrong — and once per pattern however many
screens adopt it. A pattern entry carries no `lifecycle:`, so neither ramps.

### Screens (draft → warning, accepted / stable → error, superseded → warning)

Screen files carry `lifecycle:`, so their shape and coherence findings ramp with
it. A screen with no frontmatter at all reads as `draft`: warnings only.

| Type | Rule | Meaning |
|---|---|---|
| `screen file missing required part(s)` / `has empty section(s)` | sections-present | A `*.screen.md` file is missing its H1 title, its `**Features:**` line, `## Purpose` or `## Bindings`, or carries one of those two sections with nothing under it. `**Pattern:**`, `**Components:**`, `## Module-specific deviations`, `## Current prototype` and `## Notes` are optional and never flagged. |
| `screen file carries a retired section` | sections-present | `## Instantiation` is still there. Its declarations belong in keyed `## Bindings` rows — see [inspire-screens/references/format-screen.md](../inspire-screens/references/format-screen.md) § Old shape → new shape. |
| `screen missing frontmatter field` | screen-coherence | One of `id` · `module` · `screen` · `lifecycle` is absent. On a file with no frontmatter at all this is the whole old-shape story, reported once per missing field. |
| `invalid screen lifecycle value` | screen-coherence | `lifecycle:` is set but is not one of `draft / accepted / stable / superseded`. |
| `screen id shape` | screen-coherence | `id` is not `{face}.{slug}`: two segments, the face and the screen's slug. |
| `screen id names face …, which no face declares` | screen-coherence | The first segment of the id names a face no `{face}.face.md` declares. Create the face with `/inspire-face add`, or fix the id. |
| `screen carries an authored route` | screen-coherence | The H1 holds a path-shaped code span. Routes derive from `module:` + `screen:`, so a written one is a second source of truth. Heuristic, and a **flat warning** at every state. |
| `screen superseded without superseded_by` / `superseded_by target does not resolve` | screen-coherence | A `superseded` screen must point at the screen id that replaced it, and that id must exist. |
| `unknown bindings subsection` | screen-coherence | An H3 under `## Bindings` outside the closed set `Data` · `Dispatches` · `Navigation` · `States`. |
| `binding row has no key` | screen-coherence | A binding table row whose first cell is empty. Every declaration is keyed. |
| `duplicate binding key` | screen-coherence | One key used twice in the same subsection. Keys are screen-local and unique per subsection; a second dispatch of the same action needs its own key. |
| `unresolved outcome` | screen-coherence | A dispatch's `On success` / `On error` is not one of `→ [{screen-id}]({path})`, `state \`{key}\``, or `refresh \`{key}\`` — or names a state/data key the screen does not declare. |
| `navigation target is not a screen id` / `navigation target is route-shaped` / `navigate outcome is route-shaped` | screen-coherence | A `### Navigation` target, or a dispatch outcome that navigates, is not a linked screen id — or is a link whose target is a route (`[users](/users/:id)`). A screen id carries no slash, so a route in a link satisfies the form and none of the meaning. The rule reads the FORM only; whether the file exists is `links-resolve`'s question. |
| `state not anchored` | screen-coherence | A state's `When` references no declared data key, no dispatch key and no deviation. A free-floating state has nothing to observe. The reference anchors only through backticks: `` `main` returns zero rows `` anchors, the same words unbackticked do not. |
| `pattern join` | screen-coherence | The named pattern has a required region accepting `data`, `dispatch` or `nav`, and the screen declares no binding of that kind — a `list` layout with no data binding. |
| `stable screen declares a to-extract component` | screen-coherence | Error at `stable` only, exempt elsewhere: a component still to extract is a promise, not a dependency. |

Two screen findings never ramp, because both need declared frontmatter on both
sides and neither can fire on a pre-0.9 file — they are **errors at every state**:

| Type | Rule | Meaning |
|---|---|---|
| `duplicate screen id` | screen-coherence | Two screen files declare the same `id`. Ids are unique KB-wide; within a face, the newcomer takes another slug. |
| `route collision` | screen-coherence | Two screens in the same face declare the same `module:` + `screen:`, so they derive the same route in one shell. |

### Faces, bundles and processes

| Type | Rule | Meaning |
|---|---|---|
| `id … starts with '_'` / `file name … starts with '_'` | spec-identity | **Error.** A leading `_` is reserved for INSPIRE structure and navigation. Rename the artifact. |
| `duplicate {type} id …` | spec-identity | **Error.** Two artifacts of one type share an id within the scope that type is unique in: the project, or the module for a feature. |
| `frontmatter says this is a …, its extension says …` | spec-identity | **Error.** The frontmatter `type:` and the typed extension disagree. |
| `shell … is also the shell of …` | spec-identity | **Error.** Two faces share a shell, so their routes would collide. |
| `face uses bundle …, which no {bundle}.{type}.bundle.md declares` | spec-identity | **Error.** A face's `bundles:` names a bundle with no file. Create it from [bundle.template.md](../inspire-face/templates/bundle.template.md) in draft (`/inspire-face add bundle`). |
| `bundle declares no package:` | spec-identity | Warning. The package that exposes the bundle's actions is recorded nowhere, so the Factory cannot plan its mount test. |
| `bundle declares no type` / `bundle file names type … and no id` | spec-identity | **Error.** A bundle's file is `{id}.{type}.bundle.md` and has no default type. The INSPIRE Factory refuses the run and names the bundle (`DR-N3`). Run `/inspire-face type`. |
| `bundle type … is not one of` / `bundle declares no id:` / `bundle id … is a type word` / `bundle id … differs from the id its file name gives` | spec-identity | **Error.** The type is outside `api` · `cli` · `sdk` · `library`, `id:` is missing (the INSPIRE Factory would read the type as part of the id), the id would be read as a type, or `id:` and the file name disagree. Run `/inspire-face type`. |
| `cli bundle entry … names no command` / `cli bundle lists the whole module …` | spec-identity | **Error.** Each entry of a `cli` bundle links one action and names its command after the link. The INSPIRE Factory refuses the run (`DR-N5`, `DR-N6`). Run `/inspire-face type`, which asks for each command. |
| `cli bundle uses the command … twice` / `cli bundle lists …, which has an actor(…) precondition` | spec-identity | **Error.** A command belongs to one action, and a command runs with no caller. The INSPIRE Factory refuses the run (`DR-N7`, `DR-N8`). Touch the bundle, or drop the action's `actor(…)` precondition. |
| `the backend renders binding claims, and no {id}.api.bundle.md …` | spec-identity | **Error.** Only an action an `api` bundle lists gets a route, so every action would be private. The INSPIRE Factory refuses the run (`DR-N4`). Run `/inspire-face type`, which offers one `api` bundle per module. |
| `binds action …, which no bundle of face … exposes` | face-exposure | A screen binds an action outside its face's bundles. Lifecycle-progressive by the screen's `lifecycle:`. |
| `face … lists no bundles: while its screens bind actions` | face-exposure | Warning, once on the face: the exposure is undeclared, not wrong. |
| `process carries no id:` / `process id … is not {scope}.{process}` | process-shape | The id is two segments: a scope (`global`, a module or a face) and the process slug. Lifecycle-progressive. |
| `process has no trigger` / `process runs no action` | process-shape | `## Trigger` is empty, or `## Requires` links no action. Lifecycle-progressive. |
| `process affects …, which none of its required actions touches` | process-shape | An `## Affects` entity is reached by no `## Requires` action. Lifecycle-progressive. |
| `loads …, which no bundle of face … exposes` | face-exposure | A store's server key loads through an action outside its face's bundles. Lifecycle-progressive by the store's `lifecycle:`. |
| `store names face …, which no face declares` | store-coherence | The store's file name is not `{face}.store.md` for a face that exists. Lifecycle-progressive. |
| `server key …` / `client key …` / `error class …` / `duplicate store key` | store-coherence | A store row breaks its table's shape or closed vocabulary (adr-face-store D2–D4). Lifecycle-progressive by the store's `lifecycle:`. |
| `… reads / sets / refreshes store key …` | store-coherence | A screen or shell names a store key its face's store does not declare, or the wrong kind of key. Lifecycle-progressive by the reader's lifecycle. |
| `shell binds data for several faces` | store-coherence | A layout with `## Bindings` lists no single face in `faces:`. Give each face its own shell layout. |
| `store key … has no reader` | store-coherence | Warning. Nothing reads the key and no key loads on its change. |

### Test cases (by the cases file's `status:`: draft → warning, reviewed → error)

| Type | Rule | Meaning |
|---|---|---|
| `feature: is …, and the file sits beside …` | cases-match-criteria | **Error.** The cases file names another feature in its header, or none. |
| `status: is …` | cases-match-criteria | **Error.** The status is neither `draft` nor `reviewed`. |
| `… sits beside no ….feature.md` | cases-match-criteria | **Error.** A cases file whose feature was renamed or deleted. |
| `the cases of … are reviewed and carry no ac_sha256` | cases-match-criteria | **Error.** Without the hash, nothing tells whether the criteria changed after the review. The message prints the hash of today. |
| `the acceptance criteria of … changed after its test cases were reviewed` | cases-match-criteria | `ac_sha256` is not the hash of the criteria of today. A person reviews the cases again, then sets the hash the message prints. |
| `criterion … has no test case` | cases-match-criteria | A criterion of the feature is named by no row of the Cases table. |
| `… names …, which the feature does not have` / `… names no criterion` | cases-match-criteria | A case points at a criterion that is gone, or at none. |
| `… has level …` | cases-match-criteria | The Level cell is outside `SDD_CASE_LEVELS` (default `api browser`). |
| `case id … appears twice` / `row … of the Cases table has no case id` | cases-match-criteria | A case id names one case: a test and a validator name the case by it. |
| `## Cases of … has no table with the columns AC, Case and Level` | cases-match-criteria | The Cases table is missing, or its heading or one of the three headers is translated: they are written as the template has them in every output language. |

### Presentation and design system (warning at every state)

Neither rule mints or reads a claim, and derive consults neither, so every type below is
a flat warning — except a malformed token file, which is an error because it is machine
input.

| Type | Rule | Meaning |
|---|---|---|
| `design system carries no '## …' section` | design-system-coherence | `## Supported viewports`, `## Icons` or `## Reference` is absent from `design-system.md`. |
| `no design-system.tokens.json beside the design system` | design-system-coherence | The design system cites values with no token file to hold them. |
| `token … has no $type` / `outside the closed list` / `is not a … value` / `aliases …` / `token name … carries` | design-system-coherence | **Error.** The token file breaks the W3C Design Tokens shape: a type missing or unknown, a value not of its type, an alias naming nothing or looping, a name holding `.`, `{` or `}`. |
| `N token(s) generated and decided by nobody yet` | design-system-coherence | Tokens whose `$extensions.inspire.source` is `generated`: a backfill proposed them with no reference to measure. Confirming one drops the marker. |
| `cites token {…}, which design-system.tokens.json does not define` | design-system-coherence | A backticked `` `{token.path}` `` in a screen or design-system file names neither a token nor a group. |
| `screen names pattern … and no '**Layout:**'` | screen-presentation | The structure is named and its frame is not, so its geometry is recorded nowhere. |
| `layout … frames … and this screen names pattern …` | screen-presentation | The layout the screen sits in frames another pattern. |
| `screen declares data and no '## Render' table` | screen-presentation | No row binds a shown value to its field type, component, treatment and alignment. |
| `render table … carries no Narrow column` / `render row … has Narrow …` | screen-presentation | A table's columns say nothing, or something outside the vocabulary, about what happens below the widest range. |
| `render row … draws with component …, which has no components/ entry` | screen-presentation | A component is named and uncatalogued. |
| `layout entry declares no '## Geometry' / '## Breakpoints' table` | screen-presentation | The frame has no measurements, or measurements that hold at one width only. |
| `layout …: row … carries no Source` / `outside the closed vocabulary` | screen-presentation | A geometry or breakpoint row does not say where its value comes from. |
| `layout …: N row(s) decided by nobody yet` | screen-presentation | Rows sourced `generated` or `undecided`, named one by one. Each waits for the operator. |
| `layout entry is implemented with … generated or undecided row(s)` | screen-presentation | A frame nobody decided is not a frame the code stands behind. |
| `names a hover affordance and no touch equivalent` | screen-presentation | Heuristic: the file mentions hover and no tap, touch or long-press path. |

### Style — the mechanical subset of the writing contract

Every one of these carries the rule id `prose-style`. Each names its contract
rule, the section it was found in and the line, so the message is enough to act
on without re-running anything. Only R4 ramps with the object's lifecycle on
entities and actions, and it is a warning everywhere else; every other rule is a warning
at every lifecycle and on every artifact type, so nothing here gates a commit on style. R1, R3, R4, R6 and R7 read the
line with its `` `code spans` `` blanked out — a token quoted as a token is not a
claim about the system — while R2 keeps them, because a code span is still a
word the reader reads.

Render R2 and R5 as an invitation to re-read the sentence rather than as a defect
to fix — they measure length, which the contract treats as a place to look. R8
(say it once) has no row at all: a restatement is a relationship between two
places in a document, which no grep sees.

| Type | Rule | Meaning |
|---|---|---|
| `R1 passive voice` | prose-style | A be-verb plus a past participle, where the sentence never says who acts. Heuristic — warning always. |
| `R2 sentence length` | prose-style | A sentence over 35 words. The message carries the count and the first words of the sentence. Where a second claim usually hides — warning always. |
| `R3 noun cluster` | prose-style | Four or more stacked nouns, where a preposition would name the relationship. Heuristic — warning always. |
| `R4 glossary synonym` | prose-style | A term the glossary lists as rejected, used in prose. The message names the approved term. Silent when `00_bootstrap/glossary.md` is absent or has no data rows. |
| `R5 paragraph length` | prose-style | A paragraph over 8 sentences. A list is not a paragraph: each item is measured on its own. Warning always. |
| `R6 historical language` | prose-style | One of the closed token list — `previously`, `used to`, `migrated from`, `~~…~~` — or an R6 token `00_bootstrap/style-tokens.md` declares. Outside English only `~~…~~` and the declared tokens are checked. `used to` fires on the historical construction only: a be-verb immediately before it ("the salt **is used to** derive the key") states present behavior and is not flagged, the same reasoning that keeps `replaces` and `removed` off the list. An ADR's `### Breaking changes`, its `## Related ADRs`, a `**Status:**` line and a `Supersedes:` line are exempt — from R6 alone; those lines are ordinary prose for every other check. The token list reaches the past only, so the future and the negative space are authoring judgment. Warning always. |
| `R7 figurative language` | prose-style | One of the closed intensifier list — `simply`, `simple matter of`, `merely`, `of course`, `needless to say`, `it goes without saying`, `seamless(ly)`, `elegant(ly)`, `effortless(ly)`, `powerful` — or an R7 token `00_bootstrap/style-tokens.md` declares. Outside English only the declared tokens are checked. First hit per line only, within each list: a line opening "Of course this is simply…" has one problem, not two. The metaphor half of R7 is judgment, so a clean run says nothing about whether the prose is direct. Warning always. |

### Info

Two emitters. `prose-style` announces which of its checks a project's language puts out
of reach. `cases-match-criteria` counts the features that have no file of test cases, and
names the files that are still a draft:

| Type | Rule | Meaning |
|---|---|---|
| `prose-style skips R1 and R3, which are English-only, checks R6 and R7 against the tokens 00_bootstrap/style-tokens.md declares, and runs R2, R4 and R5; the writing contract still binds as authoring judgment` | prose-style | `00_bootstrap/project.md` declares an `output_language` other than English — `en`, `en-*`/`en_*` and `english` all count as English, case-insensitively, because the field is authored by hand and takes a code or a plain name. The note is emitted once, and R2, R4, R5, R6 and R7 still check every artifact. It reports a limit of the checker, never a defect in an artifact — so it is rendered as a run note rather than as a finding with a suggested follow-up. |
| `features without test cases: {n} of {total} (…)` | cases-match-criteria | Some features in scope have no `{feature}.cases.md` beside them; the message names them. One note for the run, not one per feature: cases are opt-in per feature, so a feature without them is valid and nothing here blocks. No note when every feature has the file. A run on one feature file gives no note. |
| `test cases still a draft: {n} (…)` | cases-match-criteria | Some cases files in scope have `status: draft`; the message names their features. A draft never fails the run and one without a fault gives no other finding, so this note is what keeps unreviewed cases from looking reviewed. |

## Exit codes

The shared rule library uses these exit codes:

- `0` — no errors (warnings may still have been emitted)
- `1` — one or more errors
- `127` — required tools (yq, jq) not installed
