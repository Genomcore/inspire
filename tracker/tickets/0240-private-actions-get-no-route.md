---
id: 0240-private-actions-get-no-route
title: "0240 — an action that no bundle lists still gets a route, public when it has no actor"
created: 2026-11-30
updated: 2026-11-30
reporter: "@irene.gonzalez"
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

## Origin

The INSPIRE maintainers held a support session with a new operator on 2026-11-27. The
operator asked for actions that other actions and processes call, but that no API, client
or bundle exposes. The generated code gave such an action a public route.

**Decision:** an action that no bundle lists is private: other actions and processes call
it, and it gets no route. A bundle is a package (an API, a CLI, an SDK, a library), and only
a bundle that is an API makes routes. One action can be in several bundles, so the same
action can be called through an API bundle and a CLI bundle.

The decision was first recorded as an amendment to `B3-entry-points`, whose third
acceptance criterion it rewrote. It is split out here on 2026-11-30 so that it can ship
before the rest of that XL ticket: it needs no new artifact, and two teams meet it in their
runs today.

## Description

### Field evidence

- **Genomics Studio, finding I10** (https://claude.ai/artifact/G2pMLju5AQJUDbrBCHDgSC#I10).
  In run 9 (Factory 0.12.0, INSPIRE 0.14.0), `organisations::organisation::provision`
  creates the organisation and its owner at first start. Only the API's own startup calls
  it. It has no `actor(…)` head, so the Factory built it as a public route: anyone could
  create an organisation. The security review rejected the unit, and it is the one unit of
  179 the run left unbuilt. In run 19 (Factory 0.25.0, INSPIRE 0.23.0),
  `auth::account::provision` is a service that `users::user::create` and
  `organisations::organisation::provision` call, with no route. The team wrote that in its
  own copy of the NestJS skill. The Factory still derived its route, dispatch and guard
  claims, so the unit had to cite tests of a route that must not exist, and stopped.
- **INSPIRE Feedback Log, item 1** (INSPIRE 0.24.0, Factory 0.26.0, NestJS and
  PostgreSQL). An action that only a CLI bundle exposes as a command, or that the platform
  itself starts, also gets an HTTP endpoint, and the endpoint is public when the action has
  no `actor(…)` head.

### What happens today

- `inspire-code-nestjs/SKILL.md` § Bindings derives a route for every action from its id,
  and a public one when the action has no `actor(…)` precondition.
- `_references/derived-contract.md` § Binding claims derives the route, dispatch and guard
  claims for every action and does not consult a bundle.
- `adr-kb-structure` D6 R1 keeps exposure on the action.
- A bundle has `package`, `profiles` and `## Actions`, and no field that says whether it is
  an API. `inspire-adr` already allows one action in several bundles.

### What this ticket asks for

- Binding claims exist only for an action that at least one API bundle lists. An action in
  no API bundle gets a service method and no route, controller or guard. The claim ids
  stay `{action}/binding/route|dispatch|guard`, on the action.
- A bundle says whether it is an API.
- A start-up action, like `organisation::provision`, needs nothing new: a process with a
  start-up trigger calls it, and no bundle lists it.

### Open questions

- How does a bundle say it is an API and not a CLI: from its `profiles`, or from a new
  field?
- Does a KB with no bundle make every action private? If it does, an existing project with
  no bundles loses every route on its next run, so the answer needs a migration path.
- Should an API bundle be able to set the route of each action it lists, against
  `adr-kb-structure` D6 R1, which derives the route from the action's id?

## Acceptance criteria

- [ ] `_references/derived-contract.md` § Binding claims and the NestJS skill's
      `## Bindings` state that binding claims exist only for an action that at least one
      API bundle lists, and that an action in no API bundle gets a service method and no
      route, controller or guard.
- [ ] `adr-kb-structure` D6 R1 is amended to say that bundle membership decides whether
      the binding claims exist.
- [ ] The bundle format says how a bundle declares that it is an API, and `inspire-face`
      writes it.
- [ ] The open questions have written answers in this ticket's close note, the migration
      path for a KB with no bundles among them.

## Notes

- **Factory.** The Factory derives every action's binding claims without reading the
  bundles, and its unit task asks every action for a route, controller and guard. Its
  matching work is filed in the Factory's tracker and starts when this ticket ships.
- **`B3-entry-points`** keeps the entry-point artifact, its name and the caller kinds that
  bundles, `### Dispatches` and processes do not cover.
