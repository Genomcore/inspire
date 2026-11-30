---
id: 0230-guard-before-its-providers
title: "0230 — A guarded action is planned before the units its guard reads"
created: 2026-11-27
updated: 2026-11-30
reporter: "@djessy.czaplicki"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: High
skills: [domain, code]
status: Open
blocked_by: []
related_to: [B3-entry-points, 090-actor-head-without-a-role]
---

## Description

Met by the Genomics Studio team in run 19 (2026-11-26, INSPIRE 0.23.0, Factory 0.25.0), filed
as finding F26 of their Factory run findings, still present on Factory 0.26.0:
https://claude.ai/artifact/G2pMLju5AQJUDbrBCHDgSC#F26

### What happened

`panels.panel.create`, `delete`, `import`, `parse_entries` and `set_status`, and
`cases.case_relationship.retract` each stopped. Each has an `actor(…)` precondition, so each
derives a `binding/guard` claim. The project's `inspire-code-nestjs` renders that guard as
`@UseGuards(AuthGuard, RolesGuard)`, which reads the session, the API key, the users and
their memberships. None of those units had been built, and the agents could not read their
contracts: `claim_fingerprints` answered that `users.membership` is "neither the assigned
unit, nor one of its members, nor a unit it requires".

Every guarded action in the plan has the same gap. The project has 119 of them, and none
lists the auth units in `requires:`. No INSPIRE rule asks it to.

The same units also lacked `audit.entry.record`. That half was the project's: an action that
calls another lists it in `requires:`, and the team has added it.

### What happens today

- [`derived-contract.md`](../../plugin/base/skills/_references/derived-contract.md)
  § Binding claims derives `{action}/binding/guard` "with no authoring" from the binding
  profile's `## Bindings`. It derives a claim and nothing else: no `requires` edge.
- A unit's `requires` come from its `requires:` frontmatter, the entities it touches and its
  links. The planner orders on those edges only, so a guarded action has no edge to the units
  its guard reads.
- Since a unit may not build what another unit owns, the action's agent can neither build the
  guard's inputs nor wait for them. It stops. F20, F21 and F25 have the same cause. Run 9,
  before that rule, built the guard inside each action.

### What the field team proposes

1. The planner adds the units that provide the guard to every action with an `actor(…)`
   precondition.
2. Or the profile names them, and the planner reads it.

### Review

Revised on 2026-11-30 after a maintainer's review. The first version declared every
unit the guard reads in a `### Guard providers` table; this one declares only the unit
that builds the guard.

- **The planner cannot guess it.** Which unit builds the guard depends on how the project
  designs its auth, so the answer has to be written down once, by the project. Road to
  1.0 also keeps the planner off the KB: it reads only the inventory's `requires`, and
  the spec's producer writes them (D-INV-2, D-INV-4).
- **Listing units in every action's `requires:` is the wrong place.** It is 119 copies of
  one project-wide rule, against the "no authoring" of § Binding claims and against
  D-BIND-1: the binding rule is decided once, for the whole product.
- **Declare the guard's owner, not what it reads.** The binding rule names one unit, on a
  `**Guard owner:**` line in `## Bindings`: the unit that builds `AuthGuard`, `RolesGuard`
  and `@Roles`, typically an internal action that resolves the caller and their roles.
  That unit reaches the session, the API key, the users and their memberships through
  its own contract, the way an action reaches `audit.entry.record` through its
  `requires:`. Every guarded action gets one ordering edge to the owner, with
  `source: contract`. This also answers who builds the guard code, and since it adds a
  line rather than a table, D-BIND-2 keeps its three tables.
- **One edge is enough.** The Factory's `orderUnits` places units in levels over every
  ordering edge, direct or not, so the memberships are always built before the owner and
  so before every guarded action. The agent can read any code and the KB, so a guard test
  can create a user with a role without a direct edge to `users.membership`.
  `claim_fingerprints` only hands out the fingerprints a unit cites, and an action cites
  only its own claims, so F26's refusal to read `users.membership` was a symptom: the
  stop came from building the guard before its inputs existed.
  This holds only if the owner's own ordering edges reach what the guard reads: the
  entities it touches and the actions its `requires:` lists. `orderUnits` follows only
  `requires` with `ordering: true`, so an owner that reaches `users.membership` by a link
  alone orders nothing, and F26 comes back on every guarded action, one level later. The
  owner lists them, and a validator checks it.
- **Guarded means not public.** The edge goes to every action whose guard is not public,
  not to every action with an `actor(…)` precondition: if `090-actor-head-without-a-role`
  adds a head for "signed in, any role", its actions need the owner too. The rule is not
  "every action that selects a guard row other than `public`", because the shipped seed
  has no guard rows: its guard rule is prose, so no action selects a row.
- **The line moves no fingerprint.** A binding claim hashes what its test sends and checks
  (D-BIND-3). The guard test sends a request with and without the role, and that does not
  change with who builds the guard. So the line is never hashed, and adding it
  re-emanates nothing. The published Factory reads only the tables of `## Bindings`, so
  it ignores the line.
- **Cycles.** An owner that is itself a guarded action waits on itself. The plan checks
  already refuse a cycle of ordering edges (D-ASM-12); a validator reports it earlier.
- **The seed cannot name it.** `inspire-code-nestjs` does not know a project's unit ids, so
  its seed says how to write the line and names no owner.
- **Where `## Bindings` lives.** D-BIND-1 moves `## Bindings` out of the stack skill and
  into `00_bootstrap/stack.md`, written by `/inspire-config`. Until that lands, the line
  sits in the stack skill's § Bindings, where the rest of the binding rule is today; it
  moves with the section when D-BIND-1 is built.
- **After `B3-entry-points`.** B3 moves exposure, and the guard with it, from the action to
  its entry point. 0230 still holds then: the edge moves with the guard, from the guarded
  action to whatever unit applies the guard, and the owner stays the one unit that builds
  it.

## Acceptance criteria

- [ ] The maintainers agree that the binding rule names the guard's owner on a
      `**Guard owner:**` line in `## Bindings`. If they choose another form, the criteria
      below follow it.
- [ ] `derived-contract.md` § Binding claims states that every guarded action (one whose
      guard is not public) requires the owner with one ordering edge, and that the line
      is never hashed into a binding claim.
- [ ] `inspire-code-nestjs` § Bindings says how to name the owner, what the owner builds,
      and that an action's agent applies the guard instead of building it. The seed names
      no owner.
- [ ] A validator warns when some action is guarded and the binding rule names no owner.
      It reports an error when the owner names no unit of the KB, or is a guarded action,
      or when `## Bindings` names two owners.
      For an owner that is an action, it also walks the owner's `requires:` closure: an
      error when it reaches a guarded action (a cycle the plan checks refuse), and a
      warning when no action in it touches an entity (the owner orders nothing the
      guard reads). It has fixtures and a row in `plugin/base/bin/README.md`.
- [ ] A project with no `**Guard owner:**` line derives the same contracts and
      fingerprints as today.

## Notes

- **Factory.** The edge is added by the deriver, which still lives in the INSPIRE Factory
  until D-INV-2 moves it into the spec. Its reading of the line, its fixtures and a test
  that a guarded action's `requires` holds the owner are filed in the Factory's tracker
  when this lands. That release ships before INSPIRE's or with it.
- **Factory prompt.** `prompts/build-unit-task.ts` tells every exposed action to build
  "route, controller method and guard as part of this unit". Once a project names an
  owner, it must say to apply the guard the owner builds, and name that unit; only the
  owner's own task builds the guard code.
- **Factory tests.** Besides the deriver's tests, a `planEmanation` test places
  `users.membership`, the owner and a guarded action in successive levels, with the
  owner between them and no direct edge from the action to the membership.
- **If the owner fails.** The guarded actions are not launched to stop one by one: a unit
  pending behind a failed ordering dependency stays pending and the run counts it
  `stalled` (`solver/count-unit-outcomes.ts`). One failed owner then shows as one
  failure and N stalled units, not N stops.
- **Measure it.** Repeat the Genomics Studio run (119 guarded actions, the usual
  concurrency) with both releases. Record the units stopped by `claim_fingerprints`,
  the run's length, the owner's and `users.membership`'s level in the plan, and the
  turns per guarded unit. The Factory's run summary should also count the units
  `claim_fingerprints` stopped, so every later run shows whether F26 is back.
- **Run length.** Each guarded action waits for the owner, so the plan's critical path
  grows by the owner's depth, once, at the start of a first build. That is a real
  dependency. Today the run pays for it with stopped units instead.
