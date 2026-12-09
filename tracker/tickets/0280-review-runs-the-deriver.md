---
id: 0280-review-runs-the-deriver
title: "0280 — a spec that passes the review can be refused at derive"
created: 2026-12-09
updated: 2026-12-09
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: L
importance: High
skills: [workspace]
status: Open
blocked_by: [0280-spec-format-two-readers]
related_to: [0180-derive-only-refusals, FB2-kb-contradiction-check]
---

## Origin

Split from `0280-spec-format-two-readers` on 2026-12-09, because the work did not fit one pull
request. That ticket puts the INSPIRE Factory's deriver in this repository. This one makes the
review use it.

The maintainers reviewed on 2026-12-04 why no governed project has completed an emanation
cycle. One cause is that two programs read the KB format: the review rules in Bash and the
deriver in TypeScript. The runs of genomics-suite show the cost three times:

- **Run 7 (Factory 0.10.2, INSPIRE 0.11.1).** Two screens bound an entity. They passed the
  review and failed hours into the run.
- **A first full run (Factory 0.18.0, 2026-11-16).** Six specs were refused at derive. All six
  had passed `review.sh` and were `accepted`. `0180-derive-only-refusals` records it.
- **Run 19 (Factory 0.25.0, INSPIRE 0.23.0, 2026-11-26).** The review warned about an entity
  with no `id`. The Factory refused eight actions for it before the run started.

Road to 1.0 is the control-plane design record, and every `D-…` id in this ticket names a
decision in it: https://claude.ai/artifact/Dk8drVowi9ymjcPA78EpGR (design, as of 2026-12-07).

## Description

### What happens today

**The contract says one implementation, and there are two.** `derived-contract.md` § "How the
classes are checked" says: "Each `OS-*` class has exactly one implementation: the review rule
that owns it. Derive runs those rules". The deriver runs no review rule. It implements the
`OS-*` classes again in `contracts/validate-domain.ts`.

**Six Bash files report `OS-*` classes:** `keys-present.sh`, `constraints-mechanics.sh`,
`head-referents.sh`, `sections-present.sh`, `touched-entity-lifecycle.sh` and
`_keyed-heads.sh`. Each of them also reports findings that are no `OS-*` class.

**Two more parts of the format have two copies:**

| Part of the format | In Bash | In the deriver |
|---|---|---|
| Section ids | `SDD_SECTION_IDS` in `plugin/base/bin/_lib.sh` | `contracts/section-ids.ts`, held equal by a test and a copied fixture |
| Link syntax | `sdd_links` in `plugin/base/bin/_lib.sh` | `kb/scan-markdown.ts`, a port, with the link corpus copied |

**The review does not derive.** An author learns that a unit is refused from a run, or from a
`derive` that they start by hand.

### What this ticket asks for

- **The review reports every unit that the deriver refuses**, with its class and remedy, before
  a pull request opens. A spec that the review passes is a spec that derives.
- **The review needs Bun.** With no Bun, the review fails and says that the derive step needs
  Bun and how to install it.
- **The deriver is the one implementation of each `OS-*` class.** The six Bash files stop
  reporting the `OS-*` classes, and keep their other findings.
- **`derived-contract.md` states what the code does.** Its § "How the classes are checked"
  describes the one implementation that exists after this change.
- **One home for the section ids and for the link syntax.** The ticket records which copy is
  the source and how the other follows it.
- **No link changes its target.** A link that resolves today resolves to the same file after
  the change.

### Decisions

Taken by the maintainers on 2026-12-09.

- **Bun:** the review requires it and fails without it. It does not skip the derive step.
- **Bash rules and the deriver:** the deriver is the source for the `OS-*` classes. The Bash
  checks for those classes are removed, and the review calls the deriver for them.

### Open questions

- **Section ids and link syntax.** Rules that report no `OS-*` class also read
  `SDD_SECTION_IDS` and `sdd_links`. Do they read the deriver's tables, does the deriver read
  theirs, or does a shared corpus hold the two equal?
- **`0180-derive-only-refusals`.** Once the review runs the deriver, an author meets every
  `DR-*` class before a run. Does that ticket still ask for anything?

## Acceptance criteria

- [ ] The review reports each unit that the deriver refuses, with its class and remedy. A KB
      with a planted refusal fails the review, and a KB without one passes.
- [ ] In a project with no Bun, the review fails and says that the derive step needs Bun and
      how to install it. It never fails with an error that does not name the cause.
- [ ] No Bash file under `plugin/base/bin/` reports an `OS-*` class. Each finding of the six
      files that is no `OS-*` class is reported as before.
- [ ] Every fixture that expected an `OS-*` finding from a Bash rule expects it from the
      review's derive step.
- [ ] `links-resolve.sh` reports the same findings before and after the change on
      `plugin/base/kb` and on the KB of each governed project the maintainers can read. No
      link resolves to a different file, and no validator accepts more than before.
- [ ] `derived-contract.md` § "How the classes are checked" matches the code.
- [ ] The decision on section ids and link syntax is written in `derived-contract.md` or an
      ADR, and a test fails when the two copies differ.

## Notes

- The CHANGELOG entry says two things to a project that updates. The review needs Bun. A spec
  that passed the review before may fail it now, because the review reports what only the
  Factory reported: the six specs of the run of 2026-11-16 are the example. That is a defect
  of the spec that the review did not see, and not a regression.
- `FB2-kb-contradiction-check` asks the attended check to run `derive`. After this ticket the
  review already does.
- Factory note: none. The Factory consumes the deriver that `0280-spec-format-two-readers`
  publishes, and this ticket changes only what the review does with it.
