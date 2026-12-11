---
id: 0290-new-gates-installed-by-hand
title: "0290 — a tool a stack skill starts to gate is installed by hand in an existing project"
created: 2026-12-07
updated: 2026-12-07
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

## Description

### What happens today

- A stack skill's `gates:` lists what `profile-gates-installed.sh` requires in the project's
  config files (`inspire-code-nestjs/SKILL.md`, frontmatter). Until the project has it, the
  pre-PR hook fails.
- A new project gets the tool from the scaffold. An existing project gets only a warning from
  `/inspire:update` (`plugin/scripts/materialize.sh`, `warn_uninstalled_schema_name_check`,
  called from the gate findings): copy the file from `references/`, add it to the `lint` script,
  and rename the DTO classes it lists first, or `lint` fails and the Factory's base check stops
  every run.
- 0.18.0 did the same with the oxlint escape-hatch plugin (`warn_uninstalled_escape_hatch_rules`):
  copy `oxlint-escape-hatches.mjs`, list it in `jsPlugins` and turn on its three rules, by hand.
- `/inspire:update` already has the mechanism for a change the merge cannot make in the project's
  own code: an update migration (Step 8, `plugin/skills/update/migrations/<id>.md`) that detects,
  offers, and applies on the operator's yes. `0.24.0-e2e-template-database` uses it to change the
  e2e setup and run the suite.

### What this ticket asks for

- When a release makes a stack skill gate a new tool, it ships an update migration that installs
  it in an existing project: detect that the gate is missing, offer it, and on yes copy the file
  and edit the config the gate reads.
- When the tool would fail on the current code (duplicate DTO names), the migration lists what
  has to change and offers the change before it turns the gate on, then runs the check so the
  operator sees it green.
- A migration for each of the two gates already shipped by hand: `check-schema-names.mjs`
  (0.27.0) and the oxlint escape-hatch plugin (0.18.0), for projects that have not installed them.

### Open questions

- Renaming DTO classes edits other modules' imports, controllers and tests. Does the migration
  rename, or only list the names and stop until the operator renames them?
- Is a migration per gate right, or one generic step in `/inspire:update` that installs any
  missing gate the stack skill ships the file for?

## Acceptance criteria

- [ ] A NestJS fixture without `check-schema-names.mjs` in its `lint` script is offered the
      install. On yes, the file is in the package, `lint` runs it, and `profile-gates-installed.sh`
      passes; on no, the project is unchanged and the warning stays.
- [ ] With duplicate DTO class names, the migration does not turn the gate on until they are
      renamed, and says which ones.
- [ ] The same for the oxlint escape-hatch plugin.
- [ ] If the maintainers decide installing a gate stays the operator's job, because it edits the
      project's own config, this ticket closes Done with no code changed and a note saying so.
