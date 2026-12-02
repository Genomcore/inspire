# ADR catalog — INSPIRE core

Core-level decisions about INSPIRE itself. Project-level ADRs live in a fork's
`inspire_kb/01_spec/_adr/` and are authored with `/inspire-adr`.

Ids are slug-only (`adr-{slug}.md`) — see
[adr-decision-record-ids](adr-decision-record-ids.md) for why. This index carries the
chronology, which the ids do not. Newest first.

| Date | ADR | Status |
|------|-----|--------|
| 2026-12-02 | [adr-claim-references](adr-claim-references.md) | Proposed — 2026-12-02; D7's region pointer and its validity are open |
| 2026-11-16 | [adr-entity-datastore](adr-entity-datastore.md) | Proposed — 2026-11-16 |
| 2026-11-13 | [adr-face-store](adr-face-store.md) | Proposed |
| 2026-11-13 | [adr-visor](adr-visor.md) | Accepted — 2026-11-13 |
| 2026-11-12 | [adr-markdown-links](adr-markdown-links.md) | Accepted — shipped in 0.17.0 |
| 2026-11-06 | [adr-kb-structure](adr-kb-structure.md) | Accepted — 2026-11-10; D4 and D10 amended by `adr-markdown-links` |
| 2026-09-15 | [adr-specification-authority](adr-specification-authority.md) | Accepted — shipped in 0.9.10 |
| 2026-08-11 | [adr-artifact-trust](adr-artifact-trust.md) | Accepted — shipped in 0.6.0 |
| 2026-08-05 | [adr-suites-and-surfaces](adr-suites-and-surfaces.md) | Superseded by `adr-kb-structure`; shipped in 0.5.0 |
| 2026-08-04 | [adr-upgrade-path](adr-upgrade-path.md) | Accepted — shipped in 0.4.0; D2 amended by `adr-kb-structure` |
| 2026-07-29 | [adr-plugin-delivery](adr-plugin-delivery.md) | Accepted; D1 and D4b amended by `adr-visor` |
| 2026-07-29 | [adr-decision-record-ids](adr-decision-record-ids.md) | Accepted |
| 2026-07-22 | [adr-runtime-lifecycle-and-lessons](adr-runtime-lifecycle-and-lessons.md) | Accepted (design); D1 superseded by `adr-plugin-delivery`; gap 3's migration-path half closed by `adr-upgrade-path` (D6/D7 still the target) |
