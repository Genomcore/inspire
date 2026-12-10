---
id: 0290-gate-scripts-in-inspire-bin
title: "0290 — a gate's script is copied into the project's source, where its formatter fails it and it goes stale"
created: 2026-12-10
updated: 2026-12-10
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: Mid
skills: [code]
status: Open
blocked_by: []
related_to: [0290-new-gates-installed-by-hand]
---

## Origin

Vitacora Core, on INSPIRE 0.29.0 and INSPIRE Factory 0.30.0. After `/inspire:update`, the
project copied `check-schema-names.mjs` into its NestJS package as the update warning says.
The next Factory run, run-4rMJN4 on 2026-12-07, stopped before any unit: "The base commit
1ee669d8b618 fails its checks before any unit starts — Format: Checking formatting…", and
`oxfmt --check` named the copied file alone. The project's `.oxfmtrc.json` sets
`singleQuote` and `printWidth: 120`. Formatting the copy fixed it. Rubén López reported it in
the early adopters' feedback log as finding #9.

## Description

### What happens today

- Two gated tools ship as files the project copies into its own source:
  - `check-schema-names.mjs` (`inspire-code-nestjs/references/`, gated since 0.27.0): the
    operator copies it into the package and runs it in the `lint` script
    (`"lint": "oxlint && node check-schema-names.mjs"`).
  - `oxlint-escape-hatches.mjs` (`inspire-code-typescript/references/`, gated since 0.18.0):
    the operator copies it into the package and lists it in `jsPlugins` of `.oxlintrc.json`.
- `/inspire:update` tells the operator to copy them (`plugin/scripts/materialize.sh`, the
  escape-hatch and schema-name warnings), and `references/quality-gates.md` of the NestJS
  skill says the scaffold or the operator copies the schema-name check.
- Both files are written in INSPIRE's own style: double quotes, and lines over 100 characters
  (two in `check-schema-names.mjs`, three in `oxlint-escape-hatches.mjs`). Once copied they
  are source of the project, so the project's format check reads them. When its formatter
  config differs, the check fails, and INSPIRE Factory's base check stops every run until
  the operator formats the copy.
- The copy is never updated. `/inspire:update` refreshes the file under `.claude/skills/`,
  and `profile-gates-installed.sh` only looks for the file's name in the project's config,
  so a fixed script reaches no project that already copied it.
- `plugin/base/bin/` is materialized into `.inspire/bin/`, which projects commit and
  `/inspire:update` keeps current. The review's scripts run from there, and the deriver
  (`.inspire/bin/deriver.js`) is the one file INSPIRE Factory takes from INSPIRE's
  installation in the project.

### What this ticket asks for

- Both scripts ship in `plugin/base/bin/`, and the project runs them from `.inspire/bin/`
  instead of copying them: `"lint": "oxlint && node ../.inspire/bin/check-schema-names.mjs"`,
  and `jsPlugins` names `../.inspire/bin/oxlint-escape-hatches.mjs`. They are outside the
  project's source, so its formatter does not read them, and each update brings the current
  version.
- `/inspire:update`'s warnings, `quality-gates.md` (both), the NestJS and TypeScript skills
  and the scaffold say to reference the file in `.inspire/bin/`, never to copy it.
- A project that already runs a copy is told by `/inspire:update` to point its config at
  `.inspire/bin/` and delete the copy.
- The gates keep matching: `check-schema-names.mjs` in `package.json` and the three
  `escape-hatches/*` rules in `.oxlintrc.json` are still the literals
  `profile-gates-installed.sh` looks for.

### Open questions

- The path from the package to `.inspire/bin/` depends on where the package sits
  (`source/` today). Does the warning compute it from the source root, or does a stack
  skill state it?
- Does oxlint load a `jsPlugins` entry outside the directory of `.oxlintrc.json`? If it does
  not, the escape-hatch plugin needs another way in, and only the schema-name check moves.

## Acceptance criteria

- [ ] `check-schema-names.mjs` and `oxlint-escape-hatches.mjs` are in `plugin/base/bin/`
      and materialize into `.inspire/bin/`; no skill, warning or scaffold tells the operator
      to copy them.
- [ ] A NestJS fixture whose `lint` runs `../.inspire/bin/check-schema-names.mjs` and whose
      `.oxfmtrc.json` sets `singleQuote` and `printWidth: 120` passes its format check and
      `profile-gates-installed.sh`.
- [ ] `/inspire:update` on a fixture that runs a copy of either script warns to reference
      `.inspire/bin/` and delete the copy.
- [ ] After an update that changes a script, the fixture runs the new version with no step
      by the operator.

## Notes

- No INSPIRE Factory work: units mount the whole worktree, `.inspire/bin/` included, and the
  base check runs the project's `lint` as it is.
- `0290-new-gates-installed-by-hand` asks for an update migration that installs a gate by
  copying its file. Once this ticket lands, that migration has no file to copy: it only
  edits the config the gate reads.
