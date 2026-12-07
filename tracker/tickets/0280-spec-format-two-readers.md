---
id: 0280-spec-format-two-readers
title: "0280 — two programs read the KB format, and a spec that passes one is refused by the other"
created: 2026-12-07
updated: 2026-12-07
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: L
importance: High
skills: [workspace]
status: Open
blocked_by: []
related_to: [0180-derive-only-refusals, FB2-kb-contradiction-check, 0230-guard-before-its-providers]
---

## Origin

The maintainers reviewed on 2026-12-04 why no governed project has completed an emanation
cycle. One cause is that two programs read the KB format. The review rules of this repository
read it in Bash, and the INSPIRE Factory's deriver reads it in TypeScript. The runs of
genomics-suite show the cost three times:

- **Run 7 (Factory 0.10.2, INSPIRE 0.11.1).** Two screens bound an entity. They passed the
  review and failed hours into the run.
- **A first full run (Factory 0.18.0, 2026-11-16).** Six specs were refused at derive. All six
  had passed `review.sh` and were `accepted`. `0180-derive-only-refusals` records it.
- **Run 19 (Factory 0.25.0, INSPIRE 0.23.0, 2026-11-26).** The review warned about an entity
  with no `id`. The Factory refused eight actions for it before the run started.

Each case got its own fix on one side. Nothing removes the cause.

**Decision (Road to 1.0, D-INV-2).** The spec ships the only producer of the inventory. The
Factory's TypeScript deriver moves into this repository and becomes that producer. D-INV-3 adds
that the per-unit derive command ships with the producer and runs the same code, for local use.
This ticket is the first step of D-INV-2 that needs no control plane: this repository gains the
deriver and runs it. The inventory schema (D-INV-4) and the head build (D-HEAD-13) are not part
of it.

Road to 1.0 is the control-plane design record, and every `D-…` id in this ticket names a
decision in it: https://claude.ai/artifact/Dk8drVowi9ymjcPA78EpGR (design, as of 2026-12-07).

## Description

### What happens today

**The contract says one implementation, and there are two.** `derived-contract.md` § "How the
classes are checked" says: "Each `OS-*` class has exactly one implementation: the review rule
that owns it. Derive runs those rules". The Factory's deriver runs no rule of this repository.
It implements the `OS-*` classes again in `orchestrator/src/contracts/validate-domain.ts`, and
its `AGENTS.md` says that it needs no deployed INSPIRE script, `jq` or `yq`.

**Three more parts of the format have a copy in the Factory:**

| Part of the format | In this repository | In the Factory |
|---|---|---|
| Section ids | `SDD_SECTION_IDS` in `plugin/base/bin/_lib.sh` | `contracts/section-ids.ts`, held equal by a test and a copied fixture |
| Link syntax | `sdd_links` in `plugin/base/bin/_lib.sh` | `kb/scan-markdown.ts`, a port, with the link corpus copied |
| Entity datastore rule | `entity-datastore.sh` | `DR-D3` in the deriver, with the validator corpus copied |

**This repository cannot derive.** It owns the contract (`derived-contract.md`) and no code
that produces it. An author learns that a unit is refused only from a Factory checkout or from
a run. `FB2-kb-contradiction-check` asks the attended check to run the Factory's `derive`
"when a Factory checkout is configured", and to skip it otherwise.

**Every change to the format is two changes.** A new section, link form, unit kind or refusal
class is written once here and once in the Factory, and the two releases ship together. A gap
between them is found by a run.

### What this ticket asks for

- **This repository holds the deriver.** The code that D-INV-2 names moves here with its tests
  and fixtures: `contracts/`, `derive.ts`, `kb/scan-kb.ts`, `kb/scan-unit.ts` and the unit walk
  of `planner/find-frontier.ts`. It derives every fixture as the Factory's deriver does today,
  with the same claims and fingerprints.
- **The deriver ships with each release**, in a form that the Factory can consume (D-HEAD-13:
  "The spec publishes the producer with each release in a form that the factory bundles").
- **`derive` for one unit runs in a governed project**, with no Factory checkout (D-INV-3).
- **The review reports every unit that the deriver refuses**, with its class and remedy, before
  a pull request opens. A spec that the review passes is a spec that derives.
- **`derived-contract.md` states what the code does.** Its § "How the classes are checked"
  describes the one implementation that exists after this change.
- **One home for each part of the format that has two.** For the section ids, the link syntax
  and each `OS-*` class, this ticket records which implementation is the source and how the
  other follows it. The Bash rules and the deriver are both in this repository after the move,
  so the copy does not disappear by itself.

### Open questions

- **Where the deriver runs for an author.** D-INV-3 says that a person who runs derive locally
  needs Bun. Does the review require Bun, or does it skip the derive step with a message when
  Bun is missing?
- **Bash rules and the deriver.** Do the `OS-*` review rules call the deriver, does the deriver
  call the rules as `derived-contract.md` says today, or do both stay and a shared fixture
  corpus holds them equal? Road to 1.0 does not decide it.
- **How the deriver is published:** inside the plugin, as a package, or as a release asset.
- **Size.** If the move and the review step do not fit one pull request, this ticket is split
  in the tracker before work starts.

## Acceptance criteria

- [ ] `derive <kind> <id>` runs in a governed project with no Factory checkout, and prints the
      `inspire.derived-contract/1` of the unit.
- [ ] The deriver passes every fixture that the Factory's deriver passes today, with equal
      claims, fingerprints and refusals.
- [ ] The review reports each unit that the deriver refuses, with its class and remedy. A KB
      with a planted refusal fails the review, and a KB without one passes.
- [ ] Each release publishes the deriver in the form the open question settles.
- [ ] `derived-contract.md` § "How the classes are checked" matches the code.
- [ ] The ticket's decision on section ids, link syntax and the `OS-*` classes is written in
      `derived-contract.md` or an ADR, and a test fails when the two sides differ.

## Notes

- `0180-derive-only-refusals` audits the `DR-*` classes that no review rule reports. Once the
  review runs the deriver, an author meets every `DR-*` class before a run. That ticket then
  decides only which classes also deserve a rule of their own.
- `FB2-kb-contradiction-check`: its third criterion no longer needs a Factory checkout once
  this ships.
- `0230-guard-before-its-providers` already says that the Factory holds the deriver "until
  D-INV-2 moves it into the spec".
- Factory note: the Factory keeps its own copy of the deriver until it consumes the one this
  repository publishes. That work, and the removal of the copied tables and fixtures, is filed
  in the Factory's tracker at the same time as this ticket. The two changes ship together, and
  the Factory raises its INSPIRE floor to the release that publishes the deriver.
