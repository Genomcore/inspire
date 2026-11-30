---
id: B6-tech-files
title: "B6 — nothing in a file's name says its content is technical"
created: 2026-11-30
updated: 2026-11-30
reporter: "@djessy.czaplicki"
closed_by: null
closed_at: null
epic: roadmap
size: L
importance: High
skills: [domain, screens, process, face, adr, workspace]
status: Open
blocked_by: []
related_to: [B4-one-home-per-value, B1-operator-profiles, B6-tech-direction-check]
---

## Origin

The INSPIRE maintainers held a design session on 2026-11-20 about where the scaffold and the
technical part of a specification live, and settled its details in a follow-up on 2026-11-30.
This ticket records one of its decisions. The session's working notes are not public, so this
ticket states everything needed to act on the decision.

The session agreed three goals: the functional specification stays technology-agnostic,
technical content cites functional content and never the reverse, and the technology can change
without touching functional content. The difference between the two is what a file describes,
not who wrote it: using OCR is a functional decision, and which model or service does it is a
technical one. The session first agreed a separate technical folder; the follow-up replaced it
with a file suffix, so technical detail stays next to what it implements and one glob,
`**/*.tech.*`, selects all of it.

**Decision:** a `.tech` suffix marks technical content, in two positions.

- A **twin**, `{name}.{kind}.tech.md`, sits in its unit's folder with the unit's stem and holds
  the technical detail of that one unit: the OCR model, the algorithm, the database usage. Any
  typed unit may have one. It has no id or lifecycle of its own: it is an attachment of its unit,
  never a new unit. It links once to its unit, and the unit does not link back: tools find the
  twin by its name. The skill that writes a unit writes and updates its twin.
- A **technical ADR**, `{slug}.tech.adr.md`, is a full ADR that records a stack choice and links
  its rationale as every ADR does.
- The author names the file while the rationale is at hand, so the classification survives when
  rationale is left out for the Factory. A technology the context imposes as a requirement, such
  as models that must run on PyTorch, stays in a functional file.
- `tech` is refused as a segment of an id, so no unit's name matches `**/*.tech.*` by accident.
- A twin whose unit is missing is a finding, and so is an ADR rationale whose ADR is missing.

## Description

### What happens today

- `sdd_artifact_id` in `plugin/base/bin/_lib.sh` gives `document.parse.action.tech.md` the id
  `document.parse.action`, its action's id, so the uniqueness rules would see a duplicate.
  `sdd_typed_kind` gives it no kind.
- `database.tech.adr.md` would get the id `adr-database.tech`. `adr-kb-structure` D3 says the
  typed extension is never part of an id and that ADR ids do not change.
- No check finds an orphan ADR rationale. `adr-split.sh` splits a single-file ADR, and
  `rationale-link.sh` checks the links in an entity's rationale.
- No authoring skill writes technical detail apart from the unit it belongs to.

### What this ticket asks for

- `_lib.sh` recognises twins and technical ADRs, with a finder for twins. Every identity and
  uniqueness rule treats a twin as an attachment of its unit.
- `spec-identity.sh` refuses `tech` as a segment of an id.
- A new orphan rule in `review.sh`'s default list reports a twin whose unit is missing and an
  `.adr.rationale.md` whose ADR is missing, with fixtures.
- The skills that write units (domain, screens, process, store, face, the design-system catalog)
  write and update the twin, and the ADR skill writes `{slug}.tech.adr.md`.
- `adr-kb-structure` D3 and `01_spec/README.md` list both forms.

### Open questions

- Does a technical ADR keep the id `adr-{slug}`, with `.tech.adr.md` treated as its extension?
  That keeps D3 and every citation by id.
- Does a twin have a template, and do trust stamps cover it?
- Does the visor colour a twin as its unit, or as its own kind?

## Acceptance criteria

- [ ] The identity and link validators treat `*.{kind}.tech.md` as an attachment of its unit and
      `*.tech.adr.md` as an ADR, with fixtures for each typed kind.
- [ ] An id with a `tech` segment is a finding.
- [ ] The orphan rule reports a twin without its unit and a rationale without its ADR.
- [ ] Each skill that writes a unit can write its twin, and the ADR skill can write a technical
      ADR.
- [ ] `adr-kb-structure` D3 and `01_spec/README.md` document both forms.
- [ ] The open questions have written answers in this ticket's close note.

## Notes

- Related to `B4-one-home-per-value`: a value written in a unit and again in its twin has two
  homes.
- Related to `B1-operator-profiles`: the twin is where the technical operator writes.
- `B6-tech-direction-check` enforces the one-way rule on top of this suffix.
- **Factory work, filed in the Factory's tracker at the same time:** the Factory recognises twins
  and technical ADRs, gives a unit's agent its twin, and includes the twin in the unit's
  fingerprint, so editing a twin replans its unit. It starts when this ticket ships.
