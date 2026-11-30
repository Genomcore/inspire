---
id: B6-entity-datastore-in-twin
title: "B6 — an entity's datastore is technical content in a functional file"
created: 2026-11-30
updated: 2026-11-30
reporter: "@djessy.czaplicki"
closed_by: null
closed_at: null
epic: roadmap
size: M
importance: Mid
skills: [domain]
status: Open
blocked_by: [B6-tech-files]
related_to: [B6-migrate-tech]
---

## Origin

The INSPIRE maintainers held a design session on 2026-11-20 about where the scaffold and the
technical part of a specification live, and settled its details in a follow-up on 2026-11-30.
This ticket records one of its decisions. The session's working notes are not public, so this
ticket states everything needed to act on the decision.

The session agreed that the functional specification stays technology-agnostic, so that a
project can change its technology, for example move a store from one database to another,
without touching functional content. A `.tech` suffix marks technical content, and a unit's
technical detail goes in its twin, `{name}.{kind}.tech.md` (`B6-tech-files`).

**Decision:** `datastore:` leaves the entity's frontmatter and goes in the entity's twin,
`{entity}.entity.tech.md`. An entity with no twin uses `default_datastore:` as today.

## Description

### What happens today

- Since `adr-entity-datastore`, an entity's frontmatter may carry `datastore:`, an id from the
  stack file's `datastores:`, which maps it to a stack id.
- `entity-datastore.sh` checks the field, `inspire-domain/references/format-entity.md`
  documents it, and the INSPIRE Factory derives the unit's datastore and a datastore claim from
  it.
- The one-way rule (`B6-tech-direction-check`) follows links, so it cannot see this field.

### What this ticket asks for

- `format-entity.md` and the twin's format document `datastore:` in the twin.
- `entity-datastore.sh` reads it from the twin and reports a `datastore:` left in an entity file.
- `inspire-domain` writes it into the twin.
- A new decision in `adr-entity-datastore` records the move.

### Open questions

- An entity whose only technical content is its datastore needs a twin just for that. Is that
  accepted, or does such an entity keep a shorter form?

## Acceptance criteria

- [ ] An entity's datastore is read from its twin, and a `datastore:` in the entity file is a
      finding, with fixtures.
- [ ] `inspire-domain` writes `datastore:` into the twin.
- [ ] `adr-entity-datastore` records the move.
- [ ] The open question has a written answer in this ticket's close note.

## Notes

- Blocked by `B6-tech-files`, which defines the twin.
- `B6-migrate-tech` moves the field in existing KBs.
- **Factory work, filed in the Factory's tracker at the same time:** the Factory's deriver reads
  `datastore:` from the twin and derives the same datastore claim, so the move replans nothing.
  It starts when this ticket ships.
