---
id: 0310-module-reads-another-modules-tables
title: "0310 — a NestJS module reads another module's tables with raw SQL, and no rule or check sees it"
created: 2026-12-16
updated: 2026-12-16
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: High
skills: [code]
status: Open
blocked_by: []
related_to: [0290-stack-skills-track-team-base]
---

## Origin

An early adopter reported on 2026-12-02 that, in a governed NestJS project, several modules
read another module's tables with raw SQL instead of calling its application service. The
coding agent took the short path that a developer on the team would not take. The team's
NestJS rules, which `0290-stack-skills-track-team-base` imports, do not cover it either. It
is a guardrail for coding agents, so it is INSPIRE's own text, outside that ticket's base
zones.

## Description

### What happens today

- **The boundary rule is written as an import rule.** `inspire-code-nestjs/SKILL.md` §
  Layering says that another module never imports a module's `infrastructure/` or `domain/`
  internals, and that a module's `exports` list only its `application/` services.
- **Only imports are checked.** The gates enforce the boundary with `no-restricted-imports`
  and `import/no-cycle`. Raw SQL is a string: `dataSource.query('SELECT … FROM
  <another module's table>')` imports nothing, so the linter, the compiler and the types
  pass it.
- **The Factory's review does not look for it.** Its checks read `## Review focus` and
  `## Forbidden patterns`. Neither says that a module touches only its own tables.

### What this ticket asks for

- **The rule says what the boundary protects, not only how it is imported.** A module reads
  and writes only the tables of the entities it owns, by any means: repository, query
  builder, raw SQL or an ORM relation. It gets another module's data by calling that
  module's exported application service.
- **`## Forbidden patterns` names the violation**, so the Factory's review checks it on
  every unit.
- **A mechanical check where one is possible.** A rule in prose alone is what failed here.
  If no reliable check exists, the ticket records why the review is the only control.

### Open questions

- Which check is reliable enough to be a gate? Candidates:
  - Raw SQL (`.query(`, `createQueryBuilder` with a table name) only inside a module's
    repositories.
  - Table names in SQL strings matched against the entities the module owns.

  Ratifying "review only" is a valid answer if no candidate is reliable, with the reason
  in the close note.
- Does an ORM relation to another module's entity (`@ManyToOne` and the like) cross the
  boundary? `## Persistence` does not say. The answer decides whether the rule names it.

## Acceptance criteria

- [ ] `inspire-code-nestjs/SKILL.md` § Layering states that a module touches only its own
      entities' tables, by any means, and reads other modules' data through their exported
      services.
- [ ] `## Forbidden patterns` lists cross-module table access, including raw SQL.
- [ ] Either a gate catches raw SQL against another module's table, with a test on a
      violating fixture, or the close note says why no check is reliable.
- [ ] The question on ORM relations has a written answer in the skill or in the close note.

## Notes

- **No Factory port.** The Factory's review reads `## Forbidden patterns` from the
  materialized skill. A new gate ships with the skill, like the existing ones.
