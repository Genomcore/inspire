---
id: 0260-flag-outdated-kb-modelling
title: "0260 — old KBs keep outdated modelling and nothing flags it"
created: 2026-12-01
updated: 2026-12-01
reporter: "@dario.blasco"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: Mid
skills: [workspace, process]
status: Open
blocked_by: []
related_to: [FB2-kb-contradiction-check, 0240-migration-process-runs-no-action]
---

## Origin

The INSPIRE maintainers held a sync on 2026-12-01. A governed project whose specification was
written before INSPIRE had processes has many actions that nobody starts: they run on a
schedule, on an event or at start-up, and the current INSPIRE models them as processes. The
operator is retyping them by hand. The sync's working notes are not public, so this ticket
states the direction in full.

**Direction:** INSPIRE finds this itself, instead of leaving it to the operator. The place is the
workspace skill family: a scan of the whole specification that finds what the current INSPIRE
would model differently (an action that nobody starts and should be a process, repeated UI that
should be a component), then goes through the findings one at a time with the operator, who
decides each one. Nothing changes without the operator's yes. `/inspire:update` offers the scan
when it finishes. Two points stay open: whether a quick mode over a branch's changes is worth
having, and whether this is a real problem for projects started on a current version.

## Description

### What happens today

- INSPIRE asks whether something is a process only when one is created:
  `inspire-process/SKILL.md:70` ("Confirm it is a process. Ask what starts it."). `inspire-extract`
  proposes processes only when it onboards existing code (`references/manifest-format.md:162`).
- `/inspire-workspace review` scans the whole KB, but it is read-only by invariant: "flag, never
  edit, never invoke a fix-skill" (`inspire-workspace/SKILL.md`, Execution mode). Its process check
  covers a module process that reaches into another module (`references/workspace-review.md:38`).
  No check asks whether an existing action should be a process.
- `/inspire:update` ends by offering the trust report (Step 7, `plugin/skills/update/SKILL.md:287`)
  and running the release's update migrations (Step 8), which cover only changes a release ships a
  migration for. Nothing offers a review of the KB itself.

### What this ticket asks for

- A workspace subcommand that reads the whole KB and reports modelling the current INSPIRE writes
  differently. First cases:
  - an action whose trigger is a schedule, an event or start-up, with no person behind it (a
    process);
  - UI repeated across screens (a component).
- The operator goes through the findings one at a time and accepts or rejects each. An accepted
  finding is applied through the skill that owns the artifact (`/inspire-process create`,
  `/inspire-domain`, the design-system skill). A rejected one changes nothing.
- `/inspire:update` offers the scan at its end, as it offers the trust report. It never runs it
  unprompted.

### Open questions

- Whole KB only, or also a quick mode over a branch's changes? A change can make two existing
  actions mergeable, and a scan of the diff alone does not see it.
- Token cost on a large KB: scope by module, as `review` does?
- A new subcommand, or a mode of `review` that may apply changes? `review` is read-only by
  invariant today.
- Does it also look for semantic defects in the spec (an action that can delete every user of an
  organization and leave it empty), or does that belong elsewhere?

## Acceptance criteria

- [ ] A KB fixture with an action triggered by a schedule is reported. On yes, the process exists
      and the action is gone; on no, the KB is unchanged.
- [ ] `/inspire:update` offers the scan at its end and does not run it unprompted.
- [ ] If the maintainers judge that only projects from before processes existed are affected,
      and that an update migration serves them better, this ticket closes Done with no code
      changed and a note saying so.

## Notes

- `FB2-kb-contradiction-check` finds a KB that contradicts itself. This ticket finds a KB that is
  coherent but modelled the way an older INSPIRE modelled it. Both live in the workspace family.
- `0240-migration-process-runs-no-action` changes what a process may call. A process this scan
  proposes follows what it decides.
