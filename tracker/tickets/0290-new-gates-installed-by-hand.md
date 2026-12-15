---
id: 0290-new-gates-installed-by-hand
title: "0290 — a tool a stack skill starts to gate is installed by hand in an existing project"
created: 2026-12-07
updated: 2026-12-15
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: Mid
skills: [code]
status: Open
blocked_by: []
related_to: []
---

## Origin

Found while writing the early adopters' announcement of INSPIRE 0.27.0–0.29.0. 0.27.0 made the
NestJS stack skill gate `check-schema-names.mjs`, and the only way to tell an existing project
what to do was a manual step: copy a file, edit the `lint` script, and rename the duplicate DTO
classes first. Every NestJS project has to do it, by hand, before its next pre-PR hook and its
next INSPIRE Factory run.

Rewritten on 2026-12-15, after the maintainers' review: INSPIRE 0.31.0
(`0290-gate-scripts-in-inspire-bin`, Genomcore/inspire#230) ships both gated scripts in
`.inspire/bin/`, and the stack skills gate that path. There is nothing to copy any more: what an
existing project still does by hand is edit its config. **Merge this ticket after INSPIRE 0.31.0
reaches `main`** (Genomcore/inspire#236), because it describes that release.

## Description

### What happens today

- A stack skill's `gates:` lists what `profile-gates-installed.sh` requires in the project's
  config files. Since 0.31.0, `inspire-code-nestjs` requires `.inspire/bin/check-schema-names.mjs`
  in the `lint` script, and the TypeScript skills require `.inspire/bin/oxlint-escape-hatches.mjs`
  in `.oxlintrc.json`'s `jsPlugins` with its three rules on. Until the project has them, the
  pre-PR hook fails.
- A new project gets them from the scaffold. `/inspire:update` keeps `.inspire/bin/` current.
- The migration `0.31.0-gate-scripts-in-inspire-bin` repoints a project that had installed a
  copy of either script. A project that never installed a gate is no gap for it: it gets only
  the update's warning (`warn_uninstalled_schema_name_check`,
  `warn_uninstalled_escape_hatch_rules` in `plugin/scripts/materialize.sh`), which tells the
  operator to edit the config by hand.
- The schema-name check fails `lint` on duplicate DTO class names, and the escape-hatch rules fail
  it on a disable comment without a reason, a restricted disable or a double cast. Code written
  before the gate may hold both, so turning a gate on can make `lint` and the Factory's base check
  fail on existing code.
- `/inspire:update` offers only the migrations whose version is above the project's previous
  INSPIRE version (Step 8, `plugin/skills/update/migrations/<version>-<slug>.md`).

### What this ticket asks for

- An update migration that installs a missing gate in an existing project: detect the config
  that lacks the `.inspire/bin/` path, offer it, and on yes edit only the config the gate reads
  (the `lint` script, `.oxlintrc.json`'s `jsPlugins` and rules) so it points at `.inspire/bin/`.
  It copies no file.
- The migration carries the version of the release that adds it, not 0.18.0 or 0.27.0, the
  releases that added the gates: a project already on 0.29.0 or later is never offered a
  migration with an older number.
- Before it turns a gate on, the migration runs it and lists what would fail on the current
  code: the duplicate DTO class names for the schema-name check, and the violations of each
  escape-hatch rule. It does not turn the gate on while that list is not empty, and says which
  names and lines to fix.
- Both gates are covered: the schema-name check and the oxlint escape-hatch plugin.

### Open questions

- Renaming DTO classes, or giving a reason to a disable comment, edits other modules' code. Does
  the migration make those changes, or only list them and stop until the operator makes them?
- Is a migration per gate right, or one generic step in `/inspire:update` that installs any
  missing gate whose script ships in `.inspire/bin/`?

## Acceptance criteria

- [ ] A NestJS fixture whose `lint` script does not run `check-schema-names.mjs` is offered the
      install. On yes, `lint` runs `.inspire/bin/check-schema-names.mjs`, no file is copied into
      the package, and `profile-gates-installed.sh` passes; on no, the project is unchanged and
      the warning stays.
- [ ] With duplicate DTO class names, the migration does not turn the gate on and lists them.
- [ ] The same for the oxlint escape-hatch plugin: on yes, `jsPlugins` lists the `.inspire/bin/`
      path with the three rules on; with violations of those rules in the code, the migration
      does not turn them on and lists them.
- [ ] The migration file is named with the version of the release that ships it, and a fixture
      on 0.29.0 is offered it.
- [ ] If the maintainers decide installing a gate stays the operator's job, because it edits the
      project's own config, this ticket closes Done with no code changed and a note saying so.
