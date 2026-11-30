---
id: B6-migrate-tech
title: "B6 — an existing KB has no way to reach the .tech layout"
created: 2026-11-30
updated: 2026-11-30
reporter: "@djessy.czaplicki"
closed_by: null
closed_at: null
epic: roadmap
size: M
importance: Mid
skills: []
status: Open
blocked_by: [B6-stack-tech-and-scaffold, B6-tech-files, B6-entity-datastore-in-twin]
related_to: []
---

## Origin

The INSPIRE maintainers held a design session on 2026-11-20 about where the scaffold and the
technical part of a specification live, and settled its details in a follow-up on 2026-11-30.
This ticket records one of its decisions. The session's working notes are not public, so this
ticket states everything needed to act on the decision.

The decisions rename the stack file to `stack.tech.md` (`B6-stack-tech-and-scaffold`), mark
technical ADRs and twins with a `.tech` suffix (`B6-tech-files`), and move an entity's
`datastore:` into its twin (`B6-entity-datastore-in-twin`). Existing KBs need a way to get there.

**Decision:** `/inspire:migrate` gains a step that:

- renames `00_bootstrap/stack.md` to `00_bootstrap/stack.tech.md`;
- lists the ADRs that may record a stack choice and asks the operator about each one, because
  that classification is a judgement no script can make;
- renames each confirmed ADR and its rationale to `{slug}.tech.adr.md` and
  `{slug}.tech.adr.rationale.md`;
- moves each entity's `datastore:` into its twin;
- rewrites every link to a renamed file;
- reports the functional files that now link to a `.tech` file.

`/inspire:update` moves nothing: it warns when a KB still has `stack.md` and points at the
migration.

## Description

### What happens today

- `/inspire:migrate` runs `plugin/scripts/migrate-kb.sh` (layout moves) and
  `plugin/scripts/migrate-links.sh` (wikilinks to Markdown links). Each step has a dry run, and
  neither runs git.
- `adr-kb-structure` D10 keeps `/inspire:update` additive on the KB, so these renames cannot
  ride an update hop.

### What this ticket asks for

- The step, its dry run and its report, in the same shape as the existing migration steps.
- Upgrade tests on a KB with `stack.md`, a stack-choice ADR with its rationale, an entity with
  `datastore:`, and links to all three.
- `/inspire:update` warns when a KB still has `stack.md`.

### Open questions

- How does the step pick candidate ADRs: those that name a stack id from `profiles:`, or every
  ADR?
- One run for the three moves, or one step each?

## Acceptance criteria

- [ ] On the test KB, the migration renames the stack file and each confirmed ADR, moves every
      `datastore:` into a twin, and leaves no broken link.
- [ ] The dry run lists every change and writes nothing.
- [ ] The report lists the functional files that now link to a `.tech` file.
- [ ] `/inspire:update` warns on a KB that still has `stack.md` and moves nothing.
- [ ] The open questions have written answers in this ticket's close note.

## Notes

- Blocked by the three tickets whose layout it migrates to.
- The INSPIRE Factory reads both stack file names for at least one release, so a project can
  run before and after the migration.
