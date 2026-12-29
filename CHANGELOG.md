# Changelog

What each INSPIRE release changed. **The convention starts at 0.9.0** — releases
0.1.0 through 0.8.0 are not back-filled, and their record is the commit history.

Each section leads with what an existing project must do, then what the release
ships: **Breaking for existing vaults**, **Added**, **Changed**, **Fixed**, in
that order, and a release omits any heading it has nothing under. Versions are
the runtime identity in `plugin/.claude-plugin/plugin.json`, which
`/inspire:init` freezes into a project's `.inspire.lock`.

## 0.33.0 — 2026-12-22

Upgrade with `/inspire:update`. The framework stack skills carry more coding rules, so new
code in a NestJS, React, Angular, iOS or Android package is written and reviewed against
them; code already built is not rebuilt for it. A project that edited one of those skills
is asked about each file both sides changed, as for any shipped file. The review now
reports a layout header line that nothing reads: rewrite it as prose, move it into a
section, or delete it. A misspelt label such as `**Component:**`, where the layout lacks
`**Components:**`, is an error, and the pre-PR hook blocks `gh pr create` until the label
is fixed. The review also warns about each action that nothing calls; the warning blocks
nothing. A feature can now have a file of test cases beside it. Nothing changes for a project
that writes none, except one `info` line in the review that counts the features without
cases; it blocks nothing.

### Added

- **The React, iOS and Android skills gain the coding rules they lacked.**
  `inspire-code-react` had one reference, on tests. It now covers layering, props
  contracts, component organisation, client state, effects, rendering and UI states,
  accessibility and security, with worked examples. `inspire-code-ios` and
  `inspire-code-android` gain a testing reference.
- **`inspire-code-nestjs` gains rules on production code**: comments, one object parameter
  per method, environment variables, naming, an English API surface, and an e2e spec for
  every message consumer and scheduled job, not only for controllers. Its testing reference
  adds the matchers a spec never uses and asks each spec to account for every injected
  collaborator.
- **The review reports a layout header line that nothing reads.** A layout takes four
  header lines, `**Purpose:**`, `**State:**`, `**Pattern:**` and `**Components:**`, between
  its title and its first section. Any other `**Label:**` line there declared nothing and
  passed the review, so an author who copied a line from a pattern or a screen learnt it
  had no effect only when an INSPIRE Factory run failed. `sections-present.sh` now reports
  it by its label, with the four lines a layout takes: a warning, or an error when the
  label is within two edits of one of them that the header does not carry, a misspelling
  whose line is missing. A word near one the header has, such as `**Date:**` beside
  `**State:**`, is only a warning. The error blocks the pre-PR hook, and its text holds no
  line number, so INSPIRE Factory, which compares review errors by text, does not take it
  for a new one when a line is added above.
  The four lines are listed once, in `.inspire/bin/header-lines.tsv`, so a line added to
  the format is accepted with no change to the rule. Lines inside sections, such as the
  variant bullets of LAY5, are not header lines.
- **The review warns about an action that nothing calls.** `action-reachable.sh` reports an
  action that no bundle lists, by itself or through its whole module, that no screen,
  shell, store, process or `**Guard owner:**` line uses, and that no reachable action
  names in `requires:`. A private action that something calls is not reported, and an
  action only mentioned, in a `Notes` cell or a paragraph, is not called. It is a
  warning at every lifecycle, since an action is often written before the screen that
  calls it. If something runs the action, declare it: list a command in a `cli` bundle, and
  give queued, scheduled or start-up work a process that requires it. Delete the action
  only if nothing runs it. A superseded action is not reported,
  and a superseded artifact does not count as a caller.
- **A feature can have a file of test cases.** `{use-case}.cases.md` sits beside
  `{use-case}.feature.md` and fixes the data each acceptance criterion is checked with: the
  actors, the data each case starts from, and one table of cases with the columns `AC`,
  `Case`, `Data`, `Expected` and `Level`. Without it, each agent that checks a criterion
  chooses its own data. The file is `draft` until a person reviews it, then `reviewed`. It is
  opt-in per feature. The format, a template and an example are in `inspire-feature`
  (INSPIRE-69).
- **The review checks a cases file against its feature.** `cases-match-criteria.sh` runs
  inside `review.sh`. It reports a criterion with no case, a case that names a criterion the
  feature does not have, a level outside `api` and `browser`, a case id used twice, and a
  cases file beside no feature. A reviewed file keeps `ac_sha256`, the hash of the criteria
  at the review, which `cases-match-criteria.sh --hash` prints. The hash covers the whole
  `Acceptance criteria` section, so when anything in it changes the review reports the cases
  as out of date until a person reviews them again. Ticking a criterion's checkbox, wrapping
  a line again or adding an HTML comment on lines of its own does not change the hash, and
  the hash is the same in every locale. A row or a criterion inside such a comment does not
  count. The findings are warnings on a `draft` and errors on a `reviewed` file, so
  only reviewed cases block a pull request. Two `info` lines name the features without cases
  and the files still in draft; a run on one feature file without cases says nothing. In
  every output language the heading `## Cases` and the headers `AC`, `Case` and `Level` stay
  as the template has them.
- **`/inspire-feature cases {feature-id}` drafts the cases of a feature.** It reads the
  feature and the spec files that realize it, never the code or the tests, and writes a
  draft with at least one case per criterion and the questions the spec leaves open. It
  never marks the file `reviewed`: a person reads the cases first, and above all checks that
  the data of each case are possible. `review`, `update` and `delete` follow the cases file:
  it is renamed and deleted with its feature.

### Changed

- **The NestJS rule on deferred work shows a neutral example.** `TODO` and `FIXME` comments
  still name an owner and a ticket or a trigger; the rule is now INSPIRE's own text.
- **The five framework skills keep imported rules apart from INSPIRE's own.** An imported
  section sits between `base:start` and `base:end` comments in `references/`, and the
  skill's `base:` field names the version it came from. INSPIRE's text and `SKILL.md` win
  where they differ from it. No rule of a `SKILL.md` changes: its `## Bindings`, review and
  forbidden-pattern sections, which INSPIRE Factory reads, are the same, and only the code
  examples of the iOS and Android ones move to `references/`. A project may still edit its copy anywhere.
  `_references/stack-skills.md` § Imported rules describes the format.
- **The references are longer**: about 10,000 tokens more in NestJS and in Angular, and
  6,000 in React, read on demand by topic.

## 0.32.0 — 2026-12-15

Upgrade with `/inspire:update`. A layout can now name the components it draws on a
`**Components:**` line, and INSPIRE Factory builds them before it. A shell that already
carries the line needs no edit; a shell that draws a catalog component it does not list
should add it. The deriver changed, so INSPIRE Factory 0.33.0 requires this release, and
earlier Factory releases refuse it.

### Added

- **A layout names the components it draws on `**Components:**`.** The shell draws its
  persistent controls itself (an avatar, a sign-out confirm dialog), but a layout's format
  had no line for them and the deriver read only `**Pattern:**`, so INSPIRE Factory could
  build the shell before those components, or in another run, and its agent could not
  read their claims. The deriver now turns each link on a layout's `**Components:**` line
  into an ordering `requires` edge, as it does for a pattern's and a component's. A
  layout has no `**Deferred components:**` line, since no component waits for a layout.
  The edge moves no claim fingerprint, so a built shell that gains the line is not
  rebuilt for it. The layout template, the layouts README, `inspire-screens` and
  `derived-contract.md` define the line.

## 0.31.0 — 2026-12-14

Upgrade with `/inspire:update`. A NestJS project that copied `check-schema-names.mjs` or
`oxlint-escape-hatches.mjs` into its package is offered the
`0.31.0-gate-scripts-in-inspire-bin` migration: it points the `lint` script and
`jsPlugins` at the scripts INSPIRE now installs in `.inspire/bin/`, and deletes the
copies. Accept it, or `profile-gates-installed.sh` fails the pre-PR hook until the
config points there.

### Changed

- **The schema-name check and the escape-hatch plugin run from `.inspire/bin/`, never
  from a copy in the package.** Both moved out of the skills' `references/` into
  `.inspire/bin/`, which `/inspire:update` keeps current. A copy in the package was
  checked by the project's formatter, so a project whose format config differs from
  INSPIRE's style (single quotes, a line width of 120) failed its format check, and
  INSPIRE Factory's base check stopped every run before any unit. The copy never got
  INSPIRE's fixes either. `inspire-code-nestjs` now gates `.inspire/bin/check-schema-names.mjs`
  in `package.json` and `.inspire/bin/oxlint-escape-hatches.mjs` in `.oxlintrc.json`, so
  a config that runs a copy fails `profile-gates-installed.sh` as one that runs nothing
  does. The `0.31.0-gate-scripts-in-inspire-bin` migration repoints a project that had
  them installed; the update warns a config that has neither, with its own path to
  `.inspire/bin/`. oxlint resolves a `jsPlugins` entry from the config file, so the
  plugin loads from outside the package; a package at the project root lists it as
  `./.inspire/bin/oxlint-escape-hatches.mjs`, since oxlint reads a path without `./` as a
  package name.
- **`/inspire:init` and `/inspire:update` keep `.inspire/` out of the project's
  formatter.** They write an INSPIRE block naming `.inspire/` into the root
  `.prettierignore`, as they do in `.gitignore`, and keep the operator's own lines.
  Prettier and oxfmt both read it, so a format check run from the project root no longer
  checks the files INSPIRE ships, which follow INSPIRE's style and not the project's.

## 0.30.1 — 2026-12-11

Upgrade with `/inspire:update`, and install Bun (https://bun.sh) on every machine that
runs the review, the INSPIRE hooks or `/inspire:migrate`. The deriver now reads every
link of the KB, and it runs on Bun: a script that reads a link stops with exit 127 and
says how to install it when Bun is missing, and stops with exit 2, naming the file, when
the deriver fails on it. A rule never passes a file whose links it could not read.

The review now derives every unit, as INSPIRE Factory does, so an `accepted` or `stable`
unit that the Factory refuses reports an error where it reported a warning or nothing, and
the pre-PR hook blocks until it is fixed. The update finds those units and offers to fix
them (the `0.30.1-review-derives` migration): it keys unkeyed `## Behavior` steps by
itself, and runs the skill that writes each other file, which asks for what only the
author knows. Without Bun it says so and offers the migration again at the next update.
INSPIRE Factory requires this release.

### Breaking for existing vaults

- **The review reports as an error what INSPIRE Factory refuses.** The review now
  derives the contract of every unit with the deriver (`derive-refusals`) and reports
  each refusal with its class and its remedy: an error on a unit at `accepted` or
  `stable`, a warning on any other. Five classes that were warnings at every lifecycle
  follow the same rule now: no `B{n}` key on the first `## Behavior` step (`OS-A1`), no
  `## Preconditions` or `## Postconditions` (`OS-A3`, `OS-A4`), no `Constraints:` line
  on `id` (`OS-E1`) and prose or unkeyed `## Invariants` (`OS-E3`). INSPIRE Factory
  already refused a unit in any of them before a run; the review said so only in a
  note. A unit at `draft` still gets a warning.
- **The rule `head-referents` is removed**, and `keys-present` and
  `constraints-mechanics` report less. The deriver is the one implementation of the
  entity, action and cross-artifact classes (`OS-E*`, `OS-A*`, `OS-X*`), so their
  findings now carry `"rule":"derive-refusals"` and end with `— remedy: …`.
  `keys-present` keeps the use-case classes (`OS-F1`–`OS-F4`) and
  `constraints-mechanics` keeps `W-1`. A script that filters findings by rule name
  needs the new name.

### Added

- **The deriver answers what INSPIRE Factory asks about a project.** `deriver.js project`
  prints the accepted units (`frontier`), the stack ids of each layer (`layer-profiles`),
  the source root and datastores of `stack.md` (`stack`), the files that hold a wikilink
  (`wikilinks`) or a broken link (`link-problems`), the frontmatter and sections of any
  Markdown file (`documents FILE…`) and the stack skills among a set of sources
  (`stack-skills FILE`). INSPIRE Factory reads no Markdown of its own: every answer comes
  from the deriver the review runs.
- **The deriver reads a KB for INSPIRE Factory's remap.** `deriver.js remap` prints what
  the remap needs to know about a KB before and after `/inspire:migrate`, so INSPIRE
  Factory no longer reads the KB with code of its own. A project does not call it.

### Changed

- **One program reads the links of the KB.** The review rules and `/inspire:migrate` each
  parsed links with their own code, and the deriver with a third. Now the rules ask the
  deriver for the links of a file, and the conversion of `/inspire:migrate` asks it where
  each link starts and ends. No link resolves to another file than before, and a
  conversion writes the same files. `review.sh`, the rules that read a link and
  `/inspire:migrate` need Bun; a rule that reads no link does not. `review.sh` reads the
  links of the whole KB in one deriver run before its rules start, so the review is not
  slower than before. Converting a large KB takes longer, because the conversion starts the
  deriver once for each file it changes.
- **`review.sh` exits 2 when a rule could not give a verdict**, and says which: a rule
  whose deriver failed on a file stops and names the file, and is never read as a pass.
  The pre-commit hook blocks the commit when the review exits 2 or 127 (Bun missing), and
  shows why, where it used to let it through.
- **A refused unit whose frontmatter does not parse is an error at every lifecycle.**
  Its lifecycle could not be read, so the review no longer takes it for a draft.
- **`/inspire:update` says when it could not count wikilinks.** Without Bun it warns that
  the wikilinks of `inspire_kb/` were not counted, where before it always counted them.
- **The section ids are one file**, `.inspire/bin/section-ids.tsv`, which the rules read
  and the deriver includes when it is built. Nothing changes for a project.

### Fixed

- **A unit with translated table headers derives like its English twin.** The deriver
  recognised the header row of an action's `## Entities` and `## Inputs` tables by its
  English text, so a KB written in another language got its header read as a field
  (`DR-T1`) and lost the `Required` column of its inputs. It now recognises a header by
  its place in the table.

## 0.30.0 — 2026-12-09

Upgrade with `/inspire:update`. Nothing else is needed to keep working. To derive a unit's
contract in the project with the new `.inspire/bin/derive.sh`, install Bun
(https://bun.sh); the review and every other script work without it.

### Added

- **A project can derive a unit's contract with no INSPIRE Factory checkout.**
  `.inspire/bin/derive.sh <kind> <id>` prints the `inspire.derived-contract/1` that INSPIRE
  Factory builds the unit from, and its refusals with their remedy: exit 0 derived, 4
  refused. It runs `.inspire/bin/deriver.js`, the deriver that moved here from INSPIRE
  Factory, built into one file with no dependency to install. It needs Bun, and says so
  with exit 127 when Bun is missing. It reads `SDD_KB_ROOT` and `SDD_SPEC_ROOT` as every
  script in `.inspire/bin/` does, and it does not read `.inspire/emanate.yml`: a project
  that names its KB with `factory.kb_root` sets `SDD_KB_ROOT` to derive here. The review
  does not run it yet, so a spec that passes the review can still be refused at derive.
- **Each release carries the deriver as an asset**, `deriver.js`, the same file the plugin
  ships. INSPIRE Factory bundles it from there.

## 0.29.0 — 2026-12-03

Upgrade with `/inspire:update` before you upgrade INSPIRE Factory to a version that builds
the commands of a `cli` bundle. Each entry of a `cli` bundle now names its command: the
update offers the `0.29.0-cli-bundle-commands` migration when a `cli` bundle needs it,
which runs `/inspire-face type` and asks the command of each action. A project with no
`cli` bundle has nothing else to do.

### Breaking for existing vaults

- **Each entry of a `cli` bundle names its command.** An entry links one action and
  writes its command after the link: `- [auth::user::invite_by_link](…) — superuser
  invite`. An entry with no command, a whole-module entry, a command used twice in one
  bundle and an action with an `actor(…)` precondition are `spec-identity` errors, and
  INSPIRE Factory refuses the run (`DR-N5` to `DR-N8`). A command runs with no caller, so
  an action that needs one cannot be a command yet. Run `/inspire-face type` to name the
  commands.

### Added

- **A `cli` bundle's unit builds its commands.** The bundle has one claim per entry,
  `{bundle}/command/{action}`, beside its mount claim. Its payload is the command, the
  action's input names and its outputs, so renaming one command rebuilds only that
  command. The actions stay private services, and the bundle's run writes the command
  code and its tests in the application its `package` names, which may be the API's own
  executable. `/inspire-face add bundle` and `/inspire-face type` ask for each command.
- **`inspire-code-nestjs` says how a command is built and tested**, in a new
  `## Commands` seed, kept in `references/commands.md` so that only the unit of a `cli` bundle
  reads it: one `src/cli.ts` entry point that boots the application context, one
  command class per action that calls its service, inputs as `--options`, outputs as one
  line of JSON on stdout, usage errors with exit code 2, refusals as `{code}: {message}`
  with exit code 1, `--help`, and an e2e test per command. A project with a `cli` bundle may edit it, as it
  does `## Bindings`.

## 0.28.0 — 2026-12-02

Upgrade with `/inspire:update`. Nothing else changes for an existing project.

### Fixed

- **A validator no longer misreads a large section or list as missing.** Nine
  scripts under `.inspire/bin/`, the pre-commit hook and the visor launcher tested a condition by piping into `grep -q`, or into
  an `awk` that exits at its first match, under `pipefail`. Once the text written into
  the pipe passed 64 KiB, the writer was cut off, and a condition that held read as
  false: a screen's hover check skipped on a large screen, a face's exposure, a bundle
  or a stack profile reported as undeclared, a guard owner's `## Bindings` read as
  empty. Each check now reads its input to the end, and the rule is written in
  `.inspire/bin/_lib.sh` for anyone who reads the validators.

## 0.27.0 — 2026-12-01

Upgrade with `/inspire:update` before you upgrade INSPIRE Factory to a version that reads
bundle types. Bundles now carry a type, and only an `api` bundle gives its actions a route:
the update offers the `0.27.0-bundle-types` migration when a bundle needs it, which runs
`/inspire-face type` and walks the bundles one at a time with you. Rename each bundle to
`{id}.{type}.bundle.md` (`api`, `cli`, `sdk` or `library`), and check that every action
a client calls sits in an `api` bundle. An action that no `api` bundle lists loses its
route, controller and HTTP tests on the next Factory run. Until every bundle has a type,
and while a backend with `## Bindings` has no `api` bundle, the Factory refuses the run.

A project on the `nestjs` profile copies `check-schema-names.mjs` from the
`inspire-code-nestjs` skill's `references/` into its package and runs it in the `lint`
script after oxlint. Until then `profile-gates-installed.sh` fails the pre-PR hook, and
`/inspire:update` warns when the source root's `package.json` does not run it. Before
you turn it on, rename every DTO class name the package already declares more than once,
or `lint` fails and INSPIRE Factory's base check stops every run: `/inspire:update` lists
each such name with its files while it warns.

### Breaking for existing vaults

- **A bundle's type is in its file name, and only an `api` bundle routes its actions.**
  A bundle's file is `{id}.{type}.bundle.md`, type `api`, `cli`, `sdk` or `library`,
  read from the end of the name, with no default; an id is never a type word. Only an
  action that an `api` bundle lists has route, dispatch and guard claims; every other
  action is private, a service method that other actions and processes call, so a
  start-up action called by a process no longer gets a public route.
  `spec-identity` reports a bundle with no type, an unknown type, no `id:`, an id that
  is a type word or differs from its file name, and a backend with `## Bindings` and no `api`
  bundle. `derived-contract.md` adds the refusals `DR-N3` and `DR-N4` and the contract
  field `private: true`, and `adr-kb-structure` D6 amends R1 and adds R5.
  `/inspire-face add bundle` asks the type, and the new `/inspire-face type` pass types
  existing bundles, offers one `api` bundle per module and, before it writes, counts the
  built actions the next Factory run rebuilds. `/inspire:update` offers it as
  the `0.27.0-bundle-types` migration.
- **The NestJS skill gates a check that DTO class names are unique.** `@nestjs/swagger`
  names each schema in the OpenAPI document after its class and keeps only the first
  class of a name, so two units of one INSPIRE Factory run that each wrote an
  `AddressRequest` left `/api/docs` showing one shape for both, while the API behaved
  correctly and every test passed. `references/check-schema-names.mjs` reads every
  non-test `.ts` file under `src/` that imports `@nestjs/swagger` or is a `.dto.ts` or
  `.entity.ts` file, and fails naming each class name declared in more than one of them.
  It runs in the `lint` script, which INSPIRE Factory runs on every unit, also after the
  unit merges the work of the units before it, so the second unit renames its class
  before it merges. The skill's `gates:` requires `check-schema-names.mjs` in
  `package.json`.

## 0.26.0 — 2026-11-30

Upgrade with `/inspire:update`, then run `/inspire-workspace review`: an `accepted`
action that touches a `draft` entity now fails it (`touched-entity-lifecycle`). Promote
each entity it names to `accepted` with `/inspire-domain promote`, and fix what its own
rules then report as errors, such as an entity with no `id` row (`OS-E2`).

In a React project on `@tanstack/react-query` 5.102.0 or later whose face store loads a
`start-up` key with `queryClient.ensureQueryData`, the update offers to rewrite it to
`queryClient.query` (the `0.26.0-react-start-up-query` migration) and runs the face's
unit tests; review the changed files and commit them with the update. On an older
version nothing changes.

The update now offers each release's one-off change as a migration, once. The update
that crosses its release offers it, and it stays in `.inspire/migrations-pending` until
it is applied, skipped or found nothing to do, so an update cut off half-way offers it
again on the next run; commit that file with the update. A skipped migration is not
offered again. This is new in this release: the e2e template database change of 0.24.0,
which its notes said every update would offer again, is no longer offered to a project
already on 0.24.0 or 0.25.0; apply it by hand following `inspire-code-nestjs` § "Each
e2e FILE gets its own database". A KB still on the layered layout gets the ADR split and
the heading-key rewrite from `/inspire:migrate`, at its end.

The review also warns on each line of `00_bootstrap/stack.md` that names an action
outside `## Bindings` (`stack-prose`), and on each face process with no `## Runs`. Both
are warnings: move a behaviour written in `stack.md` into a face process
(`/inspire-process create {face}/{process}`), and add `## Runs` to the face processes you
have. A face process's `## Runs` is read only by an INSPIRE Factory that ships with or
before this release; an earlier one ignores it.

A NestJS project with actions that carry an `actor(…)` precondition gets one
`guard-owner-missing` warning from `/inspire-domain review`. Name, once, the action that
builds `AuthGuard` and `RolesGuard`, on a `**Guard owner:**` line in the project's
`inspire-code-nestjs` § Bindings. Naming it moves no fingerprint and rebuilds nothing,
so an owner already built is not built again: unless the guard code already exists,
name an accepted action that is not yet built, or re-emanate it.
It orders the build only with an INSPIRE Factory that reads it, which ships with or
before this release.

### Breaking for existing vaults

- **An `accepted` action may touch only entities at `accepted` or later.**
  `touched-entity-lifecycle` checked only `stable` actions, but INSPIRE Factory builds
  `accepted` ones and reads every entity they touch. A draft entity's warnings, such as
  `OS-E2` for an entity with no `id` row, passed review and became a refusal of every
  action touching it at the start of a run. The rule now reports an error on an
  `accepted` or `stable` action whose touched entity is below `accepted`, and
  `/inspire-domain promote` lists those entities when it moves an action to
  `accepted`. `lifecycle-rules.md`, `format-entity.md` and the review references
  follow.

### Added

- **A face process holds behaviour for the whole application.** Renewing a session,
  sending the person to sign-in when the session ends and warning before an inactivity
  limit are face processes, which the face's toolchain builds and tests. A face process
  may start on a time relative to a store key (``1 minute before store `expiresAt` ``),
  on a call refused with an error class or code (``a call refused as
  `unauthenticated` ``), or on the person's inactivity. Its steps may set or clear keys
  of its face's store, open a screen of its face (`with return` keeps the screen the
  person was on), show a design-system component, retry the refused call once, and reach
  `in every tab`. Such a process may link no action. It states `## Runs`: `once per tab`
  or `once per device`, so a renewal runs in one tab at a time. The forms and a worked
  example are in `inspire-process`'s `references/face-processes.md`, `process-shape.sh`
  and `store-coherence.sh` check them, and `derived-contract.md` adds the
  `{process}/runs` claim, the `DR-P3` refusal and the edges to the store, the screens and
  the components a face process names. `inspire-code-react` gains a `## Processes` seed:
  timers from the store, a refused-call listener in `api/`, `navigator.locks` for
  `once per device`, a `BroadcastChannel` for `in every tab`, and fake timers and
  stubbed refusals in the tests.
- **`stack.md` says when its prose is ignored.** `stack-prose.sh` warns on a line outside
  `## Bindings` that names an action of the KB: no unit reads that prose, so the behaviour
  it describes is never built. The warning points at `/inspire-process`.
- **A guarded action is built after the unit that builds its guard** (0230). The binding
  profile's `## Bindings` takes a `**Guard owner:**` line, written once for the whole
  product, naming the one action that builds the guard code: usually an internal action
  that resolves the caller and their roles. Every action with an `actor(…)`
  precondition requires that action with one ordering edge, and so is built after
  everything the owner reaches, the session, the users and the memberships included.
  Its agent applies the guard the owner built instead of stopping on a guard whose
  inputs do not exist yet. Nothing goes in each action's `requires:`. The line is never
  hashed, so naming or changing the owner moves no fingerprint. `inspire-code-nestjs`
  § Bindings says how to write it; `derived-contract.md` § Binding claims states the
  edge, the `guard_owner` contract field and the `DR-B2` refusal.
- **`guard-owner.sh` checks the line before a run.** An owner line that names nothing
  or no unit of the knowledge base, an owner that is not an action, an owner that is
  itself an action with an `actor(…)` precondition, and two `**Guard owner:**` lines
  are errors, since INSPIRE Factory refuses every guarded action on each of them. So
  is an owner whose `requires:` reaches a guarded action, a cycle the planner refuses.
  Guarded actions with no owner named are one warning, and so is an owner that touches
  no entity through itself or what it requires, since it then orders nothing the guard
  reads.
  `review.sh` runs it.

### Changed

- **`## STO4: On error` covers failed loads only, and says so.** A dispatch follows its
  own `On error` cell. `inspire-store` names a face process as the place for what every
  refused call does, and lists a face process's store reads and writes beside a screen's.
- **`/inspire:update` offers each release's one-off change as a migration.** Before,
  every release that needed something more than the file merge — the ADR split, the
  heading-key rewrite, the e2e template database, the React store fixes — added a step
  to the update skill, and every update ran each step's detection. Each one is now a
  file of its own, named after the release that introduced it, and `--mode plan` lists
  in `migrations` only the ones between the project's version and the plugin's. The
  update reads those files and no other. Every migration asks before it writes, and
  the React store's `clear` fix, which applied without asking, now asks too, with
  applying recommended. The update stores the migrations it offers in
  `.inspire/migrations-pending` before it rewrites the lock, and each one leaves the
  file once it is applied, skipped or found nothing to do; a migration the session
  never reached is offered again by the next update. Skipped, a migration stays
  skipped.
- **`/inspire:migrate` ends with the migrations that need the concept KB.** The ADR
  split and the heading-key rewrite read `01_spec/`, so an update leaves them pending
  on a layered KB. After converting the links, `/inspire:migrate` offers every such
  migration when it moved the KB, whatever version the project came from, and the
  pending ones otherwise. A project already on 0.15.0 or later with a layered KB gets
  them there too.

### Fixed

- **A face store no longer loads a `start-up` key with a deprecated call.**
  `inspire-code-react` § Store, a seed the code follows exactly, prescribed
  `queryClient.ensureQueryData`, which TanStack Query 5.102.0 deprecates. A project
  that added `@tanstack/react-query` at its latest version got the deprecation, and a
  type-aware lint gate (`no-deprecated`) refused the store, so the unit could not
  finish. The seed now loads the key with
  `queryClient.query({ ...options, staleTime: 'static' })`, which returns the cached
  data and fetches only when there is none, as before. That call exists from 5.102.0, the
  version that deprecates the old one, so the seed follows the installed version: on an
  older one it keeps `ensureQueryData`, which that version does not deprecate. Nobody
  raises the version, so parallel units never edit `package.json` or the lockfile. The
  `0.26.0-react-start-up-query` migration of `/inspire:update` offers to rewrite the
  call in a store built before when the installed version is 5.102.0 or later. It is
  offered only by the update that crosses 0.26.0, so a project that raises the version
  after that update rewrites the call by hand: each `ensureQueryData` that loads a
  `start-up` key becomes `queryClient.query({ ...options, staleTime: 'static' })`. An
  update run before the dependencies are installed cannot read the version, and keeps
  the migration pending for the next one.

## 0.25.0 — 2026-11-26

Upgrade with `/inspire:update`. In a React project whose face store clears a key with
`queryClient.removeQueries`, the update rewrites the store to the new `clear` rule
(Step 12) and runs the face's unit tests; review the changed files and commit them
with the update. Then run `/inspire-workspace review`: each component entry that
renders another catalog component without naming it gets a
`component used without an edge` warning. Add a `**Components:**` line to it, as the
warning says; the update never writes it for you. Adding the line rebuilds nothing that
is already built. It orders the build only with an INSPIRE Factory that reads it, which
ships with or before this release.

Entities already built are not rebuilt, and their tables get no new `CHECK`. Their
validator tests still cite the moved claims at the same fingerprint, so INSPIRE Factory
counts them as aligned and no run touches them. Such a table still accepts a raw write
that breaks a field's `enum`, `min`, `max`, `len` or `pattern` until its entity is built
again for another reason. Nothing forces the change: a project that wants the `CHECK`s
sooner can add them in a migration of its own, one per claim as
`inspire-code-nestjs` § Persistence names it.

### Added

- **A component names the components it is built from.** A component entry carries a
  `**Components:**` line, the same line and link form as a pattern's, and INSPIRE Factory
  builds every component on it first. A form that holds a `text-field` no longer starts
  before the `text-field` exists. Two components that render each other break the
  circle with a `**Deferred components:**` line in the entry that can be built without
  the other: that one is built first, and the other is built after it and adds itself
  in. The template, `inspire-screens` and `screen-catalog.md` show both lines and when
  each is required.
- **`component-deps.sh` checks the lines before a run.** A circle of components is an
  error that names every entry of it in order and the line each link sits on, and so is
  a link to a file that is not a component entry. A catalog component named in
  `## CMP1: Structure` that neither line lists is a warning, as are a component that
  lists itself and one listed on both lines. A name right after *as*, *like*, *of* or
  *from* compares with a component and is not reported. `review.sh` runs it.

### Changed

- **`derived-contract.md` states the catalog ordering rule in full.** Catalog entries
  order only by an edge one of them declares; the rule no longer rests on an id
  (A17) this repository does not define, and no longer says a component declares
  no edge. A deferred component edge is `ordering: false`, and the planner builds its
  target after the component that defers it. `requires` feeds no fingerprint, so
  adding or moving a link re-emanates nothing.
- **`enum`, `min`, `max`, `len` and `pattern` on an entity field are store claims.**
  `keyed-heads.md` § Oracles moves them from the test oracle to the store oracle, with
  the reasoning, the way `immutable` moved: a rule that only a validator knows is
  invisible to raw SQL and to the next repository, and a unit test of that validator
  read as covering the claim while nothing called it. On an action input the same
  words stay test claims, since no store holds an input. A profile that declares no
  column form for one of them is a rendering hole, and the unit's agent refuses the
  emission. `derived-contract.md` follows. The oracle is not part of a claim's
  fingerprint, so no built unit drifts.
- **`inspire-code-nestjs` renders each of them as one `CHECK`** in the migration that
  creates the column (`char_length(col) BETWEEN n AND m` for `len`, `col ~ '…'` for
  `pattern`, one bound per `min` and `max`), and names the regular-expression constructs
  Postgres reads differently from JavaScript (`\b`, named groups, `\p{…}`, flags), which
  the agent refuses. The request DTO keeps its `class-validator` rule, so a caller still
  gets the validation status with the field named rather than a constraint violation.
  An embedded entity holds them per element, where the array is written.
- **`inspire-code-typescript` gives `matches {pattern}` its SQL form**, `col ~ '…'`, and
  its *Engine notes* name the length and match functions to swap on another engine.
- **`/inspire-config` documents `factory.checks`**, the INSPIRE Factory key that turns
  every check off for a fast run. With `false` the run executes no base check, no unit
  check or citation check and no release check, starts no services, and its agents
  write a test for each claim but never run one, so the release pull request passed no
  check. `true`, the default, changes nothing, and `/inspire-config review` shows the
  Factory's warning when the key is `false`. The table entry is in
  `inspire-config/references/format.md`.
- **`/inspire-config` documents `factory.handoff_model`**, which its table and its
  list of allowed `factory` keys left out.

### Added

- **`plugin/scripts/skill-size.sh` reports a skill too big to load well**: a
  description over 1024 characters, or a description and `when_to_use` over 1536
  together, is an error; a `SKILL.md` of 500 lines or more, a `SKILL.md` body over
  5000 tokens, any other skill file over 10000 tokens, or a line over 768 characters
  (omp's read tool cuts a longer one), is a warning. It is a maintainer tool that
  reads only, and no project runs it; the skills INSPIRE ships
  hold its hard limits.

### Changed

- **`inspire-code-nestjs` keeps its quality gates in a reference**: the `## Quality
  gates` prose moves, word for word, to `references/quality-gates.md`, and the section
  in `SKILL.md` keeps its heading and says when to read it — when changing the lint or
  coverage config, or before suppressing a lint rule. The skill loads about 2,600 fewer
  tokens on every run; the `gates:` frontmatter does not change. A project that edited
  this skill's `SKILL.md` is asked about it during `/inspire:update`.

### Fixed

- **A store key cleared on error is no longer fetched again in an endless loop.**
  `inspire-code-react` § Store emptied a key with a `clear` outcome through
  `queryClient.removeQueries`, and a component that still read the key, such as a shell
  reading `me`, built the query again and fetched it, failing and fetching again for as
  long as the failure lasted. The store's query function now turns a failure of a
  `clear` class into `null` data, so the key reads as empty (signed out, for `me`), the
  cache holds no error and nothing is retried or refetched. Every server key is
  `staleTime: Infinity`, so it is fetched only on its own trigger and on a
  ``refresh store `k` ``, and a `start-up` key is no longer fetched a second time when
  its first reader mounts. `references/testing.md` § Store adds the test that a mounted
  reader of such a key makes one request.
- **`/inspire:update` fixes a store built with the old rule** (new Step 12, React only).
  The specification did not change, so INSPIRE Factory builds nothing again; the update
  finds a `removeQueries` that a `clear` outcome reaches, or a server key without
  `staleTime: Infinity`, and brings the store, its readers and its tests to the rule
  without asking, then runs the face's unit tests and lists every file it changed.

## 0.24.0 — 2026-11-25

Upgrade with `/inspire:update`. A NestJS project whose e2e setup gives its template
database a fixed name is offered the per-run name during the update (Step 10); say
yes, run the e2e suite, and commit the change with the update.

### Changed

- **`/inspire-config review` shows the Factory's own warnings**, word for word, with the
  fix each one gives. The Factory's `check-project.ts` now lists what an `emanate.yml`
  allows but a run would likely trip on; the first warns when the shards of one test
  suite share a phase and the project's services, since the checks of a phase run at
  the same time, and says how to keep them parallel. `/inspire:update` runs the review,
  so a Factory behaviour change reaches the project on its next update. An older
  Factory prints no warnings, and the review shows none.
- **`inspire-code-nestjs` names the e2e template database per run**: the `globalSetup`
  gives it a random suffix, hands it to the test files through Vitest's `provide` and
  `inject`, and drops only its own. Shards of one e2e suite that share a database server
  no longer drop or recreate each other's template. `/inspire:update` offers the change
  to an existing setup (below).
- **`/inspire:update` brings an old e2e setup to the per-run template name** (new Step 10,
  NestJS only): it finds a template database with a fixed name, and on the operator's
  yes applies the `inspire-code-nestjs` rule to it and runs the e2e suite. The factory's
  project file moves to Step 11, where `/inspire-config init` now proposes the shards of
  one suite back in one phase once their setup names its template per run.

### Changed

- **`/inspire-config` knows the INSPIRE Factory's default time limits.** From INSPIRE
  Factory 0.26.0 every run check is stopped at 1800 s when it sets no limit of its own,
  and `run_related` without `run_related_timeout` takes the check's `run_timeout`. The
  setup gets a limit too: `setup_timeout`, a new top-level key in whole seconds that
  needs `setup`, 1800 s when absent. `references/format.md` documents both and the new
  stop line, `The command ran longer than its timeout of <N> seconds, so the factory
  stopped it.`, and validation refuses `setup_timeout` on an older Factory. A project
  whose suite or setup takes longer than 30 minutes with no limit of its own sets one.

## 0.23.0 — 2026-11-24

Upgrade with `/inspire:update`. No hop and no layout change, and a project that embeds
nothing changes nothing. An entity that names `embedded_in:` needs INSPIRE Factory
0.25.0 or later: v0.24.0 and earlier ignore the field and still build the entity's own
table.

### Added

- **An entity can live inside another entity's row** (`adr-embedded-entity`,
  Proposed): `embedded_in: <entity id>` in its frontmatter says its rows are kept in
  the parent's row, with no table of its own, as a columnar store keeps a finding's
  per-sample calls as arrays. It keeps its whole document and lives in its parent's
  datastore, whose `## Persistence` lays the rows out; the shipped
  `inspire-code-nestjs` seed keeps them in one `jsonb` column named with the entity's
  plural. The derived contract carries `unit.embedded_in`, an ordering edge to the
  parent and a `{module}.{entity}/embedded` claim in place of a datastore claim, and
  refuses a contradictory placement as `DR-D4`. The parent's contract does not change.
  An entity that is already built keeps its old table, and the code of the units that
  use it keeps using it: moving that code is a cutover the Factory does not plan yet,
  and its plan warns about each built entity that becomes embedded (`PW-1`).
- **`entity-datastore` checks embedded entities**, as errors at every lifecycle: a
  parent with no document (`embedded-parent-missing`), a parent that is itself
  embedded (`embedded-chain`), a `datastore:` other than the parent's
  (`embedded-datastore`), and `unique` or `immutable` on a field other than `id`
  (`embedded-constraint`). A `references(…)` into or out of an embedded entity is a
  warning (`embedded-reference`). A project that embeds nothing gets no new finding.

## 0.22.0 — 2026-11-20

Upgrade with `/inspire:update`. No hop and no layout change. Review gains a rule,
`type-cells`, that reports the Type cells the INSPIRE Factory refuses to derive: in an
`accepted` or `stable` entity or action they are errors, so a spec the Factory could
not build already now fails review as well. A spec that writes `list<T>` or `record`
needs the INSPIRE Factory release that derives them.

### Added

- **Review checks every Type cell** (`type-cells.sh`, one of `review.sh`'s default
  rules): an entity's `## Fields`, and an action's `## Inputs`, `## Outputs` and the
  entity fields it touches. It reports an empty cell (`type-empty`), a rejected alias
  such as `int`, `bool`, `text`, `varchar` or `numeric` (`type-alias`), a type in
  neither the universal vocabulary nor `00_bootstrap/semantic-types.md`
  (`type-unknown`), and a project type without a universal base (`type-no-base`). Each
  is a warning in a draft and an error once the file is `accepted` or `stable`.
- **`list<T>` and `record` join the universal vocabulary.** `list<T>` holds any type
  but another list (`list<uuid>`, `list<record>`), and a project type may take a
  `list<T>` as its base. `record` is a structured value, declared only in an action's
  `## Inputs` or `## Outputs`, with its fields as rows under it: `buyer.id` for a
  `record` named `buyer`, `items[].quantity` for each record of a `list<record>` named
  `items`. `type-mapping.md`, `derived-contract.md` and `inspire-code-typescript` say
  what each one renders to: `T[]` or JSONB for a list, an object type that is never
  stored for a record.
- **A project's own `list` and `record` keep their meaning.** A bare `list` is not
  universal, so a `list` row in `semantic-types.md` still names the project's type, and
  a project's own `record` row wins over the universal one. Their contracts and
  fingerprints do not move.
- **`type-cells` checks the new types**: `type-record-misplaced` for a `record` or
  `list<record>` among an entity's fields, and `type-record-rows` for a `record` or
  `list<record>` with no field rows, or rows under a list of plain values
  (`codes[].x` under a `list<uuid>`).
- **Shapes written before `record` existed are warnings, never errors**
  (`type-record-legacy`), whatever the file's lifecycle: rows under a `json`, scalar
  or project-typed field, a dotted row with no parent row, a row named `x[]`, and a
  dotted field in an entity. Each warning names the type or row to write instead.

### Added

- **`/inspire-config` proposes the time limits of every test check**: `run_timeout`,
  the limit of the whole suite (the release check, the scaffold and a unit's fallback
  to `run`), and `run_related_timeout`, the limit of the related tests in the units,
  the keys INSPIRE Factory 0.24.0 reads. A check that runs longer is stopped and fails
  with exit code 124 and a line naming the limit, so a test run that never ends no
  longer holds its slot until someone stops the run. It asks how long each whole suite
  takes and proposes three times that, at least `1800` (`3600` when unknown), and
  `900` for the related tests. On a Factory older than 0.24.0 it proposes neither:
  the older reader refuses the keys. `/inspire-config review` warns about a test check
  without them, and `/inspire-config init` adds them to an existing file.

## 0.21.0 — 2026-11-20

Upgrade with `/inspire:update`, then run **`/inspire-config init`**: the INSPIRE
Factory release that requires 0.21.0 does not start a run whose plan has units with
claims unless a test check of `.inspire/emanate.yml` declares its JSON test `report`.
No hop and no layout change, and a knowledge base without a store file changes
nothing. The update re-materializes the skills,
references, templates and validators listed below.

### Breaking for existing vaults

- **Test checks declare a JSON report.** The Factory now passes a unit only when the
  tests that cite its claims ran and passed, which it reads from each test check's
  report. Run `/inspire-config init` after the update: it adds `report` and the
  reporter flags to every Jest, Vitest and pytest check (§ Changed). A run whose plan
  has units with claims and no check with a report stops before it starts. A pytest
  project also needs `pytest-json-report` among its development dependencies.

### Added

- **A face declares the state it keeps between screens in one store**
  (`adr-face-store`, Proposed): `_faces/{face}/{face}.store.md`, with server keys (an
  action and a load trigger), client keys (type, initial value, `Persist`) and an
  `## On error` default per error class. A screen or the shell reads a key with
  ``store `k` `` and writes it from a dispatch's `On success` (``set store `k` ``,
  ``refresh store `k` ``) or from a navigation's new `Then` column
  (``set store `k` from param `p` ``). An outcome cell may hold several outcomes joined
  by `; `, at most one of which navigates or enters a state.
- **The shell binds data**: the shell layout gains `## LAY8: Bindings`, and with
  several faces each face names its shell in `shell_layout:` (default `shell`).
- **An `inspire-store` skill and template.**
- **The derived contract** gains `store`, a ninth unit kind, with its claims,
  fingerprints and refusals `DR-K1`–`DR-K4`; a shell's bindings become claims keyed by
  its layout id.
- **A validator, `store-coherence.sh`.** `screen-coherence.sh` checks the new outcome
  forms and the shell's bindings, `face-exposure.sh` the store's and the shell's
  actions against the face's bundles, and `spec-identity.sh` one store per face,
  `shell_layout:`, and a store whose id is another unit's id.
- **React's `## Store` seed**: TanStack Query for server keys and Zustand for client
  keys, which a project may swap.

### Changed

- **`/inspire-config` writes the test report of every Jest, Vitest and pytest check**:
  `report` names `.inspire-report-<check>.json`, and `run` and `run_related` carry the
  reporter flags (Vitest `--reporter=default --reporter=json --outputFile.json=<file>`,
  Jest `--json --outputFile=<file>`, pytest `--json-report --json-report-file=<file>`).
  `.gitignore` covers `.inspire-report-*.json`. Other runners get no report.
- **A Jest or Vitest e2e check narrows by `{tests}`**, the test files that cite a claim
  of the unit or of a unit it requires: an e2e test seldom imports the file a unit
  changes, so under `{files}` its citations never count. On update, an e2e
  `run_related` with `{files}` is proposed to switch.
- **A binding claim hashes only the `## Bindings` rows its action selects**
  (`derived-contract.md` § Binding claims): the route rows of its verb (or `*` /
  `* with id`), the plural row of its entity and its guard rows, plus its input names
  and roles. Rewording the section's prose moves no fingerprint, and neither does a
  rule written only as prose: the shipped `inspire-code-nestjs` seed states its rules
  for named operations, plurals and the guard in prose, so a project that wants them to
  move fingerprints declares them as rows (`### Routes`, `### Plurals`, `### Guard`).
  Nothing to run after the update: the Factory re-stamps the old fingerprints itself.
- **`/inspire-config review` reports** a test check without `report`, a report its
  commands do not write, pytest without `pytest-json-report`, a report `.gitignore`
  does not cover, and an e2e `run_related` with `{files}`.

## 0.20.0 — 2026-11-19

Upgrade with `/inspire:update`. Nothing in a project has to change: no hop, no layout
change, and nothing in the knowledge base moves. The update re-materializes the
`inspire-code-nestjs` skill.

### Changed

- **A NestJS migration is numbered by the instant it is created.** The
  `inspire-code-nestjs` skill's `## Persistence` asked for "one timestamp-named file per
  change" without saying which instant, and two Factory runs read it differently: the
  current time, and the previous migration plus one. The second gives two emanations
  running at once the same number, and TypeORM then orders the equal numbers however
  its file glob returns them. A migration is now created with
  `npx typeorm migration:create src/migrations/<Name>`, which names the file
  `<ms>-<Name>.ts` and the class `<Name><ms>` from `Date.now()`, never from the
  previous migration.

## 0.19.0 — 2026-11-17

Upgrade with `/inspire:update`. Nothing in a project has to change: no hop, no layout
change, and contracts and claims derive as before until a project declares `datastores:`
in `stack.md`. The update re-materializes the skills, references and validators listed
below.

A project that keeps an entity in a database other than its main one declares
`datastores:` and `default_datastore:` in `stack.md`, and `datastore:` on each entity
that lives outside the default. INSPIRE Factory builds those entities in their database
from **0.21.0**; Factory 0.20.0 and earlier ignore the fields and build every entity in
the backend profile's database. In an emanated project the default must be the database
its tables are already in: then only the entities placed outside the default are rebuilt.

### Added

- **An entity names the datastore it lives in** (`adr-entity-datastore`, Proposed).
  `stack.md` may declare `datastores:` (datastore id → the stack id whose skill serves
  it) and a `default_datastore:`; an entity names its database with `datastore:`, or
  lives in the default. With two or more datastores and no default, an entity without
  the field is refused: INSPIRE never picks one. The entity's table follows the
  `## Persistence` of its datastore's stack skill, and `population: external` does not
  move the table out of the project.
- **A validator, `entity-datastore.sh`**, in `review.sh`'s default list. Errors at every
  lifecycle: `datastore-missing`, `datastore-undeclared`, `datastore-default-undeclared`
  and `datastore-unserved`. Warning: `reference-crosses-datastore`, for a `references(…)`
  whose target lives in another datastore, since no foreign key spans two engines. A
  stack with no `datastores:` produces no finding.
- **The derived contract carries the datastore:** `unit.datastore`, `datastore` on an
  action's entities, a claim `{module}.{entity}/datastore` (oracle `store`) made only by
  an entity outside the default, and a refusal class, `DR-D3` (`derived-contract.md`).

### Changed

- **`/inspire-bootstrap` asks for the datastores.** The stack interview writes
  `datastores:` and asks for the default, its review checks them, and the `stack.md`
  template's `## Data` explains the fields.
- **`/inspire-domain` asks each entity for its datastore**, and never infers it.
  `format-entity.md` documents the field and how it resolves, and the domain review
  runs the new rule.
- **A database skill declares `layer: backend` with no `## Bindings`** (`stack-skills.md`
  § Datastores), so it reaches only backend units and is never taken for the backend
  framework.
- **The daily release moves stranded pull requests to the open release branch.**
  Deleting a merged `release/<date>` branch made GitHub retarget its open PRs to
  `main`, where the Release check refused them. The daily workflow now points them,
  and any PR into `main` that is not from `release/`, `hotfix/` or `docs/`, at the
  newest open release branch, reruns their Release check, and only then deletes the
  published release's branch. The Release check passes without checking anything
  when the PR no longer targets `main`.

### Fixed

- The daily release reads the release notes without cutting the pipe. Under `pipefail`,
  stopping `awk` at the end of the section killed `git show` with SIGPIPE (141) once the
  CHANGELOG passed 64 KB, after the merge and before the tag and the GitHub Release.

## 0.18.0 — 2026-11-17

Upgrade with `/inspire:update`. A project with `.escape-hatches.json` deletes it, and
sets in its lint config the rules that refuse each hatch it does not allow, closed to
inline disables: from this version nothing counts them. `/inspire:update` warns while
the file is still there, and leaves it as it is.

A project on the `nestjs` profile also installs the oxlint escape-hatch plugin, with or
without `.escape-hatches.json`: it copies `oxlint-escape-hatches.mjs` from the
`inspire-code-typescript` skill's `references/` into its package, lists it in `jsPlugins`
and turns on its three rules. Until then `profile-gates-installed.sh` fails the pre-PR
hook, and `/inspire:update` warns, naming the config that lacks them.

`/inspire:update` adds `.inspire/visor/` and three entries to the INSPIRE block of
`.gitignore` (the visor's install directory, and a negation that keeps the visor plugins'
`dist/` tracked under a project's own `dist/` rule). Commit them.

### Added

- **`/inspire:visor` serves the KB as a local site** (`adr-visor`). It builds
  `inspire_kb/` with Quartz on the operator's machine and serves it on `127.0.0.1` with
  live reload: search, backlinks, link previews, and a graph that colours each node by its
  unit kind, with a legend. It reads the KB in place and writes nothing in it. It refuses a
  KB older than 0.17.0, runs Quartz on the host's Node 22 or later or in a pinned Node
  container, and leaves out and lists every file whose frontmatter Quartz's parser rejects.
  The command is a plugin skill; its engine is `plugin/scripts/visor.sh`.
- **A payload class, `.inspire/visor/`:** `visor.yaml` (Quartz version, Node image, port),
  `quartz.config.yaml`, and the Quartz plugins the visor loads. A project may edit them or
  add its own Quartz plugins, and `/inspire:update` keeps the edits. Quartz's install and
  the built site live in `.inspire/visor/.quartz/`, which is gitignored and never scanned
  by the update.
- **Placement rule** (`adr-visor` D1, amending `adr-plugin-delivery`): a file lives in the
  project when a project may change it, and in the plugin otherwise.

### Changed

- **The linter allows or refuses each escape hatch, and nothing counts them.**
  `escape-hatch-ratchet.sh` is removed, with its gate in the pre-commit and pre-PR
  hooks. Whether code may use `as any`, `@ts-ignore` or a disable directive is a lint
  rule, so a refused hatch fails at the line, in the agent's loop and in INSPIRE
  Factory's lint check, before it merges. `quality-gates.md` Rule 4 says so, for ESLint
  and for oxlint. The ratchet counted a mention in a comment as a use, and the Factory
  never ran it, so code a unit merged could fail the next person's commit.
- **oxlint gets the escape-hatch rules it lacks from a local JS plugin.** The
  `inspire-code-typescript` skill ships `references/oxlint-escape-hatches.mjs`, and the
  NestJS skill gates its three rules: `escape-hatches/require-reason` (a disable names
  its rules and says why), `escape-hatches/no-restricted-disable` (no inline comment
  re-allows a refused rule, under any of its spellings) and `escape-hatches/no-double-cast`
  (`as unknown as`). A NestJS project copies the file into its package, lists it in
  `jsPlugins` and turns the three rules on, or `profile-gates-installed.sh` reports them
  as not installed. oxlint's JS plugins are alpha. A bare `/* oxlint-disable */` still
  gets past the plugin; it is visible in the diff.
- On existing code, a refused rule is turned off by path in an `overrides` entry, which
  is the baseline: oxlint keeps no bulk-suppression file.

### Fixed

- `/inspire:update` adds every missing `.gitignore` entry in one run. With two or more
  missing it added none, while its log said it had.
- A `.gitignore` with CRLF line endings gets a warning naming the entries the update could
  not add, instead of a silent no-op.
- The warning about a `.gitignore` rule that hides the runtime also names a shipped file
  hidden under a root that is not ignored, and says to add a negation after the rule.

## 0.17.4 — 2026-11-16

Upgrade with `/inspire:update` from any released version. Nothing moves on disk, and
nothing in your knowledge base needs to change. The update now ends by checking
`.inspire/emanate.yml` and offers to re-derive it; the new e2e flags and `check_concurrency`
need INSPIRE Factory 0.19.0 or later, and on an older Factory `/inspire-config` proposes
neither.

### Added

- **`/inspire:update` offers to re-derive `.inspire/emanate.yml`** (Step 10). It runs
  `/inspire-config review`, which writes nothing, and when the review warns, offers
  `/inspire-config init`, which shows the diff against the current file and writes only on
  approval. Without a factory checkout the review says *validation pending* and the update
  goes on. The review warns about a missing `bash_timeout` and about an e2e suite over
  per-file databases that still runs one file at a time.
- **`/inspire-config` proposes `bash_timeout: 600`** in a new file and in an update of an
  existing one. Without it OMP kills an agent's command after 300 s; a higher value lets a
  shell that never returns hold a unit's slot that long.
- **`/inspire-config` documents `check_concurrency`** (Factory 0.19.0 or later, default `2`):
  how many check commands run at once across all units. Like every `factory` value it is
  never proposed.

### Changed

- **The factory's e2e check runs files side by side.** A Vitest e2e suite whose files each
  copy their own database (`CREATE DATABASE … TEMPLATE` in a `beforeAll`) gets
  `--fileParallelism` with `--maxWorkers=4` from `sandbox.memory: 2g`, and `2` below, on
  Factory 0.19.0 or later, which no longer caps a unit's CPUs. Four workers ran a
  genomics-suite e2e suite of 279 files in about 120 s, against 425 s one at a time. The
  factory's version is read from `orchestrator/package.json` in `INSPIRE_FACTORY_ROOT`;
  with no checkout, or with a suite whose files share a database, the check keeps the
  config's one file at a time.
- **The NestJS profile keeps the e2e config one file at a time.** Running files side by
  side is the factory's check's choice, so the config stays safe on any machine and any
  Factory.

## 0.17.3 — 2026-11-13

Upgrade with `/inspire:update` from any released version. Nothing moves on disk, and
nothing in your knowledge base needs to change. The `spec_*` keys need INSPIRE Factory
0.18.0 or later: an earlier Factory refuses them as unknown keys.

### Fixed

- **`/inspire-config` knows every key INSPIRE Factory 0.18.0 accepts.** The format
  reference treated four of them as unknown keys. It now documents `bash_timeout` at the
  top level (the time limit of each shell command an agent runs without its own, 1 to 3600
  seconds; OMP's 300 s without it) and, under `factory`, `spec_strictness` (`strict`,
  `auto` or `yolo`: what a unit does when its agent reports a spec problem; default
  `strict`), `spec_max_revisions` (default `5`) and `spec_classifier_model` (required by
  `auto`), each with the reader's exact errors. `init` asks for `spec_strictness`, default
  `strict`.

## 0.17.2 — 2026-11-13

Upgrade with `/inspire:update` from any released version. Nothing moves on disk, and
nothing in your knowledge base needs to change. The rule applies to the code agents write
from now on; code already built keeps what it has.

### Fixed

- **`inspire-code-react` reads a screen's module and face from the route table, never
  from its id.** A screen id's first segment has been its face since 0.15.0, so code that
  took a module from `id.split('.')` picked the same module for every screen once a
  migration rewrote the ids. The route table now carries each screen's `module` and `face`
  from its frontmatter, read through `moduleOf('{screen id}')` and `faceOf('{screen id}')`;
  Forbidden patterns names any read of an id's shape, and the `## Routes` seed of
  `_references/stack-skills.md` says the table is where code reads them.

## 0.17.1 — 2026-11-13

Upgrade with `/inspire:update` from any released version. Nothing moves on disk, and
nothing in your knowledge base needs to change. Re-run `/inspire-config init` to take the
new defaults into `.inspire/emanate.yml`. Use the file it writes with INSPIRE Factory 0.17.0
or later: an earlier Factory refuses `run_related` as an unknown key when the run starts.

### Changed

- **`/inspire-config` writes `run_related` by default.** Every Jest and Vitest unit suite in
  the `tests` phase gets the same command as its `run`, narrowed to the tests related to the
  files the unit changed and with `--passWithNoTests`: `jest --findRelatedTests {files}`,
  `vitest related --run {files}`. A unit then runs only those tests, and the Factory runs the
  whole suite once on the release before the PR. An e2e suite gets none unless you ask.
- **The `review` phase goes before `tests`.** The Factory stops at the first red phase, so
  a change the review rejects is repaired before a full test run is spent. An existing file
  gets the move in its proposal.
- The format reference documents `run_related`, when the Factory falls back to `run`, and
  the release check. The agent of a unit no longer runs every check; the Factory does.
- `/inspire-config review` checks what the Factory's reader cannot: a Jest or Vitest
  `run_related` without `--passWithNoTests`, `{files}` quoted again, a `run_related` that is
  not its `run` narrowed, and a `review` phase after `tests`.
- Tracker: `FB3-config-run-related` is filed and closed.

## 0.17.0 — 2026-11-12

Upgrade with `/inspire:update`, commit, then run `/inspire:migrate` once before the next
build. Use this version with INSPIRE Factory 0.16.0: that Factory reads only Markdown links
and refuses a knowledge base that still holds a wikilink.

### Breaking for existing vaults

- **KB links are relative Markdown links to the target file**
  ([`adr-markdown-links`](docs/adr/adr-markdown-links.md)):
  `[adr-audit](../../_adr/audit.adr.md)`, not `[[adr-audit]]`. The path resolves the
  link, and the target file gives the id. `/inspire:update` changes no link: it counts
  the wikilinks in `inspire_kb/` and points at `/inspire:migrate`, which converts them.
  A layered KB is moved, committed, then converted in a second run; a KB already in
  `01_spec/` is only converted.
- **Every remaining wikilink is an error.** `links-resolve.sh` reports each wikilink
  outside code with `/inspire:migrate`, so `pre-pr.sh` blocks until the KB is converted.
  The other validators pass over wikilinks and resolve nothing through them.
- **INSPIRE Factory 0.16.0 is required.** It reads Markdown links only and refuses to plan
  a KB that holds a wikilink outside code, a template or `_migration/`. Its remap keeps
  built code realized: after the conversion it re-stamps each citation whose claim
  changed only in link syntax, so nothing already built is built again.
- `wikilinks-resolve.sh` and `rationale-wikilink.sh` are removed. An update deletes a
  shipped copy and keeps an edited one.

### Added

- **`/inspire:migrate` converts the KB's links** (`plugin/scripts/migrate-links.sh`),
  after the moves are committed so git records every move as a rename. A link resolves
  through its path mapped through the move record, its path against the current files,
  the id index the validators used before this version, its target as a pre-move file
  name, then the screen id map. Every link none of these resolves is settled without a
  person: an id that names an artifact type gets that artifact's draft from its template,
  and any other link becomes its text. Markdown links written before the migration are
  rebased onto the moved files, and a link to a layered directory names the concept
  directory that took its contents. The run lists every draft and every link it turns
  to text, so a migrated KB holds no wikilink and no broken link. `--dry-run` writes
  nothing, the plan is saved to `_migration/links.tsv`, and a second run changes nothing.
- **`links-resolve.sh`** replaces `wikilinks-resolve.sh`. It checks every Markdown file
  under the KB, frontmatter included, except templates and `_migration/`: each link must
  name a file or directory that exists, outside the KB too, and a path that starts with
  `/` resolves from the repository root. A broken link is an error at every lifecycle.
- `_references/kb-links.md`, the one place the skills read how to write a link: the
  path, the text, anchors, embeds, frontmatter, and creating a missing target from its
  template first.
- **A shared link-syntax corpus** (`plugin/test/fixtures/link-syntax/`): the cases on which
  the validators' reader, the converter and the INSPIRE Factory agree on what is a link,
  what is code and where a link resolves. Code spans and fenced blocks follow CommonMark.

### Changed

- The skills, their templates and examples, and the KB skeleton write relative Markdown
  links. A skill computes the path from the linking file, and creates a missing target
  from its template before it links to it.
- A skill and its references link to one another with relative Markdown links, which
  resolve in this repository and in a project alike; a test resolves every one.
  References to `.inspire/bin/` or `inspire_kb/` stay in code spans.
- `rationale-wikilink.sh` is `rationale-link.sh`: a rationale section needs at least one
  Markdown link.

### Fixed

- **Obsidian, GitHub, editors and agents follow KB links again.** Since 0.15.0 a typed
  file name no longer matched its id, so only INSPIRE's own index resolved a wikilink,
  and a wikilink that carried a layered path pointed at a directory the migration had
  removed without any validator reporting it.
- `adr-maturity-matches-features.sh` printed `command not found` and an empty file pattern
  in its unresolved-ADR warning.

## 0.16.0 — 2026-11-11

Upgrade with `/inspire:update`. Nothing in your knowledge base changes. Use this version
with INSPIRE Factory 0.15.0 or later: that Factory scaffolds TypeScript projects on the
new toolchain and refuses a project on an older INSPIRE.

### Breaking for existing vaults

- **TypeScript projects on ESLint and Jest fail their quality gates after the update.**
  The `inspire-code-nestjs` skill now declares its gates in `.oxlintrc.json` (oxlint rule
  names) and `vitest.config.ts`, and `profile-gates-installed.sh` reads them from the
  skill, not from `stack.md`. A project that still has `eslint.config.mjs` and Jest
  reports every gate as `config-missing`, `pre-pr.sh` blocks, and agents write Vitest
  tests. Before the next emanation, either:
  - **move the project to the new toolchain**: Vitest with SWC (`unplugin-swc`),
    type-aware oxlint carrying the gate rules, oxfmt and tsgo. The Factory's
    `react-nestjs-npm` template is a working reference. Update the checks in
    `.inspire/emanate.yml` to match (`/inspire-config` derives them again); or
  - **keep ESLint and Jest** by keeping the 0.15.0 `inspire-code-nestjs`, `-react` and
    `-typescript` skills: after `/inspire:update`, restore them from git before you
    commit (`git checkout HEAD -- .claude/skills/inspire-code-nestjs
    .claude/skills/inspire-code-react .claude/skills/inspire-code-typescript`). Later
    updates see them as local edits and leave them alone. There is no setting for this
    yet.
- A project that edited those skills (its own gates or test rules) gets a local-edit
  conflict on them. `/inspire:update` never overwrites it: merge the new toolchain
  sections by hand, or keep your version as above.

### Changed

- **TypeScript stacks default to Vitest + SWC, oxlint, oxfmt and tsgo** instead of Jest +
  ts-jest, ESLint, Prettier and tsc, to cut the memory and time a suite takes. The
  `typescript`, `nestjs` and `react` profiles, the bootstrap `stack.md` and
  `/inspire-config`'s derived checks follow. Rules oxlint cannot express are stated in
  the skill prose. The e2e suite runs from `vitest.e2e.config.ts`, one file at a time,
  and each e2e file gets its own database, copied from one template the global setup
  migrates once.
- **`/inspire-config` knows the Factory's memory settings.** `factory.sandbox.memory`
  defaults to `1536m` and must be a Docker size, and a service accepts `memory`
  (default `512m`). The Factory admits only as many units at once as fit in Docker's
  memory, so the worked example no longer sets `8g`.

## 0.15.0 — 2026-11-11

Upgrade with `/inspire:update`, then run `/inspire:migrate` once to move the knowledge
base to `inspire_kb/01_spec/`. Use this version with INSPIRE Factory 0.14.0 or later:
that Factory reads only the new layout and refuses a project on an older INSPIRE.

### Breaking for existing vaults

- **The specification lives in `inspire_kb/01_spec/`, organized by concept**
  ([`adr-kb-structure`](docs/adr/adr-kb-structure.md)). The layered folders
  (`01_adr` … `05_screens`) and the surface roster are gone, and every artifact is found
  by its typed extension (`.module.md`, `.feature.md`, `.entity.md`, `.action.md`,
  `.adr.md`, `.bundle.md`, `.face.md`, `.screen.md`, `.process.md`). A screen id becomes
  `{face}.{slug}`; its `module:` and `screen:` do not change, so routes do not change.
  `/inspire:update` moves nothing in `inspire_kb/`: run `/inspire:migrate`.
- A project the Factory has already built runs the Factory's remap
  (`orchestrator/src/remap.ts`) after the migration. It renames the citations and the
  screen ids in the built code from `_migration/id-map.json`, commits that on a local
  branch, and keeps every realized unit realized, so nothing already emanated is
  emanated again.

### Added

- **`/inspire:migrate`** moves a layered KB to `01_spec/` in one step. It changes no id
  but a screen's, records every screen id it changes in
  `inspire_kb/01_spec/_migration/id-map.json`, and moves a layered `spec_root` to
  `01_spec` in `emanate.yml` (`factory.spec_root`) or a remaining `emanate.json`.
- **Faces, bundles and processes.** A face is what a kind of user sees, and holds its
  screens; a bundle groups the actions a face can call, and a grouping bundle claims
  them all with one `{bundle}/mount/every-action` claim; a process is a flow across
  actions and carries claims like an action. `/inspire-surface` becomes
  `/inspire-face`, which owns faces and bundles, and `/inspire-process` is new.
- New validators: `spec-identity.sh` (no two artifacts of a type share an id, and no
  id starts with `_`), `face-exposure.sh` (a screen uses no action outside its face's
  bundles) and `process-shape.sh` (a process has a trigger, runs at least one action,
  and affects only what its actions write).

- **Every session starts with the project's live decisions.** The session-start hook
  injects a digest of every ADR that is neither superseded nor rejected: its id,
  maturity, faces, title and `## Decision` text, never its rationale.
  `.inspire/bin/decisions.sh` prints the same digest for anything that runs agents
  outside a session, and `--face <id>` narrows it to one face. The hook holds it
  to 6,000 characters; past that it injects an index of the decisions and points to
  the script. A project with no live ADR gets nothing.
- **`/inspire-adr migrate`** splits each single-file ADR into its decision and its
  rationale. `.inspire/bin/adr-split.sh` moves every line verbatim, and the skill then
  offers to move any reasons left in `## Decision` to the rationale, word for word.
  `/inspire:update` counts the single-file ADRs at the end of a run and offers the
  migration; it never runs it.
- **`CHANGED SINCE ENDORSED`**, a seventh `trust.sh report` group, also counted by
  `--summary`. An endorsed artifact lands in it when a commit after the one that
  recorded its current endorsement, or the working tree, changed it outside the
  `endorsed:` and `produced:` blocks. Re-endorsing clears it. It is decided by git
  history, never by comparing clocks, so rebases and merged branches don't
  mislead it, and a date-only `at` written before 0.15.0 is checked the same way.
- **A KB review after each commit.** After a `git commit` in a Claude Code
  session, `post-commit.sh` reviews each KB file the commit contains, in every
  layer, and reports the findings to the agent. It never blocks: the commit has
  already happened. Before, prose findings and every finding outside `04_domain`
  first appeared when a pull request was opened. `/inspire:update` registers it:
  `dispatch.sh` now also runs on PostToolUse for Bash.
- **The authoring skills check what they write.** `/inspire-domain`,
  `/inspire-feature`, `/inspire-adr` and `/inspire-screens` run
  `review.sh <file>` on each file they write, fix what it reports, then stamp it.
  `_references/write-checks.md` says which findings to fix now and which to hand
  to the operator.

### Changed

- **An ADR is two files.** `adr-{slug}.md` holds the decision: its status, blast
  radius, modules and one or a few imperative statements. `adr-{slug}.rationale.md`
  beside it holds the context, consequences, alternatives and related ADRs. The pair
  shares one id, and `[[adr-{slug}]]` reaches the decision. At `implemented` both
  files are immutable. `sections-present` checks each file of the pair, and keeps
  checking a single-file ADR while reporting it, as a warning, as waiting for
  `/inspire-adr migrate`. Run the migration once on an existing project to clear
  those warnings.
- **Each project models its own action verbs.** The verbs come from the
  application's domain and are recorded in one ADR with the fixed id
  `adr-action-verbs`. `/inspire-domain` reads it when it lands an action's verb,
  falls back to `list` · `get` · `create` · `edit` · `delete` while the ADR does
  not exist, and adds a new verb to it before the descriptor that uses it lands.
  `/inspire-adr` documents the ADR as a named pattern. The generic rules stay: one
  target object per action, plural verbs for reads that return many, singular verbs
  for reads that return one, and a change the domain names gets its own verb.
- `_references/conventions/rest.md` keys its success statuses on the default verbs,
  and maps any other verb by what it does: creates a record → `201`, removes one →
  `204`, otherwise `200`.
- **A KB in another language gets the prose checks that don't depend on English.**
  When `output_language` is not English, `prose-style.sh` runs R2 sentence length, R4
  glossary synonyms and R5 paragraph length, checks R6 and R7 against the tokens
  `00_bootstrap/style-tokens.md` declares, and its info note names the two checks it
  skips: R1 and R3, which are English morphology. Before, it checked nothing.
  `style-tokens.md` is a new KB file that ships empty and that `/inspire:update`
  seeds; in English its rows add to the built-in R6 and R7 lists, and
  `/inspire-bootstrap language` proposes rows in the project's language. R6's
  `~~strikethrough~~` check runs in every language. R4 still ramps to an error on accepted and stable domain artifacts, so a
  Spanish or Catalan KB that uses a rejected synonym can now fail a review. Outside
  English, the sentence splitter uses a shorter abbreviation list without `no`, so
  `no.` ends a Spanish sentence. In every language, R4, R6 and R7 treat an accented
  letter as part of a word and match `ORGANIZACIÓN` to `organización`.
- `trust.sh endorse` writes `at` to the second with its offset
  (`2026-10-29T10:45:52+01:00`). Existing date-only stamps stay valid.
- **An untested declared error blocks at `stable`, not `accepted`.**
  `declared-errors-tested.sh` warns at `draft` and `accepted` and errors at `stable`.
  An `accepted` contract is still being implemented, so a spec PR at that stage has no
  code and cannot have tests yet. Before, an `accepted` descriptor with an untested
  error failed pre-PR.

- The wire conventions in `_references/conventions/` declare `kind: wire-convention`
  (was `surface-convention`), and their error table is `## Error taxonomy → wire` with a
  `Wire response` column. Nothing reads these names; "surface" now means a face.

### Removed

- **INSPIRE no longer checks the Factory's version.** `/inspire:init`, `/inspire:update`
  and `/inspire-config` stop running `factory-check.sh` when they load, and
  `factory-compat.json` and the script are gone. The Factory declares the oldest INSPIRE
  it supports and refuses an older project itself, because it is the side that cannot
  read what it does not know. The `factory` section of `emanate.yml` still needs Factory
  0.13.0 or later.

### Fixed

- **A KB written in another language validates.** A heading is a section id, then
  a label in the project's language: `## ENT4: Campos`. The id is capital letters then
  digits, one series per format (`ENT` entity, `ACT` action, `UC` use case, `ADR`,
  `SCR` screen, …), and every validator finds a section by it, never by the label. A
  Spanish or Catalan KB failed every mandatory-section check before. The templates
  and the seeded pattern entries ship every heading with its id and an English label
  (`## ENT4: Fields`), and the authoring skills write that shape in every language.
  The English name (`## Fields`) still reads as its section, so an existing KB keeps
  validating, and `/inspire:update` counts those headings and recommends rewriting
  them: `.inspire/bin/heading-keys.sh` adds the ids, and the skill then translates
  the labels when `output_language` is not English. It never rewrites unprompted.
  Translated table headers read correctly too: the domain readers took a Spanish
  `| Campo | Tipo |` header row for a field named `Campo`, and the render check
  lost its Component and Narrow columns once their headers were translated.
- The action interview no longer imposes one platform's vocabulary (`deploy`,
  `move`, `rollback`, `enable`/`disable`, namespace/OU re-parenting, an Event Bus
  audit probe) or cites `[[adr-plt-action-verb-conventions]]`, an ADR no project
  has. Its pagination numbers went too: the wire convention owns pagination.
- Re-endorsing an artifact the same day it was last endorsed wrote the same
  bytes, so git recorded nothing and the endorsement looked as if it never
  happened.
- **No tests is not a pass.** With no test file at all, `criteria-have-tests.sh`
  and `declared-errors-tested.sh` emitted one warning and stopped, so a project with
  🟢 Implemented features or `stable` descriptors and zero tests passed pre-PR. Both
  now emit one finding for every untested criterion or declared error in scope, an
  error once a feature is past 🟡 Planned or a descriptor is `stable`. A missing test
  scope counts as no test file, so a project with `stable` descriptors and no
  `source/` now fails pre-PR too.

## 0.14.4 — 2026-11-09

Upgrade with `/inspire:update` from any released version. Nothing moves on disk, and
nothing in your knowledge base needs to change. Use this version with INSPIRE Factory
0.13.0 or later: an earlier Factory refuses the new `factory` section.

### Breaking for existing vaults

- A project with `.inspire/emanate.json` must move its keys under `factory` in
  `.inspire/emanate.yml`, and delete the file, before it runs Factory 0.13.0. The new
  Factory refuses the project otherwise. `/inspire-config init` does the move.

### Added

- **`/inspire:init`, `/inspire:update` and `/inspire-config` check the Factory before they do anything.**
  The `inspire-config` skill ships `factory-compat.json`, the range of Factory versions
  this INSPIRE supports (from 0.13.0, no upper bound). Each skill runs
  `scripts/factory-check.sh` when it loads, and `init` and `/inspire-config` check even a
  project that has no `emanate` file yet. The script reads the Factory's version from
  `INSPIRE_FACTORY_ROOT` and stops the skill when it is outside the range. A version it
  cannot read is a warning, not a stop: `/inspire-config` then asks which version you run
  and migrates nothing until you name one inside the range.

### Changed

- **`/inspire-config` writes and validates the Factory's settings.** `emanate.yml` gains
  a `factory` section: `kb_root`, `spec_root`, `model`, `review_model`, `subagent_models`,
  `concurrency`, `max_tries`, `base_branch`, `viewer_port` and `sandbox`. The skill
  offers to migrate an existing `emanate.json` into it and, once you approve, deletes
  the old file. The `schema` key is gone.
- The format reference says that model names under `factory` must be exact, and that
  the Factory refuses any key it does not list under `factory` and `sandbox`, `schema`
  included.
- Tracker: `0143-factory-settings-in-emanate-yml` is filed.

## 0.14.3 — 2026-10-30

Upgrade with `/inspire:update` from any released version. Nothing moves on disk, and
nothing in your knowledge base needs to change.

### Changed

- **NestJS tests build entity data with Object Mothers.** `inspire-code-nestjs`
  states the rule in `## Test conventions`, where the first unit to write tests reads
  it: entity data comes from a mother extending the project's `Mother<T>`, every field
  from `@faker-js/faker` (installed by the first unit that needs it), never an object
  literal or a `buildX()` helper. `references/testing.md` § Mothers opens with the same
  MUST. Before, the rule lived only in `testing.md` and no generated test used it.

## 0.14.2 — 2026-10-29

Upgrade with `/inspire:update` from any released version. Nothing moves on disk, and
nothing in your knowledge base needs to change.

### Fixed

- **A file passed as scope is checked.** `review.sh <file>` and every rule under it
  used to check nothing and report PASS when given a single file, so an agent that
  checked each file it wrote saw them all clean. A file is now a one-file scope:
  every rule that applies to it runs on it, and nothing else is reported.
- **A scoped run judges a file against the whole tree.** `stable-blockers.sh`,
  `field-coverage.sh` and `acyclic-deps.sh` built their context from the scope, so a
  module or file scope reported a `requires` target in another module as not found,
  reported a field as uncovered when only another module's action touched it, and
  missed a cycle running through another module. They now read the whole domain tree
  and report only on what is in scope.

## 0.14.1 — 2026-10-29

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.14.1 keeps the 0.3 layout and the 0.9.0 payload classes, and needs no hop. The
in-session emanation loop leaves the runtime; the upgrade deletes every piece of
it you never edited and keeps every piece you did.

### Breaking for existing vaults

- **`/inspire-emanate` and the five agent shells are gone.** Code emanation runs in
  INSPIRE Factory. 0.13.0 already marked them unsupported, because their role
  doctrine left with `inspire-code`. `/inspire:update` deletes the skill and every
  shell you never touched, and keeps an edited one where it is. Nothing reads a
  kept shell's doctrine any more, so delete it once you have moved your own rules
  out of it. `.claude/agents/` keeps only its README, and your own agents there are
  untouched.
- **The emanation scripts are gone too.** `.inspire/bin/emanate-derive.sh`,
  `emanate-plan.sh`, `emanate-gate.sh`, `emanate-results.sh`, `emanate-harvest.sh`
  and their units under `.inspire/bin/lib/` served only that loop; INSPIRE Factory
  derives, plans and gates natively. `/inspire:update` deletes them. A script or CI
  job of yours that called one breaks. An `emanate-*.sh` you edited is kept, but it
  no longer runs: the `lib/` units it sources are gone. Delete it.
- **Your knowledge base is not rewritten.** `/inspire:update` never edits
  `inspire_kb/`, so an existing `00_bootstrap/stack.md` keeps its two mentions of
  `/inspire-emanate`. Those rows are now read by INSPIRE Factory; reword the
  mentions by hand.

### Changed

- `_references/derived-contract.md` now specifies the contract INSPIRE Factory's
  deriver produces, and `_references/emanation-plan.md` and `gate-verdict.md` are
  removed. `inspire-code-nestjs` no longer asks for `emanate-results.sh` output.
- Every skill and KB README that named `/inspire-emanate`, its roles or its scripts
  now names INSPIRE Factory.

## 0.14.0 — 2026-10-28

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.14.0 keeps the 0.3 layout and the 0.9.0 payload classes. A screen with no
`### Parameters` derives exactly as before, every fingerprint included.

### Added

- **Screens declare their input parameters.** `## Bindings` takes a fifth
  subsection, `### Parameters` — Key · In (`path` | `query`) · Type · Required ·
  Notes — for a record id, a filter, or a mode flag that loads no data. Each row
  is a claim, `{id}/param/{key}`, so a parameter no test cites is `GV-01` at the
  gate.
- **`param `{key}`` declares reliance.** A `### Data` row that loads by a
  parameter names one this screen declares; a `### Navigation` target or a
  `→ [[…]]` dispatch outcome that passes one names one the target declares. A
  state's `When` may anchor on a parameter key.
- `screen-coherence.sh` reports an undeclared parameter, an `In` outside
  `path` | `query`, a `Required` outside `yes` | `no`, and an optional path
  parameter. Derive refuses them as `DR-S14` and `DR-S13`; an unresolvable
  parameter type is `DR-T1`.

### Changed

- A screen's derived contract carries `bindings.parameters`, a `params` list on
  every data and navigation row, and `route.path`. `route.default` appends one
  `/{key}` segment per path parameter, in row order; the exact syntax stays the
  framework's. A navigate outcome that passes parameters canonicalizes to
  `nav:{screen-id}({key},…)`.
- `/inspire-screens routes` renders path parameters into the route map, and the
  transition graph shows what each edge passes.

## 0.13.0 — 2026-10-28

Upgrade with `/inspire:update` from any released version. The 0.3 layout stays; a
hop moves your edited stack profiles into the new skills.

### Breaking for existing vaults

- **`inspire-code` is gone.** Its subcommands (`tdd`, `review`, `debug`,
  `fix-build`, `fix-vulns`), their references and the role doctrine under
  `references/roles/` no longer ship. Coding runs in INSPIRE Factory. The
  `/inspire-emanate` skill and the five agent shells still ship, but they point at
  role docs that no longer exist, so treat them as unsupported.
- **Every stack profile is a skill of its own.** `.claude/skills/inspire-code/profiles/<id>.md`
  is now `.claude/skills/inspire-code-<id>/SKILL.md`, and its deep material is
  `.claude/skills/inspire-code-<id>/references/`. The frontmatter swaps `kind` and
  `id` for `name`, `description` and `stack: <id>`; `layer`, `language` and `gates`
  are unchanged, and so is every section. A profile you edited (your `## Bindings`,
  say) is moved to its new path unchanged, and the update asks about it, because
  its frontmatter has to change too: keep yours and give it the new keys by hand
  (`--take-mine`), or take the shipped skill and keep yours at the old path
  (`--take-base`). A profile you authored yourself stays where it is, and nothing
  reads it there. Move it to `.claude/skills/<name>/SKILL.md` with `stack: <id>`.

### Changed

- **A stack is matched by frontmatter, not by a path.** A skill with `stack: <id>`
  is served only to the units whose `stack.md` `profiles:` names that id, and a
  skill without `stack` is served to every unit. The id can be a framework, a
  language, a database or a library, and the skill can be named anything.
  `profile-gates-installed.sh` and `emanate-plan.sh` resolve ids this way.
  `SDD_PROFILES_ROOT` becomes `SDD_SKILLS_ROOT`, defaulting to `.claude/skills`,
  and `emanate-plan.sh --profiles-root` becomes `--skills-root`. An id that no
  skill declares is legal and has no gates to check. The INSPIRE Factory
  counterpart is Genomcore/inspire-factory#109 and #110.
- **The profile contract moved** to `.claude/skills/_references/stack-skills.md`,
  with its annotated skeleton at `_references/stack-skill-example.md`.

## 0.12.1 — 2026-10-27

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.12.1 keeps the 0.3 layout and the 0.9.0 payload classes.

### Breaking for existing vaults

- **Layouts are emanation units.** A layout entry at `**State:** to-extract` now
  enters the frontier, and a screen waits for every layout its `**Layout:**` line
  names, and for `layouts/shell` whenever it exists. A screen naming a layout whose
  `**State:**` is absent or outside `implemented` | `to-extract` is no longer ready:
  `PR-27`. Give every layout a `**State:**`, `implemented` for the frames the code
  already has.
- **A layout must be derivable.** One with no `## Geometry` rows refuses with
  `DR-C6`, and two `## Geometry` rows for the same element and property refuse with
  `DR-C4`. Rows that differ only in backticks or spacing count as the same key.

### Added

- `emanate-derive.sh layout <id>`: the sixth unit kind. Its contract carries
  `frame`, `geometry`, `breakpoints`, `composition` and `variants`, and one claim
  per `## Geometry` row (`{layout}/geometry/{element}/{property}`) and per range and
  region of `## Breakpoints` (`{layout}/breakpoint/{range}/{region}`, every row of
  that range and region in one claim). Each key cell becomes a claim-id segment with
  its spaces as dashes, since a `@claim` token ends at the first whitespace. A layout
  requires the pattern its `**Pattern:**` names.
- **The shell is placed around every page.** The `shell` layout derives
  `shell/mount/every-route`, a claim only a test of the mounted application covers,
  and every screen requires it, so the frame is built before any screen and nothing
  ships it unmounted.
- `PR-27` in the readiness catalogue: a declared layout's `**State:**` states
  neither, so the screens it frames have nothing to wait for.

### Changed

- A screen's derived contract carries `layouts`, one `{id, path}` per link on its
  `**Layout:**` line, outermost first. `DR-R4` covers a `**Layout:**` link that
  resolves to no layout entry.
- `format-screen.md`, `screen-catalog.md`, `screen-lifecycle.md` and the
  `layouts/` README no longer say the loop skips layouts. `**Layout:**` may name
  every frame a screen sits in, when one nests inside another.

## 0.12.0 — 2026-10-26

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.12.0 keeps the 0.3 layout and the 0.9.0 payload classes. It adds one skill
directory and changes no validator, so a vault that passed 0.11.1 passes 0.12.0.

### Added

- **`/inspire-config`.** INSPIRE Factory runs a project from one committed
  file, `.inspire/emanate.yml`: the image every unit runs in, the services its tests
  reach, the environment, the setup, and the phases of checks that end in the claims
  check. The skill explains that format, derives a proposal from `stack.md` and the
  resolved profiles, asks only what they leave open (the image, exact service tags,
  which commands block a unit), and validates the result with the Factory's own
  reader. Without a Factory checkout it reports *validation pending*. It never starts
  a service and never commits. `init` writes the file on approval; `review` is
  read-only.
  It also covers the optional `review` checks (Factory emanate-2): a reviewer agent
  judges each unit's change against the profiles' `## Review focus`, project skills
  or other committed files, and its findings get a repair like a red check.

### Changed

- `/inspire-emanate`'s `plan` and unattended references say that a Factory run needs
  the file and name the skill that writes it. The in-session loop does not read it.
- Tracker: `B1-config-replaces-bootstrap` is amended. The Factory reads
  `.inspire/emanate.yml`, not `.inspire/config.json`.

## 0.11.1 — 2026-10-21

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.11.1 keeps the 0.3 layout and the 0.9.0 payload classes and adds no file to a
vault. One validator gains a check, in the stricter direction, so a vault that
passed 0.11.0 can fail 0.11.1 on one shape only.

### Breaking for existing vaults

- An `accepted` or `stable` entity with a `### {field}` sub-section whose field is
  no row of `## Fields` fails review (`OS-E9`), and derive refuses it. Add the row,
  or remove the sub-section. A `draft` entity reports it as a warning.

### Fixed

- **A field sub-section names a field.** `constraints-mechanics` checked each
  `### {field}` under `## Fields` for its shape and never for naming a field the
  table declares. A sub-section left behind after its row was deleted, or written
  for a field that never existed, carried constraints that bound nothing, and
  review reported nothing unless an action still touched the field. `OS-E9` is a
  content class beside `OS-E4`–`OS-E8`: lifecycle-progressive in review and a
  refusal in derive. `_references/keyed-heads.md`, `lifecycle-rules.md`,
  `findings-format.md`, `format-entity.md`, `inspire-domain`'s `review.md` and
  `bin/README.md` say so. Tracker: `0100-orphan-field-section`.
- INSPIRE Factory implements the `OS-E*` classes in its own deriver;
  `OS-E9` reaches it in a change of its own.

## 0.11.0 — 2026-10-20

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.11.0 keeps the 0.3 layout and the 0.9.0 payload classes. No claim changes: every
check below is a warning at every lifecycle, and derivation reads none of it. A vault
whose screens predate the layouts tier gets them backfilled at the end of the update,
measured from its prototype by default, from a reference the operator names, or
generated by common sense with every generated value reported as such.

### Added

- **A machine-readable token file.** `05_screens/design-tokens.json` holds the design
  system's values in the W3C Design Tokens format; `design-system.md` says what each
  token means and cites it by path, `{color.primary}`. Init seeds it from
  `00_bootstrap/theme.tokens.json`; an existing design system is never given the
  default values. `design-system-coherence.sh` checks the file's shape, its aliases,
  every cited path, and counts tokens marked `generated`.
- **Supported viewports, icons and the reference** as sections of the design system.
  The supported floor is recorded before any screen says anything responsive.
- **The `layouts/` tier.** A layout entry owns a frame's geometry and a
  `## Breakpoints` table, every row sourced `design-system.md §…`,
  `design-tokens.json`, `reference`, `generated`, `undecided` or `as {layout}`. The
  surface shell is a layout entry. Screens name theirs on a `**Layout:**` line.
- **`## Render` in a screen.** Every value a screen shows is bound to a field type, a
  catalogued component, a treatment and an alignment; a table's columns declare what
  each does at narrow widths. It mints no claim.
- **`screen-presentation.sh`**, which checks the layout join, the Source vocabulary,
  the Render tables, the components they name and touch equivalents for hover.
- **The UI backfill.** `/inspire-bootstrap design-system backfill` and
  `/inspire-screens backfill` bring an older vault up to all of the above;
  `/inspire:update` runs both when the validators report a gap, after asking which
  reference to measure from. `_references/ui-reference.md` fixes how a reference is
  chosen and read: several widths, a width sweep for breakpoints, computed boxes,
  and breakage recorded as a gap.

### Changed

- **A pattern owns its regions only.** Geometry moves to the layout that frames it.
- **A component a screen names gets its entry in the same turn**, at `to-extract`,
  whatever the evidence bar for extraction.
- **A `stable` screen accepts presentation-only edits** — `**Layout:**`,
  `## Render`, prototype drift — since they shift no claim.

## 0.10.0 — 2026-10-20

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.10.0 keeps the 0.3 layout and the 0.9.0 payload classes.

An action whose stack has a backend profile with `## Bindings` now carries three
more claims, so every test suite that already realizes it has three uncited
claims until a test drives its route. Cite them, or let the next emanation build
the route.

### Added

- **Binding claims.** `{action}/binding/route`, `{action}/binding/dispatch` and
  `{action}/binding/guard` derive from the backend profile's `## Bindings` and
  the action's `actor(…)` preconditions, as the NestJS profile already
  promised. Two backend profiles declaring `## Bindings` are `DR-B1`. Payloads
  and resolution: `_references/derived-contract.md` § Binding claims. The
  TypeScript producer that replaces `emanate-derive.sh` derives them; the Bash
  deriver does not. Before this, a unit could complete with tests that built
  its service by hand while the running application exposed no route.

### Changed

- **NestJS test conventions.** E2E means the application assembled as `main.ts`
  assembles it; a spec that builds a service with fakes is a unit spec and never
  cites a binding claim. Access tests go through the real guard and include a
  denial for the same role in another scope.

## 0.9.11 — 2026-10-02

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.9.11 keeps the 0.3 layout and the 0.9.0 payload classes and adds no file to a
vault. One validator changes, and only in the less strict direction, so no vault
that passed 0.9.10 fails 0.9.11.

`entity-coherence`'s `field-unsourced` — a field that some action reads and no
action writes — was an error at every lifecycle. A draft entity whose writer was
not yet specified therefore could not reach a PR unless its author invented a
writer or deleted a read they believed in. Both are worse than a warning.

### Changed

- **`field-unsourced` is lifecycle-progressive.** It is a warning while everyone
  party to the read is `draft` or `superseded`, and an error once any of them is
  `accepted` or `stable`. "Everyone party to the read" is the entity and every
  action that reads the field. Keying on the entity alone would let an accepted
  action endorse a read of a value nothing produces.
- **A gap ramps; a contradiction does not.** `field-conflict` (one field, two
  types) and `write-on-external` stay errors at every lifecycle: one of their
  declarations is already wrong. `field-orphan-write` stays a flat warning.
- **Promotion still stops it.** `/inspire-domain promote` reviews at the target
  lifecycle, so an unsourced field still blocks the move to `accepted`, which is
  where someone endorses the model.
- The severity tables in `bin/README.md` and `_references/lifecycle-rules.md`,
  and the descriptions in `inspire-domain`'s `review.md`, `effect-touch-matrix.md`
  and both canonical examples, say so.

## 0.9.10 — 2026-09-16

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.9.10 keeps the 0.3 layout and the 0.9.0 payload classes, adds no file to a
vault and changes no validator. It is judgment only — the rule the skills were
already following when two layers answer one question differently, stated once
instead of reinvented per skill.

Four collision rules already shipped, each correct and each stated where it came
up: a descriptor's `**Wire deviation:**` note beats the resolved wire convention,
the project's `CLAUDE.md` beats the shipped git defaults, the prototype beats a
stale screen spec on functional drift, a lesson changes how a skill behaves here.
The **fifth** collision had no answer, so the skill that met one invented its own
— and the expensive direction is obeying a contradiction nobody meant as an
override.

### Added

- **`_references/authority.md` — the authority ladder.** Five rungs ordered by
  reach (runtime → project → decision → module → artifact), blast radius as a
  second axis, and four rules: the narrowest artifact that speaks to the question
  is the authority (**A1**); an override is declared, never inferred (**A2**); an
  override reaches exactly as far as the artifact declaring it (**A3**); a
  repeated override is a decision at the wrong rung (**A4**). Where two scopes
  narrow on different axes and neither contains the other, neither wins — the
  skill says so instead of picking the one it read first.
- **Drift is named.** A narrower artifact that contradicts a wider one *without
  saying so* is drift rather than an override: it is indistinguishable from a
  stale file, from a copy-paste, and from an author who never read the wider rule.
  It is handed back to the owning skill instead of obeyed.
- **`/inspire-workspace review` rule 8** carries that into the global review, and
  routes the third artifact declaring one departure to the rung whose reach
  matches it — `/inspire-adr` for the product, `/inspire-lesson` for the runtime.
- **`docs/adr/adr-specification-authority.md`**, the decision behind the ladder,
  with the alternatives it rejects: a general `overrides:` frontmatter field, and
  enforcing the declaration rule in `review.sh`.

### Changed

- **The skills that already state a case now cite the shape** and keep their own
  wording for their own question — `inspire-code` (SKILL, `tdd.md`,
  `review-dimensions.md`), `inspire-screens`, `inspire-adr`, `inspire-lesson`,
  `inspire-module`, `conventions/README.md` and `git-conventions.md`. No skill
  restates the ladder.
- **Contradicting a current ADR stays a finding, and now says why.** Nothing
  below the decision rung has a place to declare an ADR departure — not a module
  hub, a use case, a descriptor or a screen — and code sits on no rung at all. So
  `/inspire-code review`, `/inspire-module review` and the global review are
  right to flag one without first asking whether it was deliberate, and the
  departure moves to a superseding or amended ADR.
- **What sits off the ladder is a criterion, not a list:** a thing is outside it
  when a validator or a parser reads it. That reaches the shapes an enumeration
  had already missed — the `@claim` token, `emanate-derive.sh`'s refusal classes,
  the `inspire.suite-results/1` manifest — and extends itself to the next one. It
  is deliberately not "notation versus decision": a project that wants a fifth
  lifecycle state is deciding something, and it is off the ladder all the same,
  because the rules reading those four states would not read a fifth.
- **Changing one of those is a release, not a local act.** A lesson teaches the
  *skills*, and the validators are not an extension point, so the path is
  lesson → observer → release.

## 0.9.9 — 2026-09-14

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.9.9 keeps the 0.3 layout and the 0.9.0 payload classes. The release comes from
the same field run as 0.9.8 and closes the other half of it. Both entity units of
that run stalled at their contracter gate on four invariants, and each of the four
named a different entity as its real subject. Nothing mechanical read an
invariant's subject, so the vault passed every gate until a spawned contracter
read the prose and said so — a wave in.

### Added

- **`PR-26`, a plan-time warning for an invariant that may be about another
  entity.** It reads a **prose-only** `## Invariants` entry two ways: its prose
  names another entity document of the vault — the dotted id, the name, or one of
  its fields — or it names no `## Fields` row of its own entity at all. A token
  the entity itself carries is never foreign, so a field name several entities
  share reads as its own.
- **Its vocabulary is the vault's own identifiers**, not a word list, which is
  what makes it self-calibrating: a suite with an entity named `membership` warns
  on "membership" in prose, and a suite without one never does. `unique(...)`,
  `references(...)` and the other V2 heads are already read by
  `keyed-heads.md` § Coherence; this is the entry that has no head for a rule to
  read.
- **A warning, and a heuristic.** It never flips `ready` and never refuses. A
  subject is not something prose states outright, and where a rule is filed stays
  the author's.

### Changed

- **The authoring rule is written where invariants are written.** An invariant's
  subject is the entity it is filed on. An entity states **structure** — what a
  row may hold, which tuples may coexist, what never changes once written — and
  behaviour is the action's, in its preconditions, postconditions and errors. A
  rule about another entity belongs on that entity, or on the referrer that
  declares the reference. A restatement of a `population:` marker, of a
  `references(...)`, or of an action's `Q` head is not an invariant at all.
  `inspire-domain`'s `references/format-entity.md` carries it, and the
  `04_domain` README states it and points there.
- **`keyed-heads.md` § Coherence states its own limit.** All four of its joins
  need a head; a prose-only invariant has none, so no rule there reads its
  subject, and `PR-26` is named as the net — the way `PR-25` is the net for an
  access rule stated in prose.
- **`derived-contract.md` says what derive does not read.** A prose-only entry's
  prose is carried and its subject is not, deliberately: the subject of a sentence
  is not a shape a strict reader can refuse over. What follows — that on the wrong
  entity the claim's only assertable form is an absence, green before anything is
  built — is written down, with both the plan-time net and the contracter's
  `error · specification` exit named.

## 0.9.8 — 2026-09-14

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.9.8 keeps the 0.3 layout and the 0.9.0 payload classes. The release comes from
the second field run of `/inspire-emanate` and gives the loop's output a home. A
run promoted its work onto a branch named after the run, the operator standing on
the launch branch saw a tree identical to the one they started with, and the next
run rebuilt what the last one had already delivered.

### Breaking for existing vaults

**A branch an earlier run left behind is now orphaned.** Runs on 0.9.5 through
0.9.7 promoted onto `emanate/<run-id>` and removed its worktree at the exit. A
0.9.8 run toward the same territory works on `emanate/<goal-slug>` instead and
reads realization from that branch, so it re-emanates every unit the old branch
carries. Merge the branches worth keeping before the next run, or delete them.
Nothing refuses and nothing has to be done to upgrade.

**A run refuses on a dirty launch checkout.** Every branch a run cuts is cut from
the launch branch, so uncommitted work there — an uncommitted `/inspire:update`
among it — now ends the run at t=0 with the paths named. Commit or set aside
before launching, which matters most under `claude -p`, where a refusal is the
readable outcome and a mid-run prompt is not.

**`/inspire:update` adds a line to the project's `.gitignore`.** The seeded block
gains `.claude/worktrees/`, and an existing block that lacks it is extended in
place. Without the line a run's own goal worktree makes the launch checkout dirty
and the next run refuses on it.

### Added

- **The run's home is a goal branch.** `emanate/<goal-slug>`, from the canonical
  goal selector with every run of characters outside `a-z0-9` collapsed to a
  hyphen: `until workspace.login` → `emanate/workspace-login`, a scope-only run
  → the scope's last path segments, neither → `emanate/all`. It is cut from the
  launch branch when it does not exist and the launch branch is merged into it
  when it does, so it is never behind its base. A conflict in that merge refuses
  at t=0.
- **Its worktree persists.** `.claude/worktrees/emanate-<goal-slug>` is kept for
  as long as the branch exists, and a later run toward the same goal finds it,
  advances it and works in it. `plan` runs there, so a unit an earlier run
  promoted reads as realized and the next run builds on it instead of rebuilding
  it. The launch checkout is never moved and never written.
- **`--variant <word>`** appends `-<word>` to the slug and is the whole of the
  collision guard, replacing the random suffix: an A/B pair is
  `emanate/<goal-slug>-a` and `-b`, kept apart because the operator named them.
- **The report travels with the work.** `.inspire/last-emanation.log` lives in the
  goal worktree and each block it writes is committed on the goal branch —
  identity at t=0, one per wave, one at the exit. Every earlier run's account
  stays in that branch's history where `git log -p` finds it.
- **The closing block names where the work is** — the goal branch, its worktree
  path, the one command that shows the effort
  (`git -C <worktree> log --oneline <launch-branch>..`) and the diff-stat against
  the launch branch. It also names every worktree the run leaves on disk.
- **`materialize.sh` seeds `.claude/worktrees/`** into the `.gitignore` block, on
  init and on update.
- **A golden for the compounding case.** `emanate-plan`'s
  `goal-second-run-reuses-realized` shows a second run toward one goal reading the
  first run's unit as realized, with the floor dropping from 3 to 1.

### Changed

- **Per-unit integration branches carry the run stamp** —
  `emanate/<goal-slug>-<unit-slug>-<run-stamp>` — and every phase worktree the
  same name flattened, plus its phase:
  `.claude/worktrees/emanate-<goal-slug>-<unit-slug>-<run-stamp>-<phase>`. One
  rule names all five, and a tree a crashed run left behind never blocks the next
  run of the same unit. The run id stays a trailer and the log's identity.
- **A stalled phase's worktree is kept.** It is the only copy of what that phase
  emitted, and nothing it holds is committed anywhere — work no overseer approved
  and no gate judged does not enter the history the operator reads. A phase that
  completes still has its worktree discarded at its own harvest. The run report
  names every kept tree and clearing them is the operator's.
- **Every tool that reads tests names its working directory.** `plan` runs in the
  goal worktree; `emanate-results.sh` and the gate run in the unit's verify
  worktree. The second field run invoked the gate from the launch checkout, where
  the contracter's specification does not exist, and read `GV-01` on all four of
  the unit's claims.
- **`unattended.md` § The morning after and § A/B are rewritten** for the goal
  branch. `--halt post-PR` opens the pull request from it, and a second run toward
  the same goal grows that PR rather than opening another. Two goals sharing a
  unit each emanate it unless the first has merged; v1 keeps one live goal branch
  per checkout.
- **§ Permission posture states that the loop never depends on a destructive git
  form** — `worktree remove --force`, `clean -fd`, `branch -D` — to make progress,
  because a harness may refuse any of them and a refusal mid-run has nobody to
  answer it. Each of the loop's three cases is shown to meet it.

## 0.9.7 — 2026-09-10

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.9.7 keeps the 0.3 layout and the 0.9.0 payload classes. The release comes from a
governed project whose artifacts run 30–60 words a sentence and were failing
review for it, and it moves the writing contract's teeth off length and onto what
a sentence says.

### Breaking for existing vaults

**A vault that was failing review on sentence length stops failing.** `R2` and
`R5` can no longer reach `error` at any lifecycle state, so an `accepted` or
`stable` artifact that blocked a commit on a long sentence now reports a warning.
The counts also move: `R2` warns past 35 words rather than 25, and `R5` past 8
sentences rather than 6, so a vault sitting between the old and new thresholds
goes quiet. Nothing has to be done by hand.

**A vault that was failing review on historical language stops failing.** `R6` is
a warning at every lifecycle state too. `R4` — a synonym
`00_bootstrap/glossary.md` rejects — is the one style check that still reaches
`error`, because it reads a declaration the team wrote down rather than judging
how a sentence reads. **Nothing gates a commit on style.**

**`R7` reports for the first time.** Every artifact is scanned for a closed list
of intensifiers, so the first run after upgrading may report findings on prose
that was never checked. They are warnings at every lifecycle state.

### Added

- **`R7` — name the thing, not a figure of speech.** No metaphor, no
  personification of a mechanism, no intensifiers. The metaphor half is authoring
  judgment; `prose-style.sh` checks a closed list of 13 intensifiers (`simply`,
  `merely`, `of course`, `seamless`, `elegant`, `powerful`, …), first hit per line,
  warning always. `fast`, `intuitive` and `robust` stay out of it — those name a
  measurable property, and the vague-language discipline already owns them.
- **`R8` — say it once.** A fact restated is not a fact reinforced. The contract
  names the five shapes a restatement takes, the paragraph-after-a-table among
  them. Judgment only: no check separates a restatement from a second claim.
- **The contract binds a session's replies, and arrives with the session.**
  `session-start.sh` injects the five rules alongside `output_language`, because a
  skill reference reaches the prose a skill writes and nothing reaches the prose of
  a plain reply. The seeded `CLAUDE.md` carries the same summary under
  § How prose is written here, which `/inspire-bootstrap init` leaves in place. An
  existing project keeps its own `CLAUDE.md` — the hook is what reaches it.
- **A § Reports and replies section in the contract.** Room is earned by something
  to decide or to do, never by effort; the room comes out of the prose and never
  out of the evidence, provenance included.

### Changed

- **`R6` widens from the past to everything that is not the present.** It now
  covers the future ("pagination arrives in a later release") and the negative
  space ("this is not a cache, and it will never persist") beside the history it
  already covered. A present-tense prohibition stays: "write to this table only
  through X" constrains the reader rather than describing the artifact by
  exclusion. The mechanical token list is unchanged and still covers the past
  alone — every candidate token for the other two halves (`will`, `not`, `never`)
  carries its present-tense meaning far more often.
- **`R2` and `R5` state a rule instead of a cap.** One claim per sentence, one idea
  per paragraph. A forty-word sentence stating one thing satisfies `R2`; a
  twenty-word sentence stating three does not. The counts are where to look, which
  is why neither check can fail a review.
- **`R6` stops ramping.** Historical language is a warning at every lifecycle
  state, in every layer. Rewriting a settled artifact's prose is not work a commit
  should be held for, and the token list reaches the past alone, so a clean `R6`
  run says little about the rule as a whole.
- **The info note drops its version stamp** — *prose-style mechanical checks are
  en-only* rather than *en-only in 0.7*.
- **The manual documents the contract.** How-to gains a § Prose section carrying
  the eight rules, what the validator reaches, and the severity split.

## 0.9.6 — 2026-09-10

Upgrade with `/inspire:update` from any released version. Nothing moves on disk
and no refusal class is added or changed: 0.9.6 keeps the 0.3 layout and the
0.9.0 payload classes. Both fixes come from a governed project running 0.9.1 over
its own vault, and both are the same shape of defect — a validator that cannot
see something correct and says nothing about it.

### Breaking for existing vaults

**A vault with a kebab-case module slug is validated for the first time.** Those
artifacts were skipped in silence by every rule, so a passing `review.sh` on such
a vault was never full coverage, and the first run after upgrading may report
findings that were always there. Nothing has to be done by hand to upgrade, and
nothing refuses; but a module at `accepted` or `stable` puts its findings at error
severity, where both hooks exit non-zero — so budget for them before promoting.
The reporting project measured nine such artifacts in one module. Any count taken
off `review.sh` before this release was counting a partial view of such a vault,
and is worth re-taking.

### Fixed

**A kebab-case module slug is discovered.** `sdd_find_actions` and
`sdd_find_entities` recognise a domain artifact by the dotted segment count of
its leaf filename, and matched those segments without a hyphen — so a module
whose slug is kebab-case, which is the convention INSPIRE itself gives for a
multi-word module, was never discovered by anything. No rule read those files, no
id of theirs entered the index, no frontier could reach them, and
`emanate-derive.sh` refused a well-formed descriptor when named outright. Nothing
reported any of it: a rule that discovers no file emits no finding, so the module
was missing from a passing `review.sh` run. The same audit put the hyphen into
`prose-style.sh`'s id stripper, where a kebab-case id was being read as prose
words.

**An aliased wikilink resolves against its target, not its label.**
`[[../../01_adr/adr-audit|the audit decision]]` was resolved by looking up *the
audit decision*, so a correct link reported as dangling — 53 such findings in the
reporting vault, none of them a broken link, and errors rather than warnings on
any module at `accepted`. The target is the left of the pipe everywhere now,
including the escaped table-cell form the screens substrate writes
(`[[a.b\|a::b]]`), and a finding on a genuinely dangling link names the target
rather than the label. `adr-maturity-matches-features.sh` read the label too, and
silently skipped the maturity check behind every aliased ADR citation; it now
reads the target through the same one implementation, `sdd_wikilink_target`. The
id readers are unchanged and still take the right half — a link declares an id
there and points at a file on the left, and the two questions have one home each.

## 0.9.5 — 2026-09-09

Upgrade with `/inspire:update` from any released version. Nothing moves on disk,
no refusal class is added or changed, and **there is nothing to do by hand
afterwards**: 0.9.5 keeps the 0.3 layout and the 0.9.0 payload classes. Both
changes come out of the same field run 0.9.4 was written from — one fact the
emanation loop could not see, and one thing it had no home for.

### Added

**`unit.population` reaches the derived contract, so no phase reads the vault for
it.** An entity's `population: external` marker is a structural claim — no
SDD-layer action writes this entity — and until now it stopped at the knowledge
base: three rules consulted it and nothing carried it into a run. That left the
one fact telling a contracter *there is no write path to declare* and a tester
*there is none to exercise* to be inferred by personas who are forbidden to open
the vault. In the field run a contracter got it right from an invariant's prose,
and an overseer then re-derived the same fact from the entity document to rule on
the unit. `inspire.derived-contract/1` now carries it as `unit.population`, the
frontmatter value or `internal` where the field is absent, on the entity kind
alone and on the refusal object as well — a unit does not stop being externally
populated because its document is malformed. The addition is additive: a consumer
reading `.unit.kind` or `.unit.id` is untouched. `emanate-plan.sh` carries it into
`units[]` — `null` for every kind that is not an entity — and **decides nothing
with it**: no wave, no readiness class and no refusal reads the key. It is there
so which entities have no write path is legible from the plan JSON, not so a brief
can repeat it; `contracter.md` § Emission and `tester.md` § The claim list say what
it changes for each role, and `run.md` § the spawn brief now uses the marker as the
worked example of the unit-specific paragraph a brief may never write.

### Fixed

**The turn branch has a stated home, and it is not the operator's checkout.**
§ The branch scheme said where the turn branch is cut from and never where it
lives while the run does, though promote needs it checked out somewhere — a merge
commit with trailers cannot be made against a bare ref. The field run answered by
default: its reflog shows the operator's own working tree moving to the turn
branch at t=0 and still standing there a day later. Nothing was merged into it,
because that run never reached promote; the exposure is that it could have been.
A run now cuts the turn branch into a worktree of its own,
`.claude/worktrees/emanate-<run-id>`, removed at the run's end immediately before
the closing block — which is what lets that block report whether the removal
happened. **The launch checkout is never moved**, by the rule that already
detaches every phase worktree: a run that has vouched for nothing does not stand
in the operator's tree. The run report's closing block gains **where the work
is**, and `unattended.md` § The morning after now says why "delete the turn
branch" is a command the operator can actually run — nobody is standing on it.

## 0.9.4 — 2026-09-09

Upgrade with `/inspire:update` from any released version. Nothing moves on disk,
no artifact shape, rule or refusal class changes, and both findings this release
adds are **warnings**: 0.9.4 keeps the 0.3 layout and the 0.9.0 payload classes.
It is the first release written from a *field run* — one unattended
`/inspire-emanate` against a governed project — so nearly all of it is doctrine
the loop turned out not to have, rather than code.

**Two things to do in an existing project afterwards, and neither is the
upgrade's to do for you.** `00_bootstrap/stack.md` gains a `## Worktree recipe`
section, and KB seeding is additive per path — a `stack.md` already on disk is
never rewritten — so the heading has to be added by hand; the skeleton shows the
shape and `/inspire-bootstrap`'s stack interview carries the questions and a
measured example. Until it is there, `/inspire-emanate plan` warns `PR-24` on
any project that declares test-infrastructure components. Separately, `PR-25`
starts warning wherever a precondition or error states its access rule in prose
— 51 bullets across the field run's vault — which is authoring work the warning
surfaces, not a defect the upgrade introduces.

### Added

**An access rule stated in prose no longer emanates a public route in silence
(`PR-25`).** A framework profile derives a route's guard from an
`actor({role})` precondition and derives a **public** route from its absence,
and that rule is silent in both directions: a precondition that states the same
rule in prose renders no guard, derives only a test-oracle claim about its own
prose, and the suite goes green over an unguarded endpoint. Measured in the
field vault: 158 precondition bullets, none with an `actor(...)` head, 51
stating an authorization rule in prose — `workspace.user.create` would have
emanated as a public user-creation endpoint. `/inspire-emanate plan` now warns
when a headless precondition or error names an authorization concept, over the
whole frontier rather than what realization leaves, one finding per unit naming
every key. The vocabulary is `_keyed-heads.sh`'s `KH_PROSE_AUTHZ_PHRASES`,
sitting beside `W-1`'s constraint list and read by the same matcher so that one
answer to "does this prose say X" cannot become two. Both lists are heuristics,
so neither blocks anything: `ready` does not flip and the head stays the
author's to write. Plan owns the check rather than `review.sh`, because an
emanation run never invokes `review.sh` and a check the hands-off run cannot see
protects nothing.

V3 has no spelling for "any authenticated caller" and none for a membership
relationship, which is why some of those bullets are prose in the first place.
That gap is handed to `format-action.md`'s owner as a ticket rather than settled
by a warning.

**The worktree recipe: `## Worktree recipe` in `stack.md`, and `PR-24`.** A fresh
phase worktree is not a tree the suites run in, and the three things missing are
the same three in every project — environment values, dependencies, generated
artifacts. The field run improvised all three before its first spawn, for
fourteen minutes, with a person watching; unattended, that quarter-hour is
charged to the window and its conclusions are whatever the session inferred. The
recipe is now project-declared, one row per step in the order they run, read by
`plan-stack.sh` exactly as `## Test infrastructure` is and reported as
`preflight.worktree_recipe` — the one list in the plan JSON that is deliberately
**not** sorted, because the order is the recipe. It is reported and never
interpreted: which row provisions what is the project's business, and a keyed
grammar would put a schema in the knowledge base where a human writes prose.
`PR-24` warns on its absence, keyed on declared components exactly as `PR-22`
is, and `unattended.md` treats that warning as blocking a *schedule* even though
it never blocks a run.

The environment source may **not** be the operator's `.env`: an agent's harness
refuses every path whose basename is `.env`, read or write, so a recipe naming
one is a recipe no run can execute. That is verified behaviour, not a
preference.

**The run report has a shape:
`inspire-emanate/references/report-skeleton.md`.** § The run report always
specified what the log carries; it never specified a form, and the field run
produced a 299-line diary with no opening skeleton, no per-wave block and no
closing section — good content, and none of the lines an operator opens the file
for. There are now three block kinds written at three fixed moments: an identity
block at t=0, one per wave close, one at the exit. `run.md` keeps the meaning and
the skeleton keeps the form, so a line added to the list gets a slot carrying its
label and nothing more and the two files cannot drift into two answers. A slot
with no answer is filled with the reason — *drill skipped — no language profile*,
*nothing dropped* — because an absent slot reads as an oversight.

Two rules bind every slot. **The last position wins**: a conclusion the run
revises is corrected where it stands, never left beside the correction, since a
report carrying a position its author no longer holds claims something that did
not happen. **The file is tracked** — so is `.inspire/last-upgrade.log`; the
seeded `.gitignore` block names `.claude/settings.local.json` and nothing else,
so no release ever excluded either, and this states that rather than leaving it
to a default. No `/inspire:init` change: a project whose own `*.log` rule hides
the file chose that itself, and init reports what a rule shadows rather than
editing an operator's `.gitignore`.

### Changed

**A spawn brief is pointers and facts, and a unit-specific "what you emit"
paragraph is forbidden.** The field run's brief told an entity's contracter to
emit "domain type, DTOs, semantic-type validators at the owning boundary, the
Prisma model, and one migration". `contracter.md` § Emission has no such row —
an entity's fields map to the persistence model and one migration, and a DTO
renders from an **action's** inputs. The contracter obeyed the brief over its
doctrine, both overseers rejected the DTO as a mass-assignment shape, and a
rework cycle went on an instruction no persona chose. A brief cannot make a
role's judgment better, and it is the only thing that can make it worse.

A rework hand-back is a brief too, and it carries less: the overseer's findings
**verbatim**, plus any input the orchestrator corrected, and nothing else. Where
the orchestrator disagrees with an overseer it says so in the log and hands the
findings back unchanged. The eight-phase table's *writes* column is now
normative — outside prepare and harvest the orchestrator writes nothing inside a
phase worktree, and deleting a probe before harvest does not make it a
non-write, because a boundary the overseers read must be the persona's work or
the gate is grading a mixture. A claim the orchestrator wants verified goes to an
overseer or into the report as unverified. And live infrastructure is touched by
verify's declared commands and by personas in their own worktrees, by nothing
else: no ad hoc SQL, during the run or in the conversation after it.

**Nothing the loop runs shares a migration plane, and none of them is a plane the
operator keeps.** A wave's units run in parallel against whatever the recipe
points them at, so a shared store gives two personas one migration history: the
field run ended a wave with one entity's migration applied and its sibling's
pending, from two contracters that both saw the hazard and drew opposite
conclusions. Each phase worktree, and verify, now gets its own **disposable**
plane — a schema, a database, a container, whichever the recipe provides. A
store that offers no unit of isolation at all is one this loop cannot run a wave
against, and the honest answer there is to say so in the report rather than share
one plane and hope. Two consequences: a persona may apply its own migrations,
because a thrown-away plane freezes nothing the overseers have not approved; and
the loop never applies anything to a plane the operator keeps, so a run they
discard leaves their database as it found it. The migrations reach a shared plane
when the operator deploys the merged PR, in the order the files landed on the
turn branch — which is the promote order, and nothing in that chain consults a
filename's timestamp.

**An applied migration is immutable even for a comment, and verifying is not
applying.** A tool that records having run a file records a digest of it too, so
one appended line makes the file disagree with its own history. Measured on a
Prisma stack, and the shape is what matters rather than the tool: a status check
and a deploy both still reported clean while the next development-mode migrate
demanded a full schema reset — a defect that hides from the two commands anyone
would run to look for it. `contracter.md` § Persistence is append-shaped carries
it, together with what a contracter *may* do to a plane it did not create: ask
whether it is reachable and what it has run, and probe a store behaviour in a
schema it creates and drops, leaving the shared schema and the migration history
exactly as found.

**§ prepare says how a worktree becomes runnable, and the proof moved rather than
being added.** § t=0 step 4 already baselined the suite; it now does so in a
recipe-provisioned worktree, so a recipe that yields no green suite refuses the
run in the same breath as a red baseline — once, before the first spawn, rather
than per phase. It cannot be re-proven per worktree in any case: the tester's
tree has no bodies in it, so a green suite there would mean the freeze did not
happen. A recipe step that fails is an infrastructural failure, not a puzzle to
solve: an orchestrator that improvises around a broken step ships a run nobody
can reproduce.

### Fixed

**A wrapped catalog bullet no longer loses its continuation.** `derive`'s
pattern and component reader printed a `## Structure` or `## Variants` line only
when it started with a list marker, so a bullet wrapped at 80 columns reached the
derived contract as its first line only, with no refusal and no warning. In the
field run a variant arrived as *"fields bound to the study's configured value
sets,"* and lost *"each showing the code system alongside the display text"*; the
contracter, told by its doctrine that the contract is complete by construction,
froze an interface that could not express it. An item is now its marker line plus
its indented continuations, joined and normalized as one. The two exclusions are
as load-bearing as the join: a flush-left line stays **out**, because it cannot
be told from the tokens paragraph both sections sit beside, and an indented
sub-bullet opens its own item. Swallowing prose would be the same defect as
dropping it.

The domain readers need no such join and did not get one: a keyed entry's
identity is on its first line and the prose after it is diagnostic, while a
catalog bullet has no key — the prose **is** the contract. `## Notes` on a
catalog entry is ruled **not carried**, stated in `derived-contract.md` and
warned about in the pattern template, so a requirement written there is visibly a
requirement lost rather than a silent one.

**Nothing shipped links into `docs/adr/` any more.** The lessons layer README
carried a relative link that resolves to nothing in a materialized project, and
`inspire-lesson`'s `SKILL.md` and `lessons-format.md` sent an operator out of
their project by absolute URL to read the methodology's internals. All three now
state what the runtime does: nothing re-applies or archives a lesson yet, so
until that flow exists both are the operator's, and capturing still pays.

**A stamp is a column only where the entity declares the field.** `nestjs.md`'s
"Keys and stamps" read as putting `created_at` and `updated_at` on every table,
which contradicts the format it serves — stamps are declared per entity as
fields. The clause now fixes their *rendering* and never their presence, and
`contracter.md` § Emission carries the general rule: a profile's § Persistence
decides how a column is rendered, never which columns exist. An entity declaring
one stamp and not the other withheld the second.

**The canonical compile stub passes the profiles' own lint gate.** The stub rule
asked for "the smallest thing its language needs to type-check", and
`strictTypeChecked` turns `no-unused-vars` on for parameters while no framework
profile declares an `argsIgnorePattern` — so the obvious stub was a lint error,
with no escape for a class method and none the escape-hatch ratchet permits.
`typescript.md` § Compile stub now states the idiom (a throw whose message names
every parameter) and the trap. The gate is unchanged: relaxing it would weaken
`no-unused-vars` permanently for an artifact the implementer deletes.

## 0.9.3 — 2026-09-09

Upgrade with `/inspire:update` from any released version. Nothing moves on disk
and nothing in a vault has to be re-authored: 0.9.3 keeps the 0.3 layout and the
0.9.0 payload classes, and no artifact shape, rule or refusal class changes. One
constraint changes **oracle**, which changes what the gate expects of an entity
unit — never what an entity document says.

### Changed

**`immutable` is a store-oracle claim, and the migration carries it.** It was a
*test*-oracle claim with nowhere to be tested: the write path a test would go
through is a repository, which the entity that declares the field never emits;
a `readonly` on a declaration is erased before the store sees an update; and the
`nestjs` profile said as much itself — *"`immutable` has no column form: it is
enforced in the repository and asserted by a test"*. Nothing enforced it. A raw
`UPDATE` changed a primary key in one statement, while the gate fired `GV-01` on
the uncited claim and stalled the unit. So the constraint takes a column form,
the way `unique` takes an index: `keyed-heads.md` § Oracles moves it to the store
row and argues it there, and the `nestjs` seed declares the form — a
`BEFORE UPDATE` trigger in the same migration that creates the column.
`contracter.md` gains the rule that a store-oracle constraint is the contracter's
alone, and refuses the emission when a profile declares no form for one rather
than emitting the field bare.

**For an entity your project already emitted, nothing retroactively grows a
trigger.** The upgrade changes what the *next* emanation emits and what the gate
expects; a table created before 0.9.3 keeps whatever it had. Re-emanating that
piece (`--reemanate`) is what produces the migration, and until then the claim is
in the same state it was in before this release — asserted by nothing.

**A rule spanning two entities is filed on the side that declares the reference.**
The same field run stalled a unit on an invariant written on the *referenced*
entity — *"every staff reference resolves to a row here"*. That entity can assert
nothing of the sort: the rows are another entity's and so is the foreign key.
Declared where it belongs, on the referring field's `references(...)`, it is a
store claim the migration already carries. `format-entity.md` § Constraints and
invariants states it, and a new *which-side* interview probe stops inviting the
wrong spelling. No rule changes: the **headed** spelling was already an error,
since every argument of a V2 head must be a field of the entity declaring it, and
the prose-only spelling is not mechanically distinguishable from legitimate prose.

**The emanation loop names what may end a turn.** `SKILL.md` promised "zero human
turns between t=0 and the report — never a waiting prompt", and no reference said
what a waiting prompt *is* in this harness: an ended turn with units short of
terminal and no agent in flight. Nothing wakes the orchestrator, so the run stops
without exiting — no report, no failure, no next wave. `run.md` § Liveness states
the rule (a turn may end in exactly two states), orders the acts that follow it —
the next spawn precedes any operator-facing text in the same turn, and the chat
gets the report once — and § The wave schedule adds the other half: a unit
advances on its own boundary, never on its wave's. `unattended.md` names the
`claude -p` turn-boundary question as **unverified** rather than guessing at it.

### Fixed

**`GV-01`'s remedy named a state the verdict schema never had.** It read *"have
the tester cite this claim, or report it as untestable"*, and no field, status or
exit represented that second branch. It now reads *"…or fix the artifact that
declares a claim no test can reach"*.

## 0.9.2 — 2026-09-08

Upgrade with `/inspire:update` from any released version. Nothing moves on disk
and nothing in a vault has to be re-authored: 0.9.2 keeps the 0.3 layout and the
0.9.0 payload classes, and no rule, refusal class or contract shape changes.

### Changed

**`/inspire:init` and `/inspire:update` do about half the process spawning they
did.** The per-file installer forked six processes for every file it wrote —
`dirname`, `mkdir -p`, `mktemp`, `cp`, `chmod`, `mv` — around 200 files per run.
The temporary file is now created by a redirect under a umask the applier pins,
so 0644 is the mode it is born with and only the two executable classes
(`bin/*.sh`, `hooks/*.sh`) still need a `chmod`; the parent directory is derived
by parameter expansion and created only when it is absent. An init drops from
~1100 spawns to ~625.

The guarantees are unchanged, and deliberately so: the write is still
temp-then-rename per file, so an interrupted run still leaves either the old
bytes or the new ones and never a half-written file; the mode still lands before
the rename; and the materialized tree is byte-for-byte and mode-for-mode
identical to what 0.9.1 produced.

**Every validator starts a little faster.** `_lib.sh` called `dirname` four
times at every source to derive the sibling KB layer roots from the spec root.
It derives the parent once, with parameter expansion, and answers exactly what
`dirname` answered — including the trailing-slash, no-slash and root cases. This
is per *invocation*, and `/inspire-emanate` spawns a validator per unit per rule,
so it compounds where it matters.

No rule, severity or refusal class changes in this release. The two runtime files
above are the only ones whose hashes moved, so an upgrade reports them as ours
and updates them; a project that had edited either is asked, as always.

## 0.9.1 — 2026-09-08

Upgrade with `/inspire:update` from any released version. Nothing moves on disk
and nothing in a vault has to be re-authored: 0.9.1 keeps the 0.3 layout and the
0.9.0 payload classes.

### Fixed

**A mutual or self foreign key no longer refuses the whole run.**
`/inspire-emanate plan` treated every `references({module}.{entity})` constraint
as an edge that orders a wave, so the two shapes present in any real data model
— a mutual pair (a case pointing at its current report while the report carries
a `nonnull` case id) and a self reference (a `supersedes_id` chain, a comment's
`parent_id`) — were cycles, and `PR-11` refused every unit in them. Nothing
warned beforehand: `acyclic-deps.sh` reads an action's frontmatter `requires:`
chain, and these edges are field constraints, so `review.sh` exits 0 on a vault
the planner then refuses.

The discriminator was already authored, and is not new vocabulary: **`nonnull`
is what makes a reference structural.** A row carrying a `nonnull` foreign key
cannot exist before its target, so the target is built first. Without `nonnull`
the reference is *deferred* — the column is populated once both sides exist —
and build order is free. Two exemptions now sit beside the navigation one, and
both **drop the ordering only**: the edge still gates readiness at error
severity, so `PR-02` and `PR-03` fire on a deferred edge exactly as before.

- **A deferred reference never orders a wave** — a `references(…)` on an entity
  **field** whose `Constraints:` line does not carry `nonnull`. An action
  **input**'s `references(…)` always orders: `nonnull` is barred from an input's
  line (`OS-A7` — the `Required` column owns required-ness), so its absence
  there says nothing.
- **A self edge never orders a wave**, unconditionally — no unit precedes
  itself, and a `nonnull` self reference is unsatisfiable as data anyway. A self
  `requires:` on an action keeps its own owner: `acyclic-deps.sh` reports it as
  a self-loop, at error severity.

**`PR-11`'s remedy names the actual lever.** The cycle arm that fires on the
wider edge set said "fix the `requires:` chain", which no field constraint has.

### Changed

**`requires[]` entries carry `ordering: bool`**, in the derived contract
(`inspire.derived-contract/1`) and in `units[].requires` of the plan
(`inspire.emanation-plan/1`). Both additions are additive — a consumer reading
`.kind` / `.id` is unaffected — and an entity reached by both a structural and a
deferred field is still **one** entry, ordering `true`.

**A `--goal` or `--reemanate` closure no longer pulls in a unit reachable only
through a deferred edge.** Closures walk ordering edges, and such a unit is not
a build-time dependency. This is the intended reading and it narrows what some
selectors match.

**A floor can shrink, never grow.** A vault whose nullable edges lengthened its
critical path gets a shorter floor, so a run that refused an under-budget
`--ceiling` may now succeed. Nothing that planned before stops planning.

## 0.9.0 — 2026-09-03

Upgrade with `/inspire:update` from any released version. Nothing moves on disk:
0.9.0 keeps the 0.3 layout and adds one payload class, `.claude/agents/`, which
arrives as a plain creation.

### Breaking for existing vaults

**Pattern and component catalog entries must declare a `**State:**` line.**
`/inspire-emanate` refuses any entry that carries none, or carries a word
outside the closed pair `to-extract` | `implemented`, as `DR-C1`. There is no
grace, no default and no seeding: the line is the entry's lifecycle, and a unit
whose lifecycle nothing states is a unit no run can place. A vault written
before 0.9 carries no such line on any entry, so **first emanation refuses until
they are added**. The remedy is to add the line to every entry under
`inspire_kb/05_screens/patterns/` and `inspire_kb/05_screens/components/` —
`to-extract` if no code stands behind it yet, `implemented` if it exists in the
code. No review rule owns a catalog entry's shape, so nothing warns ahead of
the refusal.

**The pre-PR unendorsed count jumps.** Pattern and component catalog entries are
now inside artifact trust's endorsement scope; through 0.8.0 they were excluded
by construction. So `trust.sh report --summary`, which the pre-PR hook prints,
counts every existing catalog entry as unendorsed the moment a project upgrades.
This gates nothing — the trust report carries measurements, never findings, and
is never a gate — but the number is real and it will not fall on its own.
`trust.sh endorse <file>`, run only after an explicit operator yes, is the only
thing that writes the block. A skill may recognize an endorsement moment and
propose one at a top-rung promotion, as `/inspire-domain promote` does, but
`/inspire-screens promote` — the skill that owns these entries — reaches no
such moment, so nothing will offer. Endorsement is a human act and stays one,
so a project that wants the count down endorses the entries by hand.

**The five old-shape presence classes warn everywhere in 0.9 and ramp in the
release after it.** `OS-A1`, `OS-A3`, `OS-A4`, `OS-E1` and `OS-E3` report a
domain or feature artifact written in the pre-keyed shape. In 0.9 they are flat
warnings at every lifecycle state, so an upgraded vault stays green at pre-PR
and at `promote`; in the next release they ramp with the tier-3 columns and
block at `accepted` and `stable`. **`/inspire-emanate` refuses an old-shape
artifact regardless of that grace** — the same file warns under `review` and
refuses under the loop. A touch pass through the owning skill is the migration,
and the grace is the window for it.

**Screens written before 0.9 read as `draft`.** A screen file with no
frontmatter at all — every screen any released version wrote — emits warnings
only, by design. Minting its identity block (`id` · `module` · `screen` ·
`lifecycle`) puts it on the ramp, where `## Purpose`, `## Bindings` and
screen-coherence become errors at `accepted`. Identity is write-once at every
lifecycle, `superseded` included, so mint it through `/inspire-screens update`
rather than by hand. `## Instantiation` is retired: its declarations move to
keyed `## Bindings` rows, and a screen still carrying the section is reported
on the same ramp.

### Added

- **`/inspire-emanate` — the unattended emanation loop**, the fifteenth agent
  skill and the second of the codification family. It is not an `inspire-code`
  subcommand: the session that loads it is the orchestrator. `plan` answers
  readiness read-only and refuses rather than start a run that provably cannot
  reach its goal; `run` walks each wave, spawning each of a unit's three
  personas into its own phase worktree, gating on the two overseers (which
  write nothing) and on a deterministic verdict, and promotes git-side — a
  merge carrying trailers, never a knowledge base write.
- **The `.claude/agents/` payload class**, carrying the loop's five role shells:
  `inspire-contracter`, `inspire-tester`, `inspire-implementer`,
  `inspire-security-overseer`, `inspire-quality-overseer`. A shell is an
  identity, a `tools:` permission envelope and a pointer at its doctrine. The
  overseers carry only `Read, Grep, Glob`. The overseer roster is
  additive-only: a project may add its own, and the two shipped ones cannot be
  removed.
- **The loop's mechanics in `.inspire/bin/`** — `emanate-derive.sh` (a unit's
  knowledge-base artifacts to a derived contract), `emanate-plan.sh` (frontier
  to dependency waves, with every readiness check), `emanate-gate.sh` (claims ×
  citing tests × suite result to one pass/fail verdict), `emanate-results.sh` (a
  test runner's report to the manifest the gate reads), `emanate-harvest.sh` (a
  phase worktree's owned diff to one integration commit) — plus the sourced
  units under `.inspire/bin/lib/`. These are tools, not review rules: no gate
  runs them.
- **`/inspire-screens update`** — the touch interview for an existing screen.
  The loop's refusal messages already named it; it did not exist, so a refused
  screen left the operator nowhere to go.
- **Screen substrate.** A write-once identity block, a route derived from
  `module` + `screen`, screen-owned keyed `## Bindings` (Data · Dispatches ·
  Navigation · States), a four-state lifecycle, a required `## Purpose`
  paragraph, region-shaped pattern starters, and the new rule
  `screen-coherence.sh` (identity, keyed bindings, internal references, the
  screen↔pattern-region join).
- **Keyed domain and feature shape.** Named invariants `I{n}`, keyed behavior
  steps `B{n}`, stated pre/postconditions `P{n}`/`Q{n}`, per-field
  `Constraints:` lines, and three new tier-3 rules — `keys-present.sh`,
  `constraints-mechanics.sh`, `head-referents.sh` — over one shared grammar in
  `_keyed-heads.sh`.
- **Component and pattern become emanatable unit kinds**, so a screen waits for
  its pattern's and its components' wave.
- **Readiness is read from the tests, not from the vault's word.**
  `emanate-plan`'s frontier is every `accepted` unit minus whatever the citation
  scan shows already realized, so an edge into realized work is satisfied and an
  empty frontier is a success rather than a refusal. Dependency edges are
  ordering edges only: a navigation edge warns (`PR-02` / `PR-03`) where an
  ordering one errors, because a screen may be emanated while the screen it
  links to is still a draft — a link out with nowhere to land is a broken
  affordance, not a missing dependency.
- **A language axis for stack profiles.** A framework profile names the
  `layer: language` profile it renders under; the template ships `typescript`,
  and `react`, `nestjs` and `angular` declare it. `ios` and `android`
  deliberately declare none, so the loop refuses a unit built under them
  (`PR-06`) rather than emanating it under a language it never chose.
- **Reference documents** for each new contract — `derived-contract.md`,
  `emanation-plan.md`, `gate-verdict.md`, `keyed-heads.md` — and the coding
  loop's judgment refiled **by role** under
  `inspire-code/references/roles/` (contracter · tester · implementer ·
  security overseer · quality overseer), so a rule has one home and the
  attended and unattended paths read the same doctrine.

### Changed

- **Artifact trust's endorsement scope admits pattern and component entries** —
  the change behind the count jump above. A screens `_index.md` stays outside
  it at any path: it is rebuilt nav content, so endorsing one is drift by
  construction.
- `/inspire:init` and `/inspire:update` hash in batches. Only the speed
  changes: every path materialization writes is still byte-identical to what
  the plugin ships, which is what the estate asserts. The payload itself does
  grow this release — 196 shipped paths against 0.8.0's 144 — so an upgraded
  project does gain files; the batching is not why.
- The manual documents fifteen skills, in a seven / two / six family split.
