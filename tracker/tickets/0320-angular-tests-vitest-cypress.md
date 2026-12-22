---
id: 0320-angular-tests-vitest-cypress
title: "0320 — the Angular skill tests with Karma, which the team no longer uses in new projects"
created: 2026-12-22
updated: 2026-12-22
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: L
importance: High
skills: [code, config]
status: Open
blocked_by: []
related_to: [B1-config-replaces-bootstrap, 0290-stack-skills-track-team-base]
---

## Origin

Found while `0290-stack-skills-track-team-base` imported the team's Angular rules. The
imported rules call Cypress the "new standard" for component tests, and
`inspire-code-angular` makes it optional.

**Decision (2026-12-22):** the team's new Angular projects use Vitest instead of Karma, and
Cypress for component tests. INSPIRE follows. The change needs a check in the INSPIRE
Factory, so it has its own ticket and is not part of 0290.

## Description

### What happens today

- **The default is Jasmine + TestBed on Karma**, for unit and component tests
  (`inspire-code-angular/SKILL.md` § Test conventions). Cypress component testing applies
  only "where the project adopts" it.
- **The other TypeScript stacks already use Vitest**: `inspire-code-nestjs` and
  `inspire-code-react`. Angular is the exception.
- **Angular CLI creates new projects with Vitest.** Karma is still supported, but it is no
  longer the default. Vitest runs in Node with an emulated DOM, so it needs no browser. The
  Karma commands in the skill's `tooling.md` use Chrome.
- **`/inspire-config` proposes to leave browser tests out.** Question Q9 of its `derive.md`
  excludes "browser e2e, Android instrumented, Karma with Chrome" by default. A Cypress
  component test needs a browser too. If the same answer covers it, the Factory never runs
  the project's component tests.
- **The imported rules still teach Jasmine and Karma.** No file of the base's `angular/`
  folder names Vitest (`inspire-skills@eb20089`). The examples use `jasmine.createSpyObj`,
  `spyOn` and Karma flags.

### What this ticket asks for

- **`inspire-code-angular` defaults to Vitest** for services and logic, and to **Cypress
  component testing** for components. `SKILL.md`, the commands, the coverage gate and
  INSPIRE's text around the imported zones say the same.
- **The examples agree with the default.** The team's own rules change first, in their
  repository, and reach INSPIRE through the import. Adapting that many Jasmine examples in
  the import's greenfield table would hide a rule that is out of date at its source.
- **An existing Karma project keeps working.** The skill follows the runner the project
  declares. Nothing in an update makes a Karma project fail or migrate on its own.
- **`/inspire-config` derives both checks** for an Angular project, and Q9 tells a Cypress
  component test from a browser e2e test.
- **A check in the INSPIRE Factory** that an Angular unit runs both suites in its container.
  The unit runs in the project's own image, so this says what that image needs for Cypress
  and how much memory the suite takes.

### Open questions

- Which Angular versions does the default cover? Cypress component testing supports Angular
  21 and 22 only (its documentation, 2026-12-22). What does a project on an older version
  use for components?
- Does an existing Karma project get an update migration, offered and never forced? Angular
  calls its own Karma to Vitest migration experimental.
- Which component behaviour does a Cypress test own, and which stays in a Vitest spec with
  TestBed? A unit's claims need one level each.
- Can the Factory read a Cypress run as it reads a Vitest one, test by test, to match tests
  to claims? If it cannot, the Factory needs a change.

## Acceptance criteria

- [ ] `inspire-code-angular` names Vitest and Cypress as its defaults, with their commands,
      and says that a project on Karma keeps its runner.
- [ ] No imported example contradicts the default: the team's rules name Vitest, and the
      import carries them. If they have not changed, the close note says so and names what
      INSPIRE's text overrides.
- [ ] `/inspire-config` proposes a Vitest check and a Cypress component check for an Angular
      project, and does not exclude the second one as a browser e2e test.
- [ ] A unit of a bench Angular project passes in the INSPIRE Factory with both suites run
      in its container. The close note records the image requirements and the memory used.
- [ ] A project on Karma passes `/inspire:update` with its tests and checks unchanged.
- [ ] The open questions have written answers in the close note.

## Notes

- **Possible Factory work.** If the check finds a gap in the Factory, its ticket is filed in
  the Factory's tracker, and the two changes ship together.
- **`0290-stack-skills-track-team-base` shipped in 0.33.0.** The Angular rules are in marked
  zones, and the current default is INSPIRE's text with a guard in `import-base.json`. This
  ticket changes that text and that guard.
