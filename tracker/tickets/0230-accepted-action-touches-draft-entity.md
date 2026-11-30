---
id: 0230-accepted-action-touches-draft-entity
title: "0230 — an action the Factory builds can touch a draft entity, so a draft warning becomes a refusal"
created: 2026-11-30
updated: 2026-11-30
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: S
importance: High
skills: [domain]
status: Open
blocked_by: []
related_to: [0180-derive-only-refusals, FB2-kb-contradiction-check]
---

## Description

Met by the Genomics Studio team in run 19 (2026-11-26, INSPIRE 0.23.0, Factory 0.25.0), filed
as finding I16 of their Factory run findings, still present on INSPIRE 0.24.0 and Factory
0.26.0: https://claude.ai/artifact/G2pMLju5AQJUDbrBCHDgSC#I16

### What happened

`variant_gene`, `variant_transcript` and `finding_gene` are ingester tables with a composite
identity and no `id` row, all three at `lifecycle: draft`. `review.sh` passed with 0 errors.
The Factory refused 8 actions that touch them, at derive and before any agent started:
`classify`, `molecular_finding.list`, `get`, `search`, `export`, `list_for_individual`,
`report.assemble` and `entry.promote`. The whole variants area waited on them. The team added
an `id` to the three entities the same day, and all 173 units now derive.

### What happens today

- `OS-E2` (`## Fields` has no `id` row) is lifecycle-progressive in `constraints-mechanics.sh`:
  a warning on a draft entity, an error on an accepted or stable one
  (`sdd_progressive_severity`).
- Derive runs the `OS-*` rules on every entity an action touches, whatever that entity's
  lifecycle, and refuses the action's contract with exit 4.
- `touched-entity-lifecycle` asks a touched entity to be at least `accepted` only when the
  action is `stable`. It is exempt at `accepted`, which is the lifecycle the Factory builds.
- So an `accepted` action may touch a `draft` entity. Review shows the entity's gaps as
  warnings, which a draft is allowed to have, and the run turns them into a refusal.
- Outside this finding, the Factory's frontier also drops a draft dependency
  (`planner/find-frontier.ts`), so a run never builds the draft entity either.

### What the field team proposes

1. One severity in both: the validator reports as an error what the Factory refuses, at
   every lifecycle the Factory builds.
2. Or the Factory warns and derives.

### Review against Road to 1.0

- **The defect is the lifecycle pair, not `OS-E2`.** A draft entity may lack an `id`: drafts
  are free authoring, and every lifecycle-progressive rule relies on that. What is wrong is
  that a unit handed to the Factory rests on a unit that is not ready. Making `OS-E2` an
  error at draft would fix this one class and leave every other progressive class open.
- **Road to 1.0 already decides it.** D-LIFE-8: "The review refuses a stable unit that
  requires or touches a unit that is not stable", by `touched-entity-lifecycle` and
  `stable-blockers`. D-LIFE-2 makes `stable` the only lifecycle the Factory builds, in place
  of `accepted`. Under both, an action that touches a draft entity cannot be built, and an
  entity it may touch is at the lifecycle where `OS-E2` is already an error. That is the
  field team's first proposal.
- **The second proposal is out.** D-ASM-12: a plan is ready only when "every unit in the
  resolved plan derives at least one claim and carries no refusal". The Factory keeps
  refusing.
- **The gap is the time before D-LIFE-2.** The Factory builds `accepted` today, and
  `touched-entity-lifecycle` is exempt there. The fix applies D-LIFE-8's touch rule at the
  lifecycle the Factory builds now: an `accepted` action touches only entities at
  `accepted` or later. When D-LIFE-2 lands, the `accepted` row becomes the `stable` row, as
  D-LIFE-8 already states, and nothing here has to be undone.
- **`stable-blockers` stays as it is.** Its D-LIFE-8 form is about `requires:`, not touched
  entities, and this finding gives no evidence for it at `accepted`. It moves with D-LIFE-2.

## Acceptance criteria

- [ ] `touched-entity-lifecycle.sh` reports an error when an `accepted` or `stable` action
      touches an entity at `draft` (or with no lifecycle). Its header comment and
      `plugin/base/bin/README.md` say so.
- [ ] `lifecycle-rules.md`'s `touched-entity-lifecycle` row reads error at `accepted`, and the
      `stable` row of § The 4-state enum no longer says it is the only state that gates
      touched entities.
- [ ] Fixtures: an accepted action that touches a draft entity is refused; one that touches
      an accepted entity passes.
- [ ] `/inspire-domain promote` to `accepted` lists the draft entities the action touches
      before it writes, so the author promotes them first instead of meeting the error at
      review.
- [ ] The release notes say that an `accepted` action touching a draft entity now fails
      review, and that the fix is to promote the entity (where its own progressive rules,
      `OS-E2` among them, become errors).

## Notes

- **Factory.** No change: derive already refuses the action. Under D-LIFE-2 the Factory's
  frontier becomes the lifecycle rule of the ready gate, which this ticket does not touch.
- **I5**, a binding that points at an entity, has the same symptom with a derive-only class
  (`DR-R2`). It is covered by `0180-derive-only-refusals`, not here.
