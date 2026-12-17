---
id: 0310-mothers-randomize-scenario-limits
title: "0310 — a mother draws a limit at random, so a test that depends on it fails about one run in twenty"
created: 2026-12-16
updated: 2026-12-16
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: S
importance: High
skills: [code]
status: Open
blocked_by: []
related_to: [0300-mother-from-the-scaffold, 0290-stack-skills-track-team-base]
---

## Origin

An early adopter reported on 2026-12-02 that a Factory unit failed twice in a governed NestJS
project. The runs are `runs/vitacora-core/run-pgVlgB` and `run-dHtQyV` in
`Genomcore/inspire-factory-logs`.

- **The cause:** a mother drew `maxSessions` at random between 1 and 10. A test that opens
  two sessions did not pin the limit, so it failed whenever the draw was 1, about one run in
  twenty.
- **Why it blocked:** the Factory runs the whole suite on every attempt, so the flaky test
  failed a unit that had nothing to do with it.
- **How the adopter got past it:** they added a rule to their own skills and proposed it for
  `inspire-code-nestjs`'s testing reference: *a test pins the limits its scenario depends on
  and draws its quantities below them*.

The team's NestJS rules do not cover this either. It is INSPIRE's own text, outside the base
zones of `0290-stack-skills-track-team-base`.

## Description

### What happens today

- `inspire-code-nestjs/SKILL.md` § Test conventions: a mother generates every field with
  `@faker-js/faker`, and "a test pins only the fields it asserts on".
- `inspire-code-nestjs/references/testing.md` § Mothers explains why the randomness is
  wanted: an accidental dependency on an unspecified field surfaces as a flaky red, not
  hidden behind a constant.
- **The gap.** A limit that the scenario depends on is often not asserted on. It decides
  whether the scenario is possible at all. Under "pin only what you assert", the agent
  leaves it random, and the test is flaky by construction, not by accident.
- `inspire-code-android/SKILL.md` has the same "specify only the significant fields" rule for
  its test-data builders (`UserMother.random(...)`).

### What this ticket asks for

- **The pinning rule covers the scenario, not only the assertion.** A test pins every value
  its scenario depends on, limits included. It draws the quantities it uses below those
  limits, never at random against a random limit.
- The rule sits in `SKILL.md` § Test conventions and in `references/testing.md` § Mothers,
  with a short example: a limit pinned, the quantity drawn below it.
- The same rule in every stack skill that has random test-data builders, Android included.

Ratifying that the existing wording already covers it is not an answer: the runs above show
that it does not.

## Acceptance criteria

- [ ] `inspire-code-nestjs/SKILL.md` § Test conventions and `references/testing.md` § Mothers
      state that a test pins the limits its scenario depends on and draws its quantities
      below them, with an example.
- [ ] "A test pins only the fields it asserts on" no longer reads as forbidding that.
- [ ] Every other stack skill with random test-data builders carries the same rule.
      Android does today.

## Notes

- **No Factory port for the rule.** The Factory reads the materialized skills.
- **Out of scope:** the Factory reruns the whole suite on every attempt, so one flaky test
  fails an unrelated unit. That is the Factory's behaviour, and a change to it belongs in
  the Factory's tracker.
