---
id: 0290-stack-skills-track-team-base
title: "0290 — the stack skills take the team's new coding rules only by a hand merge, one stack at a time"
created: 2026-12-10
updated: 2026-12-15
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: XL
importance: High
skills: [code]
status: Open
blocked_by: []
related_to: [B5-react-skill-from-the-team, 0300-mother-from-the-scaffold]
---

## Origin

The development team keeps its coding skills in `Genomcore/cortex-agent-engineer-ai`.
After every merge there, a sync publishes the language and framework skills to
`Genomcore/inspire-skills`, one folder per stack: `nestjs/`, `react/`, `angular/`, `ios/`
and `android/`. The sync is the `/cx-ops-sync-practices` command in
`Genomcore/cortex-agent-operations-ai`, owned by the infrastructure team. It removes
references to skills, agents and plugins that do not travel. Its `neutral-terms.json`
table replaces the product's own package and API names with role names. Every change
reaches `inspire-skills` as a direct commit on `main`.

INSPIRE's five framework skills (`inspire-code-nestjs`, `-react`, `-angular`, `-ios`,
`-android`) were built from that content, or written beside it. The base text was reworded
on its way in, and the base commit was never recorded.

The maintainers decided on 2026-12-10 how INSPIRE takes these rules from now on. This
ticket records that decision.

**Decision:**

- `inspire-skills` is the base that INSPIRE's stack skills track.
- One run imports every stack at once. The process is the same for all stacks, so it can be
  automated as one job. What differs between stacks is data, never a separate procedure.
- Each section of the base lives in the INSPIRE file it belongs to, between two marker
  comments. Only the import tool writes there.
- INSPIRE's own text sits outside the markers: the stack-skill contract, overrides of the
  base and guardrails for coding agents. Where the two conflict, INSPIRE's text wins, and a
  base section that contradicts it is excluded rather than kept beside its override.
- INSPIRE skills name no organization's packages, logging APIs or decision records. The
  sync removes the names that a role name can replace. The import tool adapts the rest to a
  greenfield project.

## Description

### What happens today

- **Every import is a three-way merge by hand, stack by stack.** Nothing tells which
  INSPIRE sentence came from the base.
- **The base commit is recorded nowhere.** The only record is the message of the commit
  that built the NestJS skill on 2026-09-01, which names `4692143`.
- **Since `4692143`, the base has moved unevenly** (`4692143..daa35c0`, 2026-12-09):

  | Stack | Base now | Change since `4692143` | Base lines verbatim in INSPIRE |
  |---|---|---|---|
  | NestJS | 10 files, 1,377 lines | +577 −26 | partly (100 % of `nock-helpers.md`, 10 % of `coding-standards`) |
  | React | 8 files, 541 lines | +496 −13: a new `coding-standards` skill | 12 of 40 |
  | Angular | 28 files, 12,261 lines | +16 −16 | 4,958 of 5,950 |
  | iOS | 1 file (`tdd`), 66 lines | +1 | 1 of 48: INSPIRE wrote its own |
  | Android | 1 file (`tdd`), 90 lines | none | 1 of 51: INSPIRE wrote its own |

- **One base section conflicts with INSPIRE.** *Endpoint versioning lives in one
  controller* (`nestjs/coding-standards/references/api-versioning.md`) puts every route
  under `/v1`, against the route shape `## Bindings` declares.
- **`inspire-code-nestjs/SKILL.md` is already over budget.** `skill-size.sh` warns at 531
  lines and about 7,400 tokens, against 500 lines and 5,000 tokens.

### What this ticket asks for

1. **One import tool** in `plugin/scripts/`. It is a maintainer tool, like `skill-size.sh`,
   and ships nothing to a project. It runs once, over every stack, against an
   `inspire-skills` checkout. For each stack it:
   - copies each base section between its markers;
   - applies that stack's greenfield table and exclusions;
   - reports a marker whose section no longer exists in the base;
   - reports a base section that has neither a marker nor an exclusion;
   - fails when a zone was edited by hand.

   A run that reports a hand edit writes nothing to any stack. The tool records the base
   commit only when it reports no unmapped section and no orphan marker for any stack;
   otherwise `base:` stays at the commit it names. It prints one summary per stack. A
   second run changes nothing. Stacks differ only in its configuration, never in its code.
2. **One configuration file** next to the tool, with one entry per stack. Each entry holds:
   - the base folder and the INSPIRE skill it maps to;
   - the greenfield table;
   - the exclusion list.

   Every greenfield entry and every exclusion states its reason. Starting entries:
   - **Greenfield, NestJS:**
     - A `Mother<T>` from an internal utility package becomes the project's single
       abstract `Mother<T>`, with `@faker-js/faker`. Who writes it is
       `0300-mother-from-the-scaffold`'s question; until that ships, the entry keeps the
       skill's current rule (the first unit that needs one).
     - Internal HTTP-response and error-assertion helpers become helpers in
       `test/support/`, written once.
   - **Excluded, any stack:**
     - Sections on migrating a deprecated logger: a greenfield project has no legacy calls.
     - References to the base's decision records: the rule is stated on its own, or the
       section is excluded.
   - **Excluded, NestJS:** `nestjs/coding-standards/references/api-versioning.md` and its
     `SKILL.md` section, because they conflict with `## Bindings`.
3. **The marker format.**

   ```markdown
   <!-- base:start nestjs/testing/SKILL.md#Test data/Mothers sha256:<hash> -->
   …the base section, sanitized…
   <!-- base:end -->
   ```

   - **The key** is the stack folder, the file in `inspire-skills` and the section's
     heading path: `file#H2` for a `##` section, `file#H2/H3` for a `###` under it. Two
     `###` with the same title under different `##` get different keys.
   - **A section** is the smallest heading block: a `###` where one exists, otherwise its
     `##`. Prose between a `##` and its first `###` is a key of its own, `file#H2`.
   - **A whole base file may be one zone** (a key with no `#…`) when INSPIRE adds nothing
     inside it. Most Angular references are in this case, and they would otherwise need
     about 570 markers.
   - **The hash** covers the zone's content, so a hand edit is detected.
4. **The base commit recorded in every stack skill's frontmatter**, `base:
   inspire-skills@<sha>`. A run writes the same commit to all of them.
5. **`_references/stack-skills.md`** documents `base:` and the marker format.
6. **A pilot on NestJS first.** NestJS has the largest pending change and the conflicting
   section, so it tests the tool, the markers and the configuration first. What the pilot
   changes in them applies to every stack before the full run. The other stacks are
   migrated with the same tool and the same format, and this ticket closes after one full
   run over all five.
7. **For each skill:**
   - Base zones go in `references/`.
   - `SKILL.md` keeps the contract sections. The Factory reads `## Review focus` and
     `## Forbidden patterns` from it by name.
   - INSPIRE text that only repeats a base section is removed in favour of the zone,
     except in `## Review focus` and `## Forbidden patterns`: no rule leaves them, because
     the Factory's review reads only those sections and does not read `references/`.

### Open questions

- Is the tool Bash, like the other maintainer scripts, or Node? It needs a Markdown
  section splitter that respects fenced blocks.
- Does each stack's `tdd` skill land in its INSPIRE skill? For iOS and Android it is the
  whole base, and INSPIRE wrote its own text instead. Excluding it is a valid answer, with
  its reason in the configuration.
- What limit applies to the growth of `references/`, which agents read for every unit?
  This ticket only measures it.
- Should the automated job run on every base commit or on a schedule? And does it open a
  pull request here, or only report? This ticket ships the tool and one full run. Wiring
  the job needs those answers first.

## Acceptance criteria

- [ ] One import tool in `plugin/scripts/` runs every stack in one invocation, with
      per-stack differences only in its configuration file. It has tests for the copy,
      both reports, the hand-edit failure that writes nothing, a run with a report that
      leaves `base:` unchanged, two `###` with the same title under different `##` that
      get different keys, and a second run that changes nothing.
- [ ] The five framework skills carry the same `base: inspire-skills@<sha>`. At that
      commit the tool reports no unmapped section and no orphan marker for any stack.
- [ ] Every exclusion and every greenfield entry states its reason.
- [ ] `grep -rniE 'genomcore|gcLog|ADR-[0-9]+'` over `plugin/base/skills/inspire-code-*`
      returns nothing.
- [ ] `skill-size.sh` reports no new warning for any `inspire-code-*` skill, and no
      `SKILL.md` among them is longer than today.
- [ ] Every `SKILL.md` keeps its contract sections, including `## Review focus` and
      `## Forbidden patterns`, and no rule of those two sections moves to `references/`.
- [ ] The pull request shows, for each skill, the lines and tokens of `references/` before
      and after.
- [ ] `_references/stack-skills.md` documents `base:` and the marker format.
- [ ] The CHANGELOG says that a project which edited an `inspire-code-*` skill gets asked
      by `/inspire:update`, as for any edited shipped file.

## Notes

- **No Factory port.** The INSPIRE Factory reads the skills materialized in the project.
  Its review checks read `{profiles}#Review focus` and `{profiles}#Forbidden patterns`,
  which stay in `SKILL.md`. Marker comments and the `base:` field change nothing it reads.
- **Relation to `B5-react-skill-from-the-team`.** B5 asks to bring the team's React rules
  into `inspire-code-react` and who owns their canonical copy. This ticket brings them,
  since the base's React `coding-standards` skill is new since `4692143`. It also answers
  ownership: the team's repository owns the base, and INSPIRE owns its overrides and
  guardrails. B5's quality gates and its bench question are not part of this ticket. This
  ticket does not change B5.
- **Out of scope:** guardrails for coding agents that the base does not cover, such as one
  module reading another's tables with direct SQL. They are INSPIRE's own text, outside the
  markers, and get their own tickets.
