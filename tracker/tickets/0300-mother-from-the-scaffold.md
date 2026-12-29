---
id: 0300-mother-from-the-scaffold
title: "0300 — the first unit that needs the shared Mother<T> writes it, so units built in parallel each write their own"
created: 2026-12-15
updated: 2026-12-22
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: Mid
skills: [code]
status: Open
blocked_by: []
related_to: [0290-stack-skills-track-team-base]
---

## Origin

Found in the maintainers' review of Genomcore/inspire#228 (`0290-stack-skills-track-team-base`),
on 2026-12-15. That ticket's greenfield table kept the rule of today's NestJS skill: the
project's single abstract `Mother<T>` is written by the first unit that needs one. With units
built in parallel, several of them are that first unit.

## Description

### What happens today

- `inspire-code-nestjs/SKILL.md`, `## Test conventions`: the unit that introduces an entity
  writes its mother in `test/support/mothers/`, extending the project's single abstract
  `Mother<T>`, "written once, by the first such unit". The same unit adds `@faker-js/faker` when
  it is not yet a dependency.
- `inspire-code-nestjs/references/testing.md` says the same of the other shared test helpers
  (`convertToHttpResponse`, `Expect.throwStrictEqualError`,
  `Expect.arrayIsEqualIndistinctOrder`): the first spec that needs one writes it in
  `test/support/`.
- The INSPIRE Factory builds independent units at the same time. Two units that introduce an
  entity in the same run each find no `Mother<T>`, each write `test/support/mothers/mother.ts`
  (and each may add faker to `package.json` and the lockfile), and the second merge conflicts.
- The Factory's scaffold (`orchestrator/templates/react-nestjs-npm/`) writes `test/` with only
  `is-alive.e2e-spec.ts`, so nothing exists before the first unit.

### What this ticket asks for

- The scaffold writes the abstract `Mother<T>` and the shared test helpers in `test/support/`,
  with `@faker-js/faker` in the dev dependencies, before the first unit.
- `inspire-code-nestjs` says that a unit extends and uses them and never writes them; the
  first-unit rule goes.
- A project that already exists and has no `Mother<T>` gets it from an update migration, on the
  operator's yes, so no unit has to write it.
- The greenfield entry for `Mother<T>` in `plugin/scripts/import-base.json` points to the
  scaffold.

The scaffold is the Factory's, so this change ships with a Factory change built in parallel.

### Open questions

- Does a project with a `Mother<T>` already written by a unit keep it, or does the migration
  compare it with the shipped one, as `0.31.0-gate-scripts-in-inspire-bin` does with copies?
- Do the React and other stack skills have the same first-unit rule for shared test support?

## Acceptance criteria

- [ ] A project scaffolded from `react-nestjs-npm` has `test/support/mothers/mother.ts`, the
      shared helpers of `references/testing.md` and `@faker-js/faker`, before any unit runs.
- [ ] `inspire-code-nestjs` names no unit that writes `Mother<T>` or a shared helper.
- [ ] An existing NestJS fixture without `Mother<T>` is offered it by `/inspire:update`; on yes
      it has the file and faker, and on no it is unchanged.
- [ ] Two units that introduce an entity in the same run merge without a conflict in
      `test/support/` or the lockfile.
