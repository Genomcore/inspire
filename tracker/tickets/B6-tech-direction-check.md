---
id: B6-tech-direction-check
title: "B6 — nothing stops a functional file from citing technical content"
created: 2026-11-30
updated: 2026-11-30
reporter: "@djessy.czaplicki"
closed_by: null
closed_at: null
epic: roadmap
size: M
importance: High
skills: [workspace]
status: Open
blocked_by: [B6-tech-files]
related_to: []
---

## Origin

The INSPIRE maintainers held a design session on 2026-11-20 about where the scaffold and the
technical part of a specification live, and settled its details in a follow-up on 2026-11-30.
This ticket records one of its decisions. The session's working notes are not public, so this
ticket states everything needed to act on the decision.

The session agreed three goals: the functional specification stays technology-agnostic,
technical content cites functional content and never the reverse, and the technology can change
without touching functional content. A `.tech` suffix marks technical content
(`B6-tech-files`). The session asked for a validator that enforces the direction before the
INSPIRE Factory reads the KB.

**Decision:** a `.tech` file may link to anything. No other file under `01_spec/` or
`00_bootstrap/` may link to a `.tech` file. Rationale files (`*.rationale.md`) are exempt: they
explain why, and they never reach the Factory. Lessons, spikes and the tracker are outside the
check. Every validator still runs on `.tech` files; only the reading view for a functional
reviewer leaves out `**/*.tech.*` and `00_bootstrap/scaffold/`. A change of technology proves
that it left functional content alone when this prints nothing:

```
git diff --stat main -- . ':!**/*.tech.*' ':!**/00_bootstrap/scaffold/**'
```

## Description

### What happens today

- `links-resolve.sh` checks that every link under the KB names a file or directory that exists.
  Nothing checks which way a link points.
- `00_bootstrap/README.md` links `stack.md`. Once the stack file is `stack.tech.md`
  (`B6-stack-tech-and-scaffold`), that link breaks the rule.
- The workspace review reads every file, with no way to leave technical files out of its reading.

### What this ticket asks for

- A direction rule in `review.sh`'s default list that reads links through `sdd_links`, with
  fixtures for a twin, a technical ADR, `stack.tech.md`, an exempt rationale and an
  out-of-scope lesson.
- A functional reading view in the workspace review that leaves out `**/*.tech.*` and
  `00_bootstrap/scaffold/`, while every validator still runs on every file.
- The proof command, documented where operators change the stack.

### Open questions

- Are navigation READMEs, such as `00_bootstrap/README.md` and the KB's README, exempt, or do
  they stop linking technical files?
- A warning at `draft` and an error from `accepted` on, as other progressive rules do, or an
  error everywhere?
- Does a plain-text path to a `.tech` file count, or only a link?

## Acceptance criteria

- [ ] A link from a non-`.tech` file under `01_spec/` or `00_bootstrap/` to a `.tech` file is a
      finding, with fixtures.
- [ ] A link from a rationale file, a lesson, a spike or a ticket to a `.tech` file is not a
      finding.
- [ ] The workspace review offers a functional view without technical files, and its validators
      still cover them.
- [ ] The proof command is documented.
- [ ] The open questions have written answers in this ticket's close note.

## Notes

- Blocked by `B6-tech-files`: the rule needs the suffix that ticket defines.
