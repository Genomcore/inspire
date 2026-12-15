# The deriver — guide for coding agents

`plugin/deriver-src/` is the source of the deriver: the program that reads a unit of the KB
and prints its `inspire.derived-contract/1`. The contract is specified in
[derived-contract.md](../base/skills/_references/derived-contract.md). This directory never
materializes. `plugin/scripts/build-deriver.sh` builds it into one file,
`plugin/base/bin/deriver.js`, which ships in the plugin beside `derive.sh` and as an asset
of each GitHub release, for the INSPIRE Factory to bundle.

The code came from the INSPIRE Factory at commit `3013efb` (tracker ticket
`0280-spec-format-two-readers`, Road to 1.0 D-INV-2). The Factory keeps what consumes a
contract: the planner, the solver, the unit task and the remap.

## Commands

```sh
cd plugin/deriver-src
bun install                           # once: typescript and @types/bun, for the typecheck
bun test                              # the source's tests
bun run typecheck                     # tsc --noEmit
bun src/derive.ts <kind> <id>         # derive one unit of the project in the working directory
bun src/scan-kb.ts PROJECT_ROOT       # the inventory of every unit
bash ../scripts/build-deriver.sh      # rebuild plugin/base/bin/deriver.js
```

The source has no runtime dependency. The typecheck needs `typescript` and `@types/bun`,
which `bun install` reads from the registry; the tests and the build need neither.

**Typecheck before a change is done.** Bun runs TypeScript without checking its types, so a
type error can pass every test. `plugin/test/deriver/01-built-copy.sh` runs the typecheck
when `node_modules/` is installed and reports it as skipped when it is not; it never
installs anything.

**Rebuild after every change under `src/`.** `plugin/test/deriver/01-built-copy.sh` fails
when the shipped file names another source hash than the one of `src/`.

## Conventions

- TypeScript on Bun, strict mode, one exported symbol per file, filed by responsibility
  (`contracts/`, `kb/`, `interfaces/`, `types/`, `errors/`). Import with the `@/` alias.
- No comments and no docstrings in `src/`.
- Declare functions at module scope, never inside other functions.
- Never nest ternaries and never write a conditional spread.

## What the code does

- **Entry points.** `src/derive.ts` is `<kind> <id>` and `<kind> --file <path>`, with exit
  codes 2 (usage), 3 (not found), 4 (refused) and 5 (missing roots). `src/scan-kb.ts` prints
  the inventory. `src/deriver.ts` is the entry of the built file and takes a command as its
  first argument: `deriver.js derive …`, `deriver.js scan-kb …`, `deriver.js links …`,
  `deriver.js refusals [SCOPE]`. `refusals` derives every unit under the spec root (or under
  `SCOPE`) and prints one JSON line for each refusal, with the unit's lifecycle and
  `frontmatter_error`, the YAML error of a frontmatter that does not parse (empty when it
  parses); the review rule `plugin/base/bin/derive-refusals.sh` turns each line into a
  finding.
- **Links.** `scanMarkdown` is the one reader of the link syntax in INSPIRE. `links <file>
  [wiki]` prints the rows that `sdd_links` in `plugin/base/bin/_lib.sh` gives the rules.
  `links --cache DIR --list FILE` writes the `wiki` rows of every file the list names into
  `DIR`, one file each, named by its path with `%` as `%25` and `/` as `%2F`: `review.sh`
  reads every link of the KB with it in one run, and `sdd_links` reads from there.
  `links --positions` prints where each link starts and ends, in bytes, for
  `plugin/scripts/migrate-links.sh`. `links --record <file>` prints the record of a case of
  `plugin/test/fixtures/link-syntax/`. The first two read a file as bytes, so a file that is
  not UTF-8 keeps its bytes.
- **Project.** `src/run-project.ts` and `src/project/` answer what INSPIRE Factory asks
  about a project, as JSON, so the Factory parses no Markdown: `project frontier [--all]`
  (`findFrontier`), `project layer-profiles` (`resolveLayerProfiles`, its maps as
  objects), `project stack` (`readProjectStack`: `found`, `sourceRoot`, `datastores`,
  `defaultDatastore`), `project wikilinks` and `project link-problems` over every
  Markdown file of the KB roots, `project documents FILE…` (`readDocument`: the
  frontmatter and each `##` section of a file that is no unit, headings matched exactly),
  `project feature FILE…` (`readFeature`, one reading per `*.feature.md` in argument
  order, with no KB root: the id `criteria-have-tests.sh` gives it (`frontmatterId`: its
  frontmatter split as `yq --front-matter=extract` splits it, so a CRLF or spaced `---`
  still opens it), the title of its first
  `# ` line without a leading `{id}:`, `**Priority:**` and `**State:**` as written or
  `null`, each criterion line of its Acceptance criteria section, found by section id
  and read as the rule reads it (`acceptanceCriteriaLines`: a line in an HTML comment
  counts, a line in a fenced block counts, a `\r` line end is ignored), keyed by the
  `AC-n` written on it and never by position, and in `untraceable` the number the rule
  gives each criterion line with no key, which `plugin/test/deriver/03-feature-read.sh`
  holds equal to `criteria-have-tests.sh`'s findings; no file or another file is a
  usage error, a missing one exits 3),
  `project features [--lines] [TEXT…]` (`listFeatures`: every `*.feature.md` under the
  spec root but `_migration/` and templates, read by `readFeature`, as
  `{id, title, path, priority, state}` sorted by id then path; with a text, those whose
  id or title holds it, in any case, several words joined by one space; `--lines`
  prints `{id}  {title}  [{priority}]  {state}` per feature instead of JSON, `none` for
  a missing value, and nothing when none matches, which is what
  `plugin/base/bin/features.sh` prints; a spec root that is no directory exits 5)
  and `project stack-skills FILE` (`selectSourceSkills` over `{stack, skills}` sources
  the Factory read from git). The roots come from `SDD_KB_ROOT` and `SDD_SPEC_ROOT`;
  `test/project-commands.test.ts` covers each command, `test/feature-read.test.ts`
  the feature read and `test/feature-list.test.ts` the feature list.
- **Remap.** `src/remap/` is the half of INSPIRE Factory's remap that reads the KB, and
  `deriver.js remap` prints it as JSON for the Factory, which keeps the half that scans
  citations, rewrites code and commits. `remap reading [--before DIR] [--after DIR]` reads
  the project in the working directory: its renamed screens, its bound actions, the claims
  of its screens before the rename, and the claims whose fingerprint a link conversion
  changed between the two trees. `remap bound-actions [--paths FILE]` prints the bound
  actions alone. `remap binding-candidates --sources FILE [--paths FILE]` takes the versions
  of the binding profile as a JSON list of texts and prints, for each binding claim, the
  fingerprint each version gave it under the old rule and under the current one. The
  Factory finds the trees and the versions in git; nothing here runs git.
- **Roots.** `readKbRoots` reads `SDD_KB_ROOT` (default `inspire_kb`) and `SDD_SPEC_ROOT`
  (default `$SDD_KB_ROOT/01_spec`), as `plugin/base/bin/_lib.sh` does. The deriver never
  reads `.inspire/emanate.yml`.
- **Untrusted checkout.** The deriver runs in a project's checkout. `deriveCommand`, which
  `scanKb` and `deriveUnits` use to derive each unit in its own process, passes Bun
  `--config=/dev/null` and `--no-env-file`, and so does `derive.sh`: a `bunfig.toml` (a
  `preload`, say) or a `.env` committed in the project never runs or configures anything.
  Run from the source, `deriveCommand` names `src/derive.ts`; run from the built file, it
  names that file.
- **Reading the KB.** No review rule, `jq`, `yq` or digest executable is needed. A section is found by its section id, never its label, as in
  INSPIRE 0.15.0 and later: `## ENT4: Campos` is an entity's Fields section. A KB
  document read through `DerivationContext.read` carries its format (the typed
  extension), and `sectionName` resolves each heading through `sectionIds`, the rows of
  `plugin/base/bin/section-ids.tsv`. That file is the only home of the table: `_lib.sh` reads
  it into `SDD_SECTION_IDS`, and the build includes it in `deriver.js`. The legacy shapes `## Fields` and `## Fields: Campos`
  still read as the section; an id from another format, or one not in the table, reads
  as no section; an H3 id resolves only under its parent (`### SCR4: Datos` under
  `## Bindings`). A document read without a format (a stack skill, `stack.md`) matches
  its headings exactly. Every unit is found by its typed extension, in one recursive walk
  of the spec root (`findFrontier`: `*.entity.md`, `*.action.md`, `*.screen.md`,
  `*.component.md`, `*.pattern.md`, `*.layout.md`, `*.bundle.md`, `*.process.md`, `*.store.md`; a `*.template.md` never
  matches), and resolved by id, never by a path built from a directory: a catalog
  entry and a store by its file name without the typed extension (`list.pattern.md` is `list`,
  `portal.store.md` is `portal`), every other kind by its frontmatter `id:`. A KB link is a relative Markdown link
  (INSPIRE `adr-markdown-links` D1, D5): the KB scanner reads it through `parseLinks`
  (`src/kb/parse-links.ts`), and a deriver through `DerivationContext.links`, whose
  `LinkReading` is `markdownReading`. Both find links with `scanMarkdown`, a port of
  INSPIRE's shared reader (`sdd_links`), which D4 makes the reference: frontmatter,
  CommonMark fences and code spans (a span pairs across the lines of one paragraph),
  an embed of a Markdown file (`![text](x.adr.md)`) read as a link and no other image,
  and a wikilink read as text. `test/fixtures/link-syntax/` is INSPIRE's corpus,
  copied from `plugin/test/fixtures/link-syntax/`, and the deriver agrees with every case. A link
  (`[text](../patterns/list.pattern.md)`) resolves by its path, `%XX` and backslash
  escapes decoded, from the linking file (out of the KB too), or from the repository
  root when it starts with `/` (D2), and the target file gives the id (its frontmatter
  `id:`, or its file name without the typed extension); its text is never read as an
  id. A broken link names no id: the derivation refuses it with the site's
  unknown-reference class (`DR-R1` … `DR-R4`, `DR-N2`, `DR-P2`). Fingerprinted text
  follows D8: `fingerprintPayload`, `prose` and process entries reduce a link to a
  specification file (a typed extension, not a template) to its text, so moving the
  file moves no fingerprint; a link in a code span or to any other file stays as
  written. Only the remap's derivation of the KB before a link conversion reads
  wikilinks (`preConversionReading`, see `src/remap/`). A screen's id is `{face}.{slug}`
  (`DR-S2` otherwise, or when no `*.face.md` declares that face): its face, carried
  as `unit.face` and as the plan's `face`, is the first segment of its id, and two
  screens collide only when they derive one route inside one face. A migrated
  project has `<spec_root>/_migration/id-map.json` (`{"screens": {old: new}}`);
  wherever a screen id comes from a link (a navigation target, a navigating
  dispatch outcome, `superseded_by`) an id that no
  screen declares falls back to that map, and the claims, edges and outcomes name
  the new id, so a navigation claim's fingerprint follows the rename. Markdown readers and the relevant domain/screen validations
  live here; Bun's native YAML reader handles frontmatter and Node crypto
  hashes normalized claim payloads. The original INSPIRE derivation fixtures
  are preserved under `test/fixtures/derive-contract/` with their provenance.
  An action that an `api` bundle lists also derives INSPIRE's three binding claims
  (`{action}/binding/route|dispatch|guard`) from the one `layer: backend`
  stack skill whose `## Bindings` is not blank; two such skills are `DR-B1`. When
  that skill exists, `scanApiBundles` reads every bundle of the KB, whatever its
  lifecycle: a bundle whose file name `{id}.{type}.bundle.md` declares no type, a
  type outside `api` · `cli` · `sdk` · `library`, no `id:`, an id that is a type
  word or one other than the file name's (`bundleTypeProblem`) refuses the action
  with `DR-N3`, naming the bundle, and a KB with no `api` bundle refuses it with
  `DR-N4` on `stack.md`. The scan asks only whether the action being derived is listed
  (its id linked, or its module listed whole), never the full member list, so a
  derivation reads the bundles and not every action of the KB. An action that no
  `api` bundle lists (by name or whole module) is private: it derives no binding claim and its contract carries
  `private: true`, so the unit task asks for its service method only and the
  removal of any route, controller method, guard or HTTP test it already has
  (INSPIRE `0240-private-actions-get-no-route`). The
  stack skills (`selectStackSkills`) are the skills under `.claude/skills`
  (`listProjectSkills`) whose frontmatter `stack` is in `stack.md`'s `profiles`, or
  is the `language` such a skill names. Each claim hashes only the table rows
  of that section its action selects (`readBindingRule`, `bindingClaimParts`),
  never its prose or links, so rewording the section moves no fingerprint
  (INSPIRE design D-BIND-2, D-BIND-3). The rows come from `### Routes`,
  `### Plurals` and `### Guard` when the section has any of them, else from
  every table of the section. route: the row keyed by the verb, else the `*`
  and `* with id` rows · the row keyed by the entity, else `*` · the input
  names; dispatch: the route's parts; guard: the roles or `public` · the
  route's parts · the rows keyed `actor(…)`, or the `public` row. The
  derivation keeps the action's entity, verb, inputs and roles on the context
  (`binding`) for the remap. The section may name the **guard owner**, as INSPIRE
  ticket 0230 decides: the one action that builds the guard code, on a line that starts
  with `**Guard owner:**` in any part of `## Bindings` outside a fenced block. Its id is
  the first backticked token, or else the rest of the line, with `::` read as `.`
  (`readGuardOwners`). A guarded action, one whose guard is not public
  (`isGuardedAction`: today an `actor(…)` precondition), requires the owner with one
  ordering edge, so the planner builds it after the owner and, through the owner's own
  edges, after the session, users and memberships the guard reads. The owner is an
  action, so an owner whose `requires:` reaches a guarded action is a cycle the planner
  refuses with `PR-11`; a public action and every other unit gain no edge. The contract
  of each guarded action and of the owner itself carries `guard_owner`, the owner's
  dotted id (`deriveGuardOwner`, which reads the profile `deriveBindings` found, also for a private action: an owner no `api` bundle lists still builds the guard). The
  line is never a binding row, never hashed and moves no fingerprint, so an owner
  already realized is not built again. Unless the guard code already exists, a project
  names an accepted action that is not yet realized, or re-emanates it. An owner line
  that names no action, one that names a guarded action, or a `## Bindings` with two
  such lines refuses each
  guarded action with `DR-B2`, aimed at the profile, as INSPIRE's `guard-owner.sh`
  reports before a run. The `binding-*` fixtures originate here. The contract carries only the claims,
  and the unit task (`buildUnitTask`) asks for the route, controller method and guard
  when a unit has binding claims. When the contract names a guard owner, a guarded
  action is asked for its route and controller method and to apply the guard the owner
  builds without changing it, and the owner's own task (an update holding it too) is
  asked to build the guard.
  A layout (`{name}.layout.md`) derives one claim per `## Geometry`
  and `## Breakpoints` row, keyed by its first two cells with spaces as dashes
  (`{layout}/geometry/{element}/{property}`, `{layout}/breakpoint/{range}/{region}`;
  breakpoint rows sharing a range and a region are one claim), and requires the
  pattern its `**Pattern:**` names. A screen requires every layout
  its `**Layout:**` line names and, whenever it exists, its face's shell: the layout
  its `*.face.md` names in `shell_layout:`, `shell` by default (`shellLayoutOf`).
  A shell (any layout a face names, or `shell` when the KB has no face) adds
  `{layout}/mount/every-route`, and the unit task asks for it to be
  mounted at the application's root; `cite-claims` says only a test that renders the
  application's router cites it. Payloads follow INSPIRE's `derived-contract.md`;
  the layout fixtures come from INSPIRE's emanate-derive set.
  A screen's `## Bindings` may open with `### Parameters` (Key · In · Type ·
  Required · Notes), as INSPIRE 0.14.0 defines it: each row is a
  `{screen}/param/{key}` test claim, `route.path` lists the `path` parameters in
  row order and `route.default` appends one `/{key}` segment each. A
  ``param `{key}` `` token fills a data or navigation row's `params` and
  canonicalizes a navigation target or navigate outcome to
  `nav:{screen}({key},…)`. `DR-S13` refuses a malformed row, `DR-S14` a token
  the screen, or the transition's target, does not declare, and a state's
  `When` may anchor on a parameter key. A screen without the table derives as
  before, every fingerprint included; the fixtures come from INSPIRE's
  emanate-derive set.
  A bundle (`{bundle}.{type}.bundle.md`) groups actions; its id is `id:`, or, without
  one, the file name without its type (`bundleNameId`). It is refused with `DR-N3`
  for the same type problems as above. Its members are every action of
  each module entry under `## Actions` (`[auth](../_modules/auth/auth.module.md) (whole
  module)`) and each linked action,
  deduplicated and sorted, carried as `members`, with `unit.package` from its
  frontmatter. It requires every member and makes exactly one claim,
  `{bundle}/mount/every-action`, whose payload is the comma-joined members and the
  package, so adding a member moves this one claim and the planner schedules the
  bundle after the new action. A bundle without `package` is `DR-N1`; an entry that
  resolves to no module or action, or no entry at all, is `DR-N2`. An action's own
  binding claims never move to the bundle. The unit task says the bundle's run
  changes test files only and asks for one test that starts the package's
  application and checks it exposes every member.
  A `cli` bundle (`deriveCliCommands`) also carries `commands`, one `{action, command}`
  per `## Actions` entry in file order, the command being the words after the link
  (`entryCommand`), and makes one claim per entry after its mount claim,
  `{bundle}/command/{action}`, whose payload is `command`, the command, the action's
  sorted input names, its output entity and its sorted output field names
  (`commandClaimParts`). An entry with no command is `DR-N5`, a whole-module entry
  `DR-N6`, a command used twice `DR-N7` and an action with an `actor(…)` precondition
  `DR-N8`, each naming the bundle and the entry. Its unit task asks for the commands,
  built as the backend skill's `## Commands` section says, and a test that runs each
  one, instead of the test files only.
  A component (`{name}.component.md`) requires the components it is built from: one ordering
  edge per link on its `**Components:**` line and one edge with `ordering: false` per link on its
  `**Deferred components:**` line (a component on both lines keeps the ordering edge, and a
  component never requires itself). A link to no component entry names no id, so it makes no
  edge, as on a pattern. `requires` feeds no claim payload, so neither line moves a fingerprint
  and a built component that gains one is not planned again. A component with neither line
  derives as before.
  An entity's datastore follows INSPIRE's `adr-entity-datastore` (D2, D5): `stack.md`'s
  `datastores:` maps a datastore id to a stack id and `default_datastore:` names one (a
  single entry is the default); the entity's `datastore:` field, or the default when it
  names none, is carried as `unit.datastore`, also on a refusal, and on each of an
  action's `entities` as `datastore`. Without `datastores:` nothing is carried and every
  contract derives as before. Only an entity outside the default claims
  `{module}.{entity}/datastore` (oracle `store`, payload `datastore`, the datastore id, its
  stack id) after its invariants, so declaring `datastores:` rebuilds only the entities
  placed outside the default, and changing `default_datastore:` alone moves no claim.
  `DR-D3` refuses an entity whose datastore is missing with two or more and no default,
  names one `stack.md` does not declare or names one without `datastores:`, falls to a
  `default_datastore:` that is not declared (or is set without `datastores:`), or maps to a
  stack id not in `profiles:` or served by no skill with a `## Persistence` section. An
  action whose entity cannot be resolved carries no `datastore` for it: the entity's own
  refusal blocks the plan. `test/fixtures/entity-datastore/` is INSPIRE's validator
  corpus, copied unchanged.
  An entity whose rows live inside another entity's row follows INSPIRE's
  `adr-embedded-entity`: its `embedded_in:` names the parent, carried as
  `unit.embedded_in` and on each of an action's `entities` as `embedded_in`. Its
  `unit.datastore` is the parent's, it requires the parent with an ordering edge, and it
  claims `{module}.{entity}/embedded` (oracle `store`, payload `embedded`, the parent's
  id, the stack id of the parent's datastore or empty) in place of a datastore claim,
  since it has no table. The parent's contract does not change. `DR-D4` refuses a parent
  with no document or the entity itself, a parent that is itself embedded, a
  `datastore:` other than the parent's, and `unique` or `immutable` on a field other
  than `id`. The contract deriver hands the solver `embeddings`, and the unit task tells
  the entity's unit to add its columns to the parent's table and create none. An entity that
  was built before keeps its old table, and the code of the units that use it, untouched:
  their claims do not change, so nothing re-plans them, and moving that code is the cutover
  of an entity that changes place, which this change does not plan. The plan says so instead,
  as warning `PW-1` (`findEmbeddingMoves`), naming at most ten of the built units that require
  the entity and counting the rest; a run prints each plan finding before it starts.
  A process (`{process}.process.md`, id `{scope}.{process}`) claims, in this order,
  `{process}/trigger` (the `## Trigger` prose; absent or empty is `DR-P1`), then for
  a process scoped to a face (its id's first segment is a face) that states one,
  `{process}/runs` (`once per tab` or `once per device`; any other value, or
  `## Runs` on a process not scoped to a face, is `DR-P3`), one
  `{process}/before/{action}` per `## Before` entry, one `{process}/step/B{n}` per
  keyed `## Behaviour` step, and one `{process}/after/{action}` per `## After`
  entry. A before or after payload is the action, the comma-joined actions of the
  entries above it in that section and the entry's prose, so reordering them moves
  their claims; an entry that links no action, or one already linked in that
  section, is `DR-P2`, and a `None.` entry is no entry. Its `## Requires` actions and
  its before and after actions are `requires` edges, never claims; `## Affects` is
  carried and makes no claim. A face process also requires its face's store when its
  trigger or a step names a store key (``before store `k` ``, ``set store `k` ``,
  ``clear store `k` ``), and every screen and component a step links, so it is built
  after them. Its face-only triggers and steps (INSPIRE `inspire-process`
  `references/face-processes.md`) are prose, carried in the trigger and step claims. A process is accepted like the domain
  (`lifecycle: accepted`) and takes the backend profiles, unless it lives under
  `_faces/{face}/_processes/`: then the planner gives it that face's profiles
  (`src/planner/`). A face is never a unit.
  A store (`{face}.store.md`, INSPIRE `adr-face-store`) is its face's id and carries
  `unit.face`; the planner gives it that face's profiles. It claims, in this order,
  each `## Server keys` row's `{face}/store/{key}/load` (action id · `start-up`,
  `first-read` or `on-change:{key}`) and, when its `On error` is not `—`,
  `{face}/store/{key}/on-error`; each `## Client keys` row's
  `{face}/store/{key}/initial` (type name · initial, empty for `—`) and
  `{face}/store/{key}/persist`; then `{face}/store/on-error/{class}` per `## On error`
  row. An outcome is `keep`, `clear` or `nav:{screen-id}`. It requires its server
  keys' actions without ordering on them (it builds against their contracts, so
  the store, the shell and the screens never wait on the actions in series).
  `DR-K1` refuses a store whose face no `*.face.md` declares, naming the closest
  face when one is near, or two stores of one face; `DR-K2` a keyless or duplicate key, a value outside a closed
  vocabulary, or an `on change of` naming no other key or closing a loop.
  A screen and a shell share their bindings (`deriveBindingRows`,
  `validateBindingRows`). A data row ``store `k` `` carries `store:k` in place of the
  action id; a dispatch cell may hold several outcomes joined by `; ` and split only there, so a `;` inside a part stays in it (at most one
  navigate or `state`, else `DR-S8`), canonicalized and joined with `;`, among them
  ``set store `k` `` (`store-set:k`) and ``refresh store `k` `` (`store-refresh:k`),
  on success only; a navigation row's optional `Then` column
  (``set store `k` from param `p` ``) carries `then` (`store-set:k<-p`, or `none`)
  and enters the navigation claim's payload only when declared, so a KB without a
  store keeps every fingerprint. Each form requires the face's store; a key the store
  does not declare, a `refresh` of a client key or a `Then` on a server key is
  `DR-K3`. A layout carrying `## LAY8: Bindings` is a shell that binds data: its face
  is the one its `faces:` frontmatter names (every face when absent, and anything
  but one face is `DR-K4`), it derives `{layout}/data|dispatch|nav|state/{key}`
  claims after its breakpoints and before its mount claim, refuses `### Parameters`
  (`DR-S6`), and its edges to screens and to the actions it binds never order the
  plan: every screen of the face is built after its shell, so a shell that waited on
  an action would hold back every screen of the face, and it builds against the
  action's contract instead, like the store. A screen still waits on its own actions. The unit task of a store points the agent at
  the `## Store` section of the frontend stack skill.
