---
id: 0270-cli-bundle-commands
title: "0270 — a cli bundle names no command per action, so no unit builds its commands"
created: 2026-12-03
updated: 2026-12-03
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: High
skills: [face, code]
status: Open
blocked_by: []
related_to: [0240-private-actions-get-no-route, B3-entry-points]
---

## Origin

An early adopter reported on 2026-12-02 that a `cli` bundle builds no command. In
vitacora-core, run `run-9sfeTQ` (Factory 0.28.0, INSPIRE 0.26.0), the `cli` bundle lists
`auth::user::invite_by_link` and `auth::user::reset_superuser`, and its prose says that
`superuser invite <email>` and `superuser reset <email>` run them. Both actions were built
as private services, as they should be. No unit wrote the two commands, and the bundle's
unit, which may change test files only, stopped on its mount test.

`0240-private-actions-get-no-route` left this open on purpose: `cli`, `sdk` and `library`
bundles derive no claim per action, and `derived-contract.md` says a bundle that produces
an artifact of its own "makes further claims about that code; this contract does not
define them yet".

**Decision (INSPIRE maintainers, 2026-12-03).** A `cli` bundle produces an artifact of its
own (`adr-kb-structure` D6 R3): the bundle's unit writes the command of each action it
lists, and the actions stay private services. The reporter asked for a `command` key on the
action and a claim on the action's unit, as routes have. That was not taken. It puts
exposure on the action, which `B3-entry-points` moves to the bundle, and it is an
override per action, which the binding rule does not have. The options and the reasons are
in the proposal: https://claude.ai/artifact/Y6jBZRMLq11NYykxz6hWmp

The same decision settles four details:

- **The bundle names each command.** Each `## Actions` entry of a `cli` bundle carries its
  command (`- [auth::user::invite_by_link](…) — superuser invite`). A rule derived from the
  action's id cannot give names like `superuser invite`. There is no fallback: an entry
  with no command is an error.
- **An action with an `actor(…)` precondition is refused in a `cli` bundle** until INSPIRE
  defines how a command-line caller is identified. A command runs with no caller: access to
  the command is access to the machine.
- **The bundle's `package` names the application** that holds the commands. It may be the
  API's own executable, as in vitacora-core (`package: apps/api`).
- **Only `cli` is in scope.** `sdk` and `library` follow the same model when a project
  needs one.

## Description

### What happens today

- `inspire-face/references/face-format.md` § Bundle: a `cli` bundle's actions get "no claim
  per action". The bundle has only `{bundle}/mount/every-action`.
- `_references/derived-contract.md`: "a grouping bundle … run changes test files only",
  and the claims of a bundle with an artifact of its own are not defined.
- `adr-kb-structure` D6 R3 says such a bundle has claims that describe its code, and names
  none.
- `/inspire-face add bundle` and `/inspire-face type` ask a bundle's type and nothing about
  commands.

### What this ticket asks for

- **Format.** `face-format.md` § Bundle: each `## Actions` entry of a `cli` bundle names
  its command. A whole-module entry is not allowed in a `cli` bundle, because each action
  needs its own command.
- **Claims.** `derived-contract.md` defines one claim per listed action,
  `{bundle-id}/command/{action-id}`, beside the mount claim. It hashes the command, the
  action's input names (the command's arguments) and its outputs (what the command
  prints). Its test runs the command and checks that it runs the action with those inputs
  and prints its outputs. Renaming a command makes only its claim stale.
- **Refusals.** `derived-contract.md` adds a `DR-N*` refusal for a `cli` entry with no
  command, a whole-module entry, a command used twice in one bundle, and an action with an
  `actor(…)` precondition. A validator reports the same four cases in review.
- **The bundle's run.** `derived-contract.md` says that a `cli` bundle's run writes the
  command code and its tests, and never changes an action's service.
- **ADR.** `adr-kb-structure` D6 R3 says what a `cli` bundle's claims are.
- **Skill.** `/inspire-face add bundle` asks the command of each action when the type is
  `cli`, and `/inspire-face type` asks them for a bundle it types `cli`.
- **Stack skill.** `inspire-code-nestjs` says how a command is built and tested in the
  application the bundle's `package` names.
- **Upgrade.** A `cli` bundle written before this change has no commands. The review
  reports it, and `/inspire:update` points to `/inspire-face type`.

## Acceptance criteria

- [ ] `face-format.md` § Bundle shows a `cli` bundle with a command on each entry, and
      states the four refusals.
- [ ] `derived-contract.md` defines `{bundle-id}/command/{action-id}`, what it hashes, what
      a `cli` bundle's run may change, and the new `DR-N*` refusals.
- [ ] `adr-kb-structure` D6 R3 names the claims of a `cli` bundle.
- [ ] A validator reports a `cli` entry with no command, a whole-module entry, a repeated
      command and an action with `actor(…)`, with a fixture for each case and a clean one.
- [ ] `/inspire-face add bundle` and `/inspire-face type` ask for the commands of a `cli`
      bundle.
- [ ] `inspire-code-nestjs` says how a command is built and tested.
- [ ] An existing `cli` bundle with no commands is reported in review, and
      `/inspire:update` points to `/inspire-face type`.

## Notes

- **Factory.** The Factory derives no claim per action for a `cli` bundle, and its bundle
  task says "This run changes test files only". Its matching work, deriving the command
  claims, refusing the new cases and giving a `cli` bundle a task that writes commands, is
  filed in the Factory's tracker now and starts when this ticket ships. The two ship as a
  pair, and the Factory declares the INSPIRE version that brings the format.
- **Field evidence.** vitacora-core writes no `actor(…)` precondition: its NestJS skill
  gives access through keys on each action's descriptor. Its `cli` bundle's prose already
  says that a command runs "with no caller", so the `actor(…)` refusal does not affect it.
  Its bundle also lists the two `migration::*::migrate` actions, each with no input.
- **Meanwhile.** On Factory 0.29.0 the project's `cli.bundle.md` is refused with `DR-N3`,
  because its id is a type word. It needs a new name, such as `superuser.cli.bundle.md`.
