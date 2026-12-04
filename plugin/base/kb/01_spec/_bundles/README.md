# `_bundles/` · how the product is exposed

A **bundle** is the unit of exposure: which actions are published together, and
by which package. One file per bundle, `{bundle}.{type}.bundle.md`, with the type
`api`, `cli`, `sdk` or `library` (here `platform.api.bundle.md`):

```markdown
---
id: platform
package: apps/api
profiles: [nestjs]
---

# Bundle: platform

## Actions

- [orders](../_modules/orders/orders.module.md) (whole module)
- [billing::invoice::close](../_modules/billing/_domain/invoice/invoice.close.action.md)
```

- **Which actions go into which bundle is a specification decision**, made from the
  use cases. One bundle per module is a reasonable start; INSPIRE does not decide it.
- **Only an action that an `api` bundle lists gets a route**, a dispatch and a
  guard. Every other action is private: a service method that other actions and
  processes call. A bundle has no default type, and a backend with `## Bindings`
  needs at least one `api` bundle; `/inspire-face type` sets both up.
- **Exposure stays on the action.** An action's route, dispatch and guard come from
  its own bindings; a bundle never redefines a route.
- **A bundle that only groups actions** is checked by one test: the bundle's
  application starts and exposes every action it lists. Adding an action changes
  that test and nothing else.
- **A `cli` bundle names a command for each action** after its link
  (`- [auth::user::invite_by_link](…) — superuser invite`), one action per entry. Its
  unit builds each command, which runs the action's service with no caller, so an
  action with an `actor(…)` precondition cannot be in it.
- **Any other bundle that produces its own artifact** (an SDK, a library, a backend
  for a frontend) has code of its own, and its file says what that code does.
- **No version in the specification.** The id is `platform`, never `platform@v1`. An
  id is never a type word.
- A face lists the bundles it uses (`bundles: [platform]` in `{face}.face.md`). A screen
  that depends on an action outside its face's bundles is a finding.

**Skill:** `inspire-face` (faces and bundles: add, type, retire, review).
