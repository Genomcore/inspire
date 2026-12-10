---
id: 0290-nestjs-skill-tracks-team-rules
title: "0290 — the NestJS stack skill takes the team's new rules only by a hand merge"
created: 2026-12-10
updated: 2026-12-10
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: L
importance: High
skills: [code]
status: Open
blocked_by: []
related_to: [B5-react-skill-from-the-team]
---

## Origin

The development team keeps its coding skills in `Genomcore/cortex-agent-engineer-ai`.
After every merge there, a sync publishes the language and framework skills to
`Genomcore/inspire-skills`, one folder per stack (`nestjs/`, `react/`, `angular/`, `ios/`,
`android/`). The sync is the `/cx-ops-sync-practices` command in
`Genomcore/cortex-agent-operations-ai`, owned by the infrastructure team. It removes
references to skills, agents and plugins that do not travel. Its `neutral-terms.json`
table replaces the product's own package and API names with role names. Every change
reaches `inspire-skills` as a direct commit on `main`.

`inspire-code-nestjs` was built on 2026-09-01 from `inspire-skills` commit `4692143`. The
imported text was rewritten into the skill's own sections and references. Since then the
NestJS folder of `inspire-skills` has gained 577 lines over 8 files (`4692143..daa35c0`,
2026-12-09). None of them is in INSPIRE.

The maintainers decided on 2026-12-10 how INSPIRE takes these rules from now on. This
ticket records that decision and applies it to NestJS first.

**Decision:**

- `inspire-skills` is the base that INSPIRE's stack skills track.
- Each section of the base lives in the INSPIRE file it belongs to, between two marker
  comments. Only an import tool writes there.
- INSPIRE's own text sits outside the markers: the stack-skill contract, overrides of the
  base and guardrails for coding agents. Where the two conflict, INSPIRE's text wins, and a
  base section that contradicts it is excluded rather than kept beside its override.
- Each stack skill records the base commit it tracks in its frontmatter.
- INSPIRE skills name no organization's packages, logging APIs or decision records. The
  sync removes the names that a role name can replace. The import tool adapts the rest to a
  greenfield project.

## Description

### What happens today

- **Every import is a three-way merge by hand.** The base text was reworded on its way in,
  so nothing tells which INSPIRE sentence came from the base. Of the base lines at
  `4692143`, these are still verbatim in INSPIRE:

  | File | Verbatim |
  |---|---|
  | `nock-helpers.md` | 56 of 56 |
  | `db-assertions.md` | 83 of 102 |
  | `error-assertions.md` | 23 of 32 |
  | `testing/SKILL.md` | 57 of 181 |
  | `coding-standards/SKILL.md` | 12 of 125 |

- **The base commit is recorded nowhere** except in the 2026-09-01 commit message.
- **The 577 new lines** cover:
  - comments;
  - production style;
  - the single-parameter rule;
  - environment variables;
  - naming and module surface;
  - an English API surface;
  - entrypoint e2e tests for message consumers and scheduled jobs;
  - a dozen testing rules.

  One section conflicts with INSPIRE: *Endpoint versioning lives in one controller*
  (`api-versioning.md`) puts every route under `/v1`. That clashes with the route shape
  that `## Bindings` declares.
- **`inspire-code-nestjs/SKILL.md` is already over budget.** `skill-size.sh` warns at 531
  lines and about 7,400 tokens, against 500 lines and 5,000 tokens.

### What this ticket asks for

1. **An import tool** in `plugin/scripts/`. It is a maintainer tool, like `skill-size.sh`,
   and ships nothing to a project. Given a stack skill and an `inspire-skills` checkout, it:
   - copies each base section between its markers;
   - applies the greenfield table (below) and the exclusion list;
   - reports a marker whose section no longer exists in the base;
   - reports a base section that has neither a marker nor an exclusion;
   - fails, and writes nothing, when a zone was edited by hand;
   - rewrites the skill's `base:` field to the commit it imported.

   Running it twice changes nothing the second time.
2. **The marker format.**

   ```markdown
   <!-- base:start nestjs/testing/SKILL.md#Mothers sha256:<hash> -->
   …the base section, sanitized…
   <!-- base:end -->
   ```

   The key is the stack folder, the file in `inspire-skills` and the section title. A section
   is the smallest heading block: a `###` where one exists, otherwise its `##`. Prose between
   a `##` and its first `###` is a key of its own, under the `##` title. The hash covers the
   zone's content, so a hand edit is detected.
3. **The `base:` frontmatter field**, `base: inspire-skills@<sha>`. It is documented with the
   markers in `_references/stack-skills.md`. Nothing in the runtime reads it.
4. **`inspire-code-nestjs` reorganized under markers.**
   - Base zones go in `references/`.
   - `SKILL.md` keeps the contract sections. The Factory reads `## Review focus` and
     `## Forbidden patterns` from it by name.
   - INSPIRE text that only repeats a base section is removed in favour of the zone.
5. **The greenfield table and the exclusion list**, kept next to the tool, with a reason on
   every entry. Starting entries:
   - **Greenfield table:**
     - A `Mother<T>` from an internal utility package becomes the project's single
       abstract `Mother<T>`, written once by the first unit that needs one, with
       `@faker-js/faker`.
     - Internal HTTP-response and error-assertion helpers become helpers in
       `test/support/`, written once.
   - **Exclusion list:**
     - Sections on migrating a deprecated logger: a greenfield project has no legacy calls.
     - References to the base's decision records: the rule is stated on its own, or the
       section is excluded.
     - `nestjs/coding-standards/references/api-versioning.md` and its `SKILL.md` section:
       they conflict with `## Bindings`.
6. **The import of `4692143..HEAD`**, with the tool, as the first run.

### Open questions

- Is the tool Bash, like the other maintainer scripts, or Node? It needs a Markdown
  section splitter that respects fenced blocks.
- Does the base's `tdd` skill (16 lines) land in `inspire-code-nestjs`, or does it overlap
  with the attended TDD flow enough to exclude it?

## Acceptance criteria

- [ ] The import tool exists in `plugin/scripts/`. It has tests for the copy, both reports,
      the hand-edit failure and a second run that changes nothing.
- [ ] `inspire-code-nestjs` carries `base: inspire-skills@<sha>` at the commit it was
      imported from. The tool reports no unmapped section and no orphan marker at that
      commit.
- [ ] Every exclusion and every greenfield entry states its reason.
- [ ] `grep -rniE 'genomcore|gcLog|ADR-[0-9]+' plugin/base/skills/inspire-code-nestjs`
      returns nothing.
- [ ] `skill-size.sh` reports no new warning for `inspire-code-nestjs`, and its `SKILL.md`
      is no longer than today.
- [ ] `SKILL.md` keeps every contract section, including `## Review focus` and
      `## Forbidden patterns`.
- [ ] `_references/stack-skills.md` documents `base:` and the marker format.
- [ ] The CHANGELOG says that a project which edited `inspire-code-nestjs` gets asked by
      `/inspire:update`, as for any edited shipped file.

## Notes

- **No Factory port.** The INSPIRE Factory reads the skills materialized in the project.
  Its review checks read `{profiles}#Review focus` and `{profiles}#Forbidden patterns`,
  which stay in `SKILL.md`. Marker comments and the `base:` field change nothing it reads.
- **Relation to `B5-react-skill-from-the-team`.** B5 asks who owns the canonical copy of a
  stack's rules. For any stack that `inspire-skills` carries, this ticket answers it: the
  team's repository owns the base, and INSPIRE owns its overrides and guardrails. B5 can
  reuse the tool. This ticket does not change B5.
- **Out of scope:** guardrails for coding agents that the base does not cover, such as one
  module reading another's tables with direct SQL. They are INSPIRE's own text, outside the
  markers, and get their own tickets.
