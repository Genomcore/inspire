# `.inspire/bin/` — SDD Validation Library

Source of truth for what "review" means in the SDD layer. Shell scripts that
read filesystem state under `inspire_kb/01_spec/`, parse `.md` frontmatter, evaluate
rules, and emit structured findings.

Two consumers wrap this library:

- **Hooks** (`.claude/inspire/hooks/*.sh`) call these scripts at tool-call time
  via Claude Code's Bash matchers. Before the command runs (PreToolUse),
  `pre-commit.sh` on `git commit` and `pre-pr.sh` on `gh pr create` can block it.
  After a commit (PostToolUse), `post-commit.sh` reviews each KB file the commit
  contains and reports the findings to the agent without blocking anything.
- **Skills** invoke them via the `Bash` tool inside conversational
  sessions. `/inspire-domain review` for read-only checks;
  `/inspire-domain promote` uses the write-test-revert pattern against
  `review.sh` to validate lifecycle transitions.

## Prerequisites

- `bash` (4.x+)
- `yq` (Mike Farah's Go-based version 4.x — `brew install yq`)
- `jq` (1.6+)
- `bun` (https://bun.sh). The deriver, `deriver.js`, runs on it. The deriver reads every link, so `review.sh`, each rule that reads a link and `derive.sh` stop with exit 127 and say how to install it when it is missing. A rule that reads no link runs without it.

## Scripts

The library implements the **quality gate** (per D24 in the SDD V3 reframe addendum): the rule scripts `review.sh` runs, in three severity tiers plus the presentation and style checks below them.

### Tier 1 — Mechanical blockers (always error, any lifecycle)

| Script | Checks | Notes |
|---|---|---|
| `frontmatter-mechanics.sh` | (1) `lifecycle:` present + valid enum, (2) `requires:` resolves to existing action descriptors, (3) `superseded_by:` resolves to an existing object of the file's own kind. | Three small mechanical checks grouped into one pass for efficiency. |
| `acyclic-deps.sh` | (4) action→action `requires:` graph is acyclic + no self-loops. | Uses `tsort` for cycle detection. |
| `component-deps.sh` | A component entry's `**Components:**` and `**Deferred components:**` lines: the component→component ordering edges have no circle (error, every entry of the circle in order, reported on each entry of it), and each link names a `*.component.md` entry (error); a catalog component named in `## CMP1: Structure` in backticks or by a link is on one of the two lines, and no component lists itself or lists one component on both lines (warnings). | A `**Components:**` link makes the entry wait for its target; a `**Deferred components:**` link makes the target wait for the entry, which is how a circle is broken (`_references/derived-contract.md` § `requires`). The structure check is a heuristic, so it never blocks. |
| `links-resolve.sh` | (10) Every link in a Markdown file under the KB (all but `*.template.md` and `_migration/`), frontmatter included, is a relative Markdown link to a file or a directory that exists, out of the KB too. A wikilink is reported with `/inspire:migrate`, the command that converts it. A link in a code span or a fenced block is skipped. | One finding per target per file, at the line it first appears. |

### Tier 2 — Coherence blockers (error from draft+ for entities and actions; warning for features and ADRs, which carry no lifecycle; ramping with the screen's own lifecycle for screens)

| Script | Checks | Notes |
|---|---|---|
| `sections-present.sh` | (5) All mandatory body sections present + non-empty (actions: the core six — Purpose / Inputs / Outputs / Entities / Behavior / Errors; entities: Purpose / Rationale / Invariants / Fields / Touched by), in the order their format spec fixes. Also checks the shape of the remaining KB layers: use-case files (`*.feature.md`) (their sections plus the `AC-N:` id format and its within-file uniqueness), ADRs (`*.adr.md` and `*.adr.rationale.md`) (the decision's `## Decision`, its rationale's four sections plus `### Breaking changes` under `## Consequences`, each section in the right file of the pair, and the pair complete; a single-file ADR is still checked for all five sections and reported as waiting for `/inspire-adr migrate`), screens (`*.screen.md`) (H1, the `**Features:**` line, a non-empty `## Purpose`, a non-empty `## Bindings`, and the retired `## Instantiation` reported as such), and layouts (`*.layout.md`) (a `**Label:**` line between the H1 and the first `##` that `header-lines.tsv` does not list for `layout` is read by nothing: a warning, or an error when the label is within two edits of a listed one the header does not carry, a misspelling; messages name the label, never a line number). | A section is found by its section id, never its label: `## ENT4: Campos` is the entity's Fields section, so a KB in any `output_language` validates (`.claude/skills/_references/output-language.md`). The ids live in one table, `SDD_SECTION_IDS` in `_lib.sh`, which every reader there resolves through. The header lines a layout takes live in `header-lines.tsv` (`{format}<TAB>{label}`), its only home: a line added there is accepted with no change to the rule. The legacy English name (`## Fields`) still reads as its section; an id from another format's table is a warning. Header-only sections fail. `## Touched by` is presence-only — consolidation writes it, and a zero-toucher entity legitimately has it empty. Order is checked for entities and actions only, and ramps with the object's lifecycle. **Features and ADRs are warning-severity throughout**; screen findings ramp with the screen's own `lifecycle:`, and a screen carrying no frontmatter reads as draft. The optional screen parts (`**Pattern:**`, `**Components:**`, `## Module-specific deviations`, `## Current prototype`, `## Notes`) are never flagged, present or absent. Order is checked against the full canonical **eight** action sections, which include `## Preconditions` and `## Postconditions`; their *presence* is `keys-present.sh`'s, and there it is one of the five old-shape presence classes — a **warning at every lifecycle state in 0.9**, at pre-commit, pre-PR and `promote` alike, so a vault upgraded to 0.9 is not red on every descriptor it already had — and since 0.8.0 shipped neither section, that is every vault there is. What a keyed entry *says* is a different tier: error from `accepted` onward, everywhere the rule runs. `derive` refuses an old-shape descriptor regardless, and the presence classes ramp with the lifecycle in the release after 0.9. |
| `screen-coherence.sh` | Screen identity (`id` · `module` · `screen` · `lifecycle` present; enum valid; `id` shaped `{face}.{slug}`, its face one a `*.face.md` declares; `superseded_by` resolving), keyed bindings (closed subsection set, keys present and unique per subsection, dispatch outcomes naming a declared state/data key, a screen id or a store write — several joined by `; `, at most one of them navigating or entering a state, and a store write on success only — navigation `Then` cells shaped ``set store `k` from param `p` ``, states anchored to something declared), and the join with the named layout (each required region that accepts `data` / `dispatch` / `nav` finds such a binding). A layout carrying `## Bindings` — a face's shell — gets the same binding checks, and declares no `### Parameters`. | Ramps with the screen's own lifecycle. Three exceptions: `duplicate screen id`, `route collision` (two screens deriving one route in one face) and `invalid screen lifecycle value` are errors at every state — none can fire on a pre-0.9 file; the authored-route reading is a heuristic and stays a flat warning; the to-extract-component gate is error at `stable` only. Reports the FORM of an outward reference, never its existence — `links-resolve.sh` owns resolution. |
| `no-todos.sh` | (6) No `TODO` / `FIXME` / `XXX` / `HACK` markers in body. | Per D19: files state present truth only. |
| `action-fields-in-entity.sh` | (7) Every field declared in an action's `## Entities` touch table appears in the touched entity document's `## Fields` table. | Catches drift when consolidation is skipped. |
| `entity-coherence.sh` | Field-conflict (error), field-unsourced (lifecycle-progressive), field-orphan-write (warning) and write-on-external (error) across actions sharing an entity. | Distinct from #7 — these check read/write coherence *across actions*; #7 checks action ↔ entity-doc shape. The two contradictions — field-conflict and write-on-external — are errors at every lifecycle. field-unsourced is a gap, not a contradiction: the writer may simply not be specified yet, so it ramps on everyone party to the read — the entity and every action that reads the field. Error once any of them is `accepted` or `stable`; warning while all are `draft` or `superseded`. `promote` still stops it, since promotion reviews at the target lifecycle. |
| `action-reachable.sh` | Something calls every action: a bundle lists it or its whole module, a screen or a shell layout binds it, a store loads it, a process names it in `## Requires`, `## Before` or `## After`, the binding profile's `**Guard owner:**` line names it, or a reachable action `requires:` it. An action named only in a `Notes` cell or a paragraph is not called. | Warning at every lifecycle, since an action is written before its callers. An action no bundle lists is private, and is a finding only when nothing else reaches it. A superseded action is not reported, and a superseded artifact calls nothing. Callers are read from the whole specification, whatever the scope. |
| `entity-datastore.sh` | Each entity's `datastore:` against `stack.md`'s `datastores:` and `default_datastore:`. `datastore-missing`: the stack declares two or more datastores and no default, and the entity names none. `datastore-undeclared`: the entity names a datastore the stack does not declare. `datastore-default-undeclared`: an entity that names none falls to a `default_datastore:` that `datastores:` does not list, or the stack sets a default with no `datastores:`. `datastore-unserved`: the entity's datastore maps to a stack id that `profiles:` does not list, or that no stack skill with a `## Persistence` section declares. `reference-crosses-datastore`: a `references(…)` names an entity in another datastore. An entity with `embedded_in:` lives in its parent's datastore: `embedded-parent-missing` (no such entity document, or the entity itself), `embedded-chain` (the parent is itself embedded), `embedded-datastore` (its `datastore:` names another one), `embedded-constraint` (a field other than `id` carries `unique` or `immutable`), and the warning `embedded-reference` (a `references(…)` into or out of it). | The datastore and embedded errors hold at every lifecycle: each is a contradiction, or a choice INSPIRE must not make for the project. The two reference warnings stay warnings, since a design may need the reference and only the application can keep it. A stack with no `datastores:` and no `default_datastore:`, and no entity with `embedded_in:`, produces no finding, so a project with one database is untouched. Reads `00_bootstrap/stack.md` and the stack skills under `SDD_SKILLS_ROOT`. |
| `guard-owner.sh` | The binding profile's `**Guard owner:**` line in `## Bindings` (`_references/derived-contract.md` § Binding claims), read once some action in scope has an `actor(…)` precondition. `guard-owner-missing` (warning): no such line, so each guarded action is planned without the action that builds its guard. `guard-owner-unknown` (error): the line names nothing, or no entity, action, process, bundle, store, screen or catalog entry of the KB. `guard-owner-not-action` (error): it names a unit that is not an action; a bundle, process or screen requires the actions it exposes or calls, so it would wait on the guarded actions. `guard-owner-guarded` (error): it names an action with an `actor(…)` precondition, which would be planned after itself. `guard-owner-repeated` (error): more than one such line. For the owner action, its closure over `requires:`: `guard-owner-cycle` (error) when it reaches a guarded action, which the planner refuses as a cycle (`PR-11`); `guard-owner-orders-nothing` (warning) when no action in it touches an entity, so nothing the guard reads is ordered before the guarded actions. | The errors hold at every lifecycle: INSPIRE Factory refuses every guarded action on an owner it cannot plan by (`DR-B2`). The binding profile is the one stack skill in `stack.md`'s `profiles:` (and the languages they name) with `layer: backend` and a non-blank `## Bindings`; with none, or more than one, the rule says nothing, as derive owns `DR-B1`. A unit's id is the one the Factory plans it by, with `::` read as `.`. A line in a fenced block is an example, not a declaration, by the shared fence rules (`SDD_AWK_FENCE_FUNCS`). `requires:` entries are read as links or bare ids (`sdd_fm_link_refs`). Which heads make an action guarded is one list in the script, `GUARD_HEADS`. Reads `00_bootstrap/stack.md` and the stack skills under `SDD_SKILLS_ROOT`. |
| `stable-blockers.sh` | Every `requires:` target of a `lifecycle: stable` action is itself stable. | Action-to-action lifecycle gate. |
| `touched-entity-lifecycle.sh` | Every entity touched by a `lifecycle: accepted` or `stable` action is itself at `lifecycle: accepted` or higher. `accepted` is the lifecycle the INSPIRE Factory builds, and derive refuses an action whose touched entity fails a rule that is only a warning on a draft. One-directional gate: entities promote independently. | Action ↔ entity-doc lifecycle gate. |

### Tier 3 — Lifecycle-progressive (draft → warning, accepted / stable → error, superseded → warning)

| Script | Checks | Severity model |
|---|---|---|
| `field-coverage.sh` | (8) Every field declared in an entity's `## Fields` table is touched by ≥1 action (`field-uncovered`). | Warning at draft; error at accepted and stable; warning again at superseded. |
| `type-cells.sh` | Every Type cell resolves: entity `## Fields`, and action `## Inputs`, `## Outputs` and `## Entities` touch tables. A cell names a universal type from `type-mapping.md` (its part before `<`, so `enum` and `enum<a,b>` both resolve; `list<T>` resolves its element `T`) or a row of `00_bootstrap/semantic-types.md` whose base type is universal. `type-empty`: the cell is empty or a dash. `type-alias`: a rejected alias, with the type to use (`int` → `integer`). `type-unknown`: the type is neither universal nor declared, or a list's element is missing or another list. `type-no-base`: a declared project type with no universal base. `type-record-misplaced`: a `record` or `list<record>` in an entity's `## Fields` or an `## Entities` touch table. `type-record-rows`: a nested row under a new type that holds no record, or a `record` / `list<record>` row with no row under it. `type-record-legacy`: a nested-row shape written before these types existed (rows under `json`, a project type or a scalar, a dotted row with no parent, a row named `x[]`, a dotted entity field). A project's own `record` type keeps resolving as its own. | Warning at draft; error at accepted and stable; warning again at superseded. `type-record-legacy` is a flat warning at every lifecycle, so no shape a project could write before `list<T>` and `record` becomes an error. The same cells the Factory's deriver types, so an `accepted` artifact that passes here is not refused there for its types. |
| `rationale-link.sh` | (9) Entity `## Rationale` (or action `## Purpose` ∪ `## Behavior`) contains ≥1 Markdown link. | Warning at draft; error at accepted and stable; warning again at superseded. |
| `spec-identity.sh` | Every typed artifact has an id and only one artifact has it: no user-chosen id or file name starts with `_` (reserved for INSPIRE structure); no two modules, ADRs, bundles, faces, processes or catalog entries share an id, nor two features in one module; a frontmatter `type:` (or `kind:` naming a type) agrees with the extension; no two faces share a `shell:`; a face's `bundles:` names bundles that exist; a bundle's file name `{id}.{type}.bundle.md` declares a type among `api` · `cli` · `sdk` · `library`, it declares `id:`, which is not a type word and matches the id its file name gives; a backend that renders binding claims (`layer: backend` with `## Bindings`) has an `api` bundle; each `## Actions` entry of a `cli` bundle links one action, not a whole module, and names a command after the link that no other entry of the bundle uses, for an action with no `actor(…)` precondition; a store's id, its face's, is the id of no other unit the Factory plans (entity, action, screen, bundle, process or catalog entry), since the Factory keys units by id alone and refuses that plan (PR-14). | Error. A bundle with no `package:` is a warning. |
| `face-exposure.sh` | Every action a screen or a face's shell binds in `## Bindings`, and every action a face's store loads, is exposed by one of its face's bundles — listed whole-module (`[orders](../../_modules/orders/orders.module.md)`) or by id under the bundle's `## Actions`. The face is the first segment of the screen's id. | Ramps with the screen's own lifecycle. A face with no `bundles:` while its screens bind actions is one warning on the face. |
| `process-shape.sh` | A process has `id: {scope}.{process}`, a non-empty `## Trigger`, at least one action linked under `## Requires`, and every entity under `## Affects` touched by one of those actions. Three triggers start only a face process: ``{n} {unit} before store `k` `` (or `after`), a call ``refused as `{class}` `` or ``refused with `{code}` ``, and ``inactive for {n} {unit}``. So do the steps that write its store (``set store `k` ``, ``clear store `k` ``), open a screen (`→ [{face}.{slug}]({path})`, optionally `with return`), show a component (`show [{name}]({path})`), retry the refused call (`retry the call`) or reach `in every tab`. A face process with such steps may link no action. A refused class is one of the store's closed classes; `retry the call` needs a refused-call trigger; a step opens only a screen of its own face. A face process states `## Runs`: `once per tab` or `once per device`; no other process has the section. | Ramps with the process's own lifecycle. A face process with no `## Runs` is a flat warning, so a face process written before it existed still reviews clean of errors. |
| `store-coherence.sh` | A face's store (`{face}.store.md`) names a face that exists; its keys are present and unique across `## Server keys` and `## Client keys`; a server key links an action and loads on `start-up`, `first read` or ``on change of `k` `` (another key, with no loop); a client key declares a `Type` and a `Persist` of `none`, `session` or `local`; `## On error` uses the closed classes once each, and every outcome is `keep`, `clear` or a linked screen. Every ``store `k` `` a screen or shell reads, every ``set store`` / ``refresh store`` outcome and every navigation `Then` names a key of its face's store (a refresh a server key, a `Then` a client key). A shell resolves its face through `faces:`. A face process reads the key its trigger names (``before store `k` ``) and writes the keys its steps set or clear, each a key of its face's store. | Ramps with the store's lifecycle for its own rows, the screen's for a screen, and the shell's `**State:**` (`to-extract` as accepted, `implemented` as stable). A key nothing reads is a flat warning. |
| `stack-prose.sh` | `00_bootstrap/stack.md` names an action of the KB (``{module}::{entity}::{verb}`` or a link to its `.action.md`) only in `## Bindings`. A line elsewhere, outside fenced blocks and comments, that names one is `stack-prose`: no unit reads that prose and nothing derives a claim from it, so the behaviour it describes is never built or tested. The finding points at `/inspire-process`, or a face store's `## On error`. An id that names no action in the KB is not reported. | Warning, at every lifecycle. An action is reported when its file is in scope, every action when the scope holds `stack.md`. |
| `derive-refusals.sh` | Derives the contract of every unit in scope with the deriver (`deriver.js`, on Bun) and reports each refusal with its class and remedy — every `OS-E*`, `OS-A*` and `OS-X*` class of `_references/keyed-heads.md` and every `DR-*` class of `_references/derived-contract.md`. It is the one implementation of those classes: what it reports here is what INSPIRE Factory refuses before a run. | error on a unit at `accepted` or `stable` (a catalog entry at `to-extract` or `implemented`), warning on any other |
| `keys-present.sh` | (11) The keyed sections of a use-case file carry their keys, well-formed: `## Main flow` steps keyed `B{n}`, `## Preconditions` / `## Postconditions` declared-none or keyed `P{n}` / `Q{n}` with heads from their vocabulary (`OS-F1`–`OS-F4`). A use-case file is not a unit, so nothing derives it. | warning |
| `constraints-mechanics.sh` | (12) A constraint is stated once: a `Notes` or `Description` cell that still narrates a constraint after it moved to a `Constraints:` line (`W-1`). Whether the line itself is well formed is `derive-refusals.sh`'s. | warning |
| `cases-match-criteria.sh` | For a feature that has a file of test cases beside it (`{feature}.cases.md`): every criterion with an id has a case, every case names a criterion the feature has, each level is one of `SDD_CASE_LEVELS` (default `api browser`), no case id repeats, and `ac_sha256` is the hash of the criteria of today. The hash covers the whole `Acceptance criteria` section and leaves out the checkbox, the line wrapping and the HTML comments that start a line, so marking a criterion done does not make the cases stale; it is the same in every locale, and `--hash <feature.md>` prints it. A row or a criterion inside such a comment does not count; `<!--` after other text on its line, or with nothing that closes it, is text. The heading `## Cases` and the headers `AC`, `Case` and `Level` are read as written in every output language. A cases file beside no feature is an error. A cases file given as the scope checks its feature. Reads the KB only: that a test exists per case is not this rule's check. | By the cases file's own `status:`, not by a lifecycle: warning at `draft`, error at `reviewed`, so a draft never blocks; the run names the drafts in one `info` note. A header that names another feature or a status outside the two is an error at either. A feature without the file is valid, since cases are opt-in per feature: a run on a directory says it in one `info` note that counts those features and names them, never in a finding per feature, and a run on one feature file says nothing. |

`superseded` de-escalates rather than staying at the tier it retired from: the
object is history, kept for the pointer to what replaced it, and no longer worth
blocking a commit over (`sdd_progressive_severity` in `_lib.sh`).

### Presentation — flat warnings, never a derivation refusal

These two read the parts of the screen layer that mint no claim: the design system, its
token file, the `layouts/` tier and a screen's `## Render` table. Every finding is a
**warning at every lifecycle**, and derive never consults either rule, so a vault upgraded
without them is reported, never blocked. `/inspire-bootstrap design-system backfill` and
`/inspire-screens backfill` close what they report.

| Script | Checks |
|---|---|
| `design-system-coherence.sh` | `design-system.md` (under `01_spec/_design-system/`) carries `## Supported viewports`, `## Icons` and `## Reference`; `design-system.tokens.json` sits beside it and holds [W3C Design Tokens](https://www.designtokens.org/tr/drafts/format/): a `$type` from the closed list on every token or a parent group, no `.`, `{` or `}` in a name, a value of its type's shape, aliases that resolve without a loop. Tokens marked `$extensions.inspire.source: generated` are counted, named, and left for the operator to confirm. Every `` `{token.path}` `` a screen, catalog entry, face or the design system cites names a token or a group. A malformed token file is an **error**: it is machine input, and nothing downstream can read it. |
| `screen-presentation.sh` | A screen naming a `**Pattern:**` names the `**Layout:**` that frames it, and that layout frames the same pattern. A screen declaring `### Data` carries a `## Render` table; a Render table under an H3 naming a table or its columns carries a `Narrow` column, whose values are `always` · `sticky` · `scroll` · `hidden below {width}` · `—`; a component a Render row draws with has a `components/` entry. Each `layouts/` entry carries `## Geometry` and `## Breakpoints`, every row sourced from the closed vocabulary (`design-system.md §…` · `design-tokens.json` · `reference` · `generated` · `undecided` · `as {layout}`, with `prototype` read as `reference`), and its `generated` and `undecided` rows are counted; an `implemented` layout holds none. A component or screen naming a hover affordance names its touch equivalent. |

### Style — the mechanical subset of the writing contract

| Script | Checks | Severity model |
|---|---|---|
| `prose-style.sh` | The greppable half of the writing contract (`.claude/skills/_references/writing-style.md`), across entities, actions, features, ADRs and screens: R2 sentence length (over 35 words), R4 glossary synonyms (from `00_bootstrap/glossary.md`), R5 paragraph length (over 8 sentences), R6 historical language (the closed token list `previously` / `used to` / `migrated from` / `~~…~~`, plus the R6 tokens `00_bootstrap/style-tokens.md` declares), R7 figurative language (the closed intensifier list plus the declared R7 tokens, first hit per line), R1 passive voice and R3 noun clusters. Checks bind by section kind, not by file. | **Only R4 ramps**, with the object's own lifecycle for entities and actions, and it is a flat warning everywhere else: features and ADRs carry no `lifecycle:` for the columns to read, and screens carry one these checks deliberately do not read — a screen ramps on its contract, never on its prose. R4 is alone because it reads a declaration: the glossary records the rejected word and names the approved one. Every other rule is a **warning at every lifecycle, never ramping**, so nothing here gates a commit on style. |

**Partly English-only, and it says so.** When `00_bootstrap/project.md` declares
an `output_language` other than English — `en`, `en-*`/`en_*` and `english` are
all read as English, case-insensitively — `prose-style.sh` emits one **info**-level
note naming R1 and R3 as skipped, then runs the rest. R1 and R3 are English
morphology. R6 and R7 check `~~strikethrough~~` and the tokens
`00_bootstrap/style-tokens.md` declares in the project's language, because their
built-in lists are English. R2 and R5 measure length and R4 matches the glossary's
own words. Every check binds to a section through its id, which no translation
changes. The script's own header states what it reaches and what it does
not: table cells are never read, prose above the first H2 is never read, and the
per-field `### {field}` prose inside `## Fields` inherits its parent's tabular
kind.

### Source-code gates — the rules that do not read the KB alone

| Script | Checks | Notes |
|---|---|---|
| `declared-errors-tested.sh` | Every error an action declares in `## Errors` appears as a literal in a test file. | Reads both the KB and `source/`. Severity follows what the descriptor claims: warning at `draft` and `accepted` (the contract is still being built, so its tests may not exist yet), error at `stable` (the implementation is locked), skipped at `superseded`. With no test file at all, one finding stands for every untested code, an error once any descriptor in scope is `stable`. Deliberately **absent from `review.sh`'s default rule list**: `/inspire-domain review` is a KB review and must not start judging product code. Wired into `pre-pr.sh`. |
| `criteria-have-tests.sh` | Every acceptance criterion carries a **stable id**, claimed by a test through `/** @covers {feature}/AC-{n} */` — qualified by the owning feature's filename stem; a bare `AC-{n}` never matches. | The larger half of "nothing untested" — errors are the small half. The id lives in an annotation, never in the test name, so CI output stays readable. Two findings: `carries no id` (untraceable by construction, so reported even when tests exist) and `is claimed by no test`. Severity from the feature's `**State:**`: warning at 🟡 Planned, error at 🔵 In progress and 🟢 Implemented. With no test file at all, one finding stands for every criterion, an error once any feature in scope is past 🟡 Planned. Wired into `pre-pr.sh`. |

Test-file discovery for both is in `_lib.sh` (`sdd_find_test_files`, `sdd_literal_in_tests`,
`sdd_covers_in_tests`, `SDD_TEST_SCOPE`, `SDD_TEST_GLOBS`) rather than duplicated per rule —
the two gates must agree on what a test file *is*, and the glob set already had one
silent-miss bug in it. Where the product code lives resolves in `_lib.sh` too:
`$SDD_SOURCE_ROOT` if set, else the `source_root:` frontmatter of
`00_bootstrap/stack.md` (a brownfield install sets `.` there), else `source/` — so a
project whose code is not at `source/` gets these gates pointed at the right tree
without any per-hook plumbing.

These three source-code gates are **tools with a verdict**, in the sense `trust.sh` below is a tool without
one: they emit findings and can block, but they sit outside `review.sh`'s default rules
because everything else here validates the knowledge base and these validate the code the
knowledge base produced. They are stack-agnostic — every pattern and every ceiling comes
from the project's config, so the runtime never hardcodes one language's suppression
syntax. Rationale and the ceiling-in-repo exception:
`.claude/skills/_references/quality-gates.md` Rule 4.

### Run by the project's own lint — never by `review.sh`

Two files here are not rules: the project's lint runs them, from `.inspire/bin/`, so
`/inspire:update` keeps them current and the project's formatter never checks them. A
stack skill gates each one by its `.inspire/bin/` path, so a config that runs a copy in
the package fails `profile-gates-installed.sh` as one that runs nothing does.

| File | What it does | Who runs it |
|---|---|---|
| `check-schema-names.mjs` | Fails naming each class name declared in more than one non-test `.ts` file that `@nestjs/swagger` may document (it imports `@nestjs/swagger`, or is a `.dto.ts` or `.entity.ts` file), since the OpenAPI document keeps one schema per name. Reads `src/` under the working directory, or the directories it is given. | The NestJS package's `lint` script after oxlint, by its path from the package (`node ../.inspire/bin/check-schema-names.mjs` when the package is `source/`), gated by `inspire-code-nestjs`. `/inspire:update` also runs it once to list the names to rename before the gate is turned on. |
| `oxlint-escape-hatches.mjs` | An oxlint JS plugin with the three escape-hatch rules oxlint lacks: `escape-hatches/require-reason`, `escape-hatches/no-restricted-disable`, `escape-hatches/no-double-cast`. | oxlint, listed in `.oxlintrc.json`'s `jsPlugins` by its path from that config, which oxlint resolves it from; gated by `inspire-code-nestjs`. |

### Gates over the KB's own claims

| Script | Checks | Notes |
|---|---|---|
| `adr-maturity-matches-features.sh` | Every ADR a 🟢 Implemented feature links to is itself at `implemented`. | The decision layer was the only KB layer no rule read. One-directional, like `touched-entity-lifecycle.sh`: it walks features and never walks ADRs demanding features. Only 🟢 features are checked — at 🟡/🔵 a `design`-stage ADR is the ladder working. Findings are grouped per ADR, since the fix is a single `promote` however many features cite it. Takes the **features** root, so it is absent from `review.sh`'s default list, which passes the spec root. |
| `profile-gates-installed.sh` | Every quality gate a resolved stack profile **declares** in its `gates:` frontmatter is present in the project's config (or absent, where the profile rejects it). | The gate that guards the gates. Reads the frontmatter, never the `## Quality gates` prose: that prose deliberately names rules the stack **rejects**, so scraping it would demand what the reasoning refuses. Cannot see a rule that is present but switched `off` — stated in its header rather than implied. Wired into `pre-pr.sh`. |

### Library

| Script | Purpose | When it runs |
|---|---|---|
| `review.sh` | Composite check — orchestrates the rule scripts; aggregates findings. | `pre-commit.sh` hook on `git commit`, `pre-pr.sh` hook on `gh pr create`, the `review` skill subcommands, and the `promote` skill subcommands (write-test-revert). |
| `_lib.sh` | Shared helpers (frontmatter parsing, body-section parsing, link reading, severity calculation, finding emission). Sourced by other scripts. | (library — not invoked directly) |
| `_link-reads.sh` | Link readers over `sdd_links` for one frontmatter key (`sdd_fm_link_refs`), one `## Section` (`sdd_section_links`, `sdd_section_link_ids`) or one line (`sdd_line_links`): a link gives the id of the file its path names, a broken one none. Sourced by the validators that read links. Deliberately absent from `DEFAULT_RULES`. | (library — not invoked directly) |
| `_keyed-heads.sh` | Shared readers for the keyed-entry grammar the domain and feature formats use — entry parsing, the five closed vocabularies, head validation, `Constraints:` lines, comment stripping. Sourced by `keys-present.sh` and `constraints-mechanics.sh` so the two cannot drift on what a key or a head is. Deliberately absent from `DEFAULT_RULES`. | (library — not invoked directly) |
| `decisions.sh` | **A tool, not a review rule.** Prints the decision digest: one entry per live ADR (neither superseded nor rejected) with its id, maturity, scope (its face or module, or the faces and bundles it lists) and title, then its `## Decision` text with comments removed. A single-file ADR contributes its `## Decision` alone, and a rationale file never appears. `--face <id>` keeps the ADRs that bind that face: those listing it under `faces:`, those in its `_adr/`, module-scoped ones, and global ones listing neither `faces:` nor `bundles:`. `--budget <chars>` replaces the digest with an index of the entries when the full text is longer, cut with a count when even the index is. No live ADR: no output, exit 0. | `session-start.sh` on every session, with `--budget 6000`; any process that runs agents outside a session, such as the INSPIRE Factory. |
| `adr-split.sh` | **A tool, not a review rule.** Splits a single-file ADR into its decision `adr-{slug}.md` and its rationale `adr-{slug}.rationale.md`, moving every line verbatim; `--list` prints the single-file ADRs and writes nothing. One `split` / `skipped` line per file; exits 1 when it skips one, which is an ADR with no `## Decision` to keep. Absent from `review.sh`'s `DEFAULT_RULES`. | `/inspire-adr migrate`, and `--list` from the `0.15.0-adr-split` migration that `/inspire:update` or `/inspire:migrate` offers. |
| `heading-keys.sh` | **A tool, not a review rule.** Rewrites each templated heading of a KB artifact that still names its section in English into the `{ID}: {label}` shape (`## Fields` → `## ENT4: Fields`, `## Fields: Campos` → `## ENT4: Campos`), from `SDD_SECTION_IDS`. Only the headings the templates ship are touched, an H3 only under its own parent, and nothing inside frontmatter, a fence or an HTML comment. `--list` prints `{file}<TAB>{count}` and writes nothing. | The `0.15.0-heading-keys` migration, which `/inspire:update` or `/inspire:migrate` offers, runs `--list` and recommends the rewrite; it never rewrites unprompted. |
| `derive.sh` | **A tool, not a review rule.** Derives the contract of one unit, what INSPIRE Factory builds the unit from: `derive.sh <kind> <id>` or `derive.sh <kind> --file <path>`, from the repository root. Stdout is the `inspire.derived-contract/1` as JSON, stderr the refusals with their remedy. Exit 0 derived, 2 usage, 3 unit not found, 4 refused, 5 roots missing, 127 no Bun. It runs `deriver.js`, the deriver built into one file, with no dependency to install; a `bunfig.toml` or `.env` in the project configures nothing in it. It reads `SDD_KB_ROOT` and `SDD_SPEC_ROOT` and writes nothing. Does not source `_lib.sh`, and needs neither `yq` nor `jq`. The contract is specified in `_references/derived-contract.md`. | By hand, before a run, to see whether a unit derives. |
| `trust.sh` | **A tool, not a review rule.** Artifact trust: `skill-sha` (composite hash of a deployed skill dir), `stamp` (the machine-owned `produced:` block), `endorse` (the human-owned `endorsed:` block), `report` (the trust signal). It emits no findings, is deliberately absent from `review.sh`'s `DEFAULT_RULES`, and `report` exits 0 whatever it finds — a signal, never a gate. Needs only `yq` (no `jq`), and does not source `_lib.sh`. | `stamp` / `endorse` from the owning skills; `report --summary` from the `pre-pr.sh` hook; the full `report` from `/inspire-workspace review` and the `/inspire:update` tail. |

## Output format

Findings are emitted to **stderr** as JSON lines (one finding per line):

```json
{"severity":"error","rule":"entity-coherence","target":"inspire_kb/01_spec/_modules/auth/_domain/user/user.create.action.md","message":"..."}
```

Severity is one of `error` (blocking), `warning` (advisory) or `info` (a note
about the run itself, never about an artifact). `info` has two emitters:
`prose-style.sh` naming the checks a non-`en` project's language puts out of
its reach, and `cases-match-criteria.sh` counting the features that have no file
of test cases and naming the cases files that are still a draft.

**Stdout** is reserved for human-readable summary output (used by skills when
they want to format findings for conversational presentation).

**Exit code:** `0` if no `error`-severity findings; `1` if any; `2` if the rule stopped
without a verdict, saying why on stderr as text (the deriver failed on a file's links);
`127` if a tool it needs, Bun among them, is missing. `review.sh` exits `127` when it lacks
a tool itself, `2` when any rule gave no verdict, else `1` when any rule reported an error,
else `0`. It reads the links of every Markdown file of the KB once, in one deriver run, before its rules
start (`SDD_LINKS_CACHE`), and the pre-commit hook blocks a commit whose review exited `2`
or `127`.

## Scope

Every specification artifact lives under `inspire_kb/01_spec/` and carries a typed extension: `{entity}.entity.md`, `{entity}.{action}.action.md`, `{use-case}.feature.md`, `{slug}.adr.md` and `{slug}.adr.rationale.md`, `{module}.module.md`, `{bundle}.{type}.bundle.md`, `{face}.face.md`, `{slug}.screen.md`, `{process}.process.md`, `{name}.component.md` · `.layout.md` · `.pattern.md`. Every finder in `_lib.sh` is one recursive search for one extension (`sdd_find_typed`), so **no rule reads the directory a file sits in** (adr-kb-structure D4). A template is `{type}.template.md` and never matches a finder. Surface bindings (HTTP routes, CLI commands, MCP tools) live in the stack skills' binding seeds and are not produced by anything in this library.

**The scope contract.** `review.sh` forwards its single `$1` to every rule unchanged, and a rule checks exactly `$1 ∩ 01_spec`, then selects its own types by extension. Intersection has these cases: the scope lies inside the spec root (scan the scope); the spec root lies inside the scope (scan the whole spec root); neither (check nothing — a run scoped to `00_bootstrap` or `06_spikes` is silent for every rule). One helper — `sdd_scope_intersect` in `_lib.sh` — answers this for every finder, so no two callers can drift on what a scope means. It compares normalized paths (leading `./`, repeated `/`, trailing `/`) and falls back to a physical comparison when both sides exist, because an absolute and a relative spelling of one directory are one directory.

Scoping to a module, a face or the domain of one module is a path inside the spec root: `inspire_kb/01_spec/_modules/auth` (the module: hub, features, domain, its ADRs), `inspire_kb/01_spec/_modules/auth/_domain` (its domain only), `inspire_kb/01_spec/_faces/portal` (one face).

**A file is a scope too.** `review.sh inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md` checks that one file with every rule that applies to it, and reports on nothing else. The scope bounds what a rule *reports on*, never what it *reads*: a rule that needs the rest of the tree to judge a file — the `requires` graph, the id index behind a `requires` target, the actions that touch an entity's fields — still builds that from the whole spec root, so a file is judged exactly as it is in a full run.

Two roots, both configurable:

- `SDD_KB_ROOT` (default `inspire_kb`) — the KB as a whole; `00_bootstrap/` (the project's language, glossary and style tokens) is read from here.
- `SDD_SPEC_ROOT` (default `$SDD_KB_ROOT/01_spec`) — the specification. Every finder is rooted here.

- `SDD_REPO_ROOT` (default: the git work tree that holds the KB, else the directory above the KB) — where a link path that starts with `/` resolves.

**Links.** A KB link is a relative Markdown link, `[text](path)`, and the path is relative to the linking file, frontmatter included. `sdd_links <file>` in `_lib.sh` lists a file's links, as the deriver reads them (`deriver.js links`, the one reader of the link syntax), one per line: `{line}`, the form, the target as written, the text, and the file or directory it resolves to (empty when none). The form is `md`, or `embed` for an image whose path names a `.md` file; any other image and an external URL are not links. Text and target are never empty: a link that shows no text reports its target as text. A link resolves by joining its path to the linking file's directory, out of the KB too; a path that starts with `/` joins `SDD_REPO_ROOT`. A wikilink, the form before 0.17.0, is plain text to every validator but `links-resolve.sh`, which calls `sdd_links <file> wiki` to list it too (form `wiki`, no path; an empty target lists the whole inner text) and reports it. A link inside a code span or a fenced block is an example and is not listed; spans and fences follow CommonMark. The id of a resolved file is `sdd_artifact_id`: its frontmatter `id:`, or the id its name gives.

**When the checks run.** `pre-pr.sh` passes `inspire_kb`, so the whole KB is checked when a PR is opened. `pre-commit.sh` checks the modules a commit stages entities or actions for — read from each file's id, not its directory — with the graph rules only.

## Manual invocation

```bash
# Run the full review on the whole workspace
.inspire/bin/review.sh

# Run a single rule
.inspire/bin/entity-coherence.sh

# Scope to a single module
.inspire/bin/review.sh inspire_kb/01_spec/_modules/auth

# Scope to a single file
.inspire/bin/review.sh inspire_kb/01_spec/_modules/auth/_domain/user/user.entity.md
```

Scripts read from the **current working directory** as the repo root. Run
them from the repo root (or pass an explicit scope path as `$1`).
