---
id: 0290-layout-components-not-ordered
title: "0290 — a layout has no line for the components it draws, so INSPIRE Factory can build it before them"
created: 2026-12-14
updated: 2026-12-14
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: High
skills: [screens, code]
status: Open
blocked_by: []
related_to: [0290-review-ignores-unread-layout-lines]
---

## Origin

Vitacora Core, on INSPIRE 0.29.0 and INSPIRE Factory 0.30.0, branch
`code/invitation-registration-screen`, 2026-12-04. The face's `shell.layout.md` lists
the components it draws on a `**Components:**` line: logo, avatar and confirm-dialog.

- Run 3: the `shell` unit stopped. avatar, confirm-dialog and form-dialog were not built
  yet, and the claims check refused confirm-dialog: "confirm-dialog is neither the
  assigned unit, nor one of its members, nor a unit it requires". form-dialog is not on
  the shell's `**Components:**` line.
- Run 5 (base `da1b4a2a`): the run held `confirm-dialog`, whose spec had gained a `glyph`
  prop, but ran the shell before it. The shell found the old ConfirmDialog, with no
  `glyph`.

Rubén López reported it in the early adopters' feedback log as finding #5, a blocker.

## Description

### What happens today

- A layout's format has no line for the components it draws.
  `inspire-screens/templates/layout.template.md` defines `**Purpose:**`, `**State:**` and
  `**Pattern:**`.
- The deriver reads `**Pattern:**` alone in a layout (`deriveLayout` in
  `plugin/deriver-src/src/contracts/derive-layout.ts`). `derived-contract.md` § `requires`
  agrees: a layout requires the pattern on its `**Pattern:**` line, and nothing else.
- A pattern (`deriveCatalog`) and a component already turn their `**Components:**` line into
  `requires` edges, so INSPIRE Factory builds those components first. A component also has
  `**Deferred components:**` for a cycle.
- Catalog entries order only by an edge one of them declares (`derived-contract.md`, rule
  A17). A layout declares none to a component, so a component the layout draws can be built
  after it, or in another run.
- The shell draws components by design. `_design-system/layouts/README.md`: the shell holds
  "the sidebar, the bars, every persistent control", and it is the one layout that shows
  data and fires actions (`## LAY8: Bindings`). The template gives it `**Pattern:** —`, so
  there is no pattern to carry its components either. A pattern names the regions a screen
  fills, not the frame's own controls, and a pattern with no `## Regions` is refused
  (`DR-C3`).
- Vitacora's `**Components:**` line on the shell is what an author writes after seeing it on
  a pattern and a component. Nothing reads it, and nothing says so.

### What this ticket asks for

- A layout can declare the components it draws on a `**Components:**` line, as a pattern
  and a component do: the layout template, the layouts README and the `inspire-screens`
  skill say what it holds.
- The deriver turns each link on a layout's `**Components:**` line into a `requires` edge
  to that component with `ordering: true`, so INSPIRE Factory builds the components before
  the layout. `derived-contract.md` § `requires` and § `requires[].ordering` say so.
- A layout has no `**Deferred components:**` line. A component never requires a layout,
  so a layout and a component cannot form a cycle.
- The new edges stay out of every claim payload, as `derived-contract.md` already says of
  `requires`: a built shell that gains the line keeps its fingerprints and is not planned
  again for it.
- The deriver handles a link the line cannot resolve the way it does on a pattern's line.
- `.inspire/bin/deriver.js` is rebuilt from `plugin/deriver-src/`.

## Acceptance criteria

- [ ] The layout template and the layouts README define `**Components:**`.
- [ ] Deriving a layout whose `**Components:**` line names two components lists both in its
      `requires`, each with `ordering: true`; a layout without the line derives as before.
- [ ] A layout that gains a `**Components:**` line keeps the fingerprint of every claim it
      had.
- [ ] A deriver test covers a shell layout (`**Pattern:** —`) with `**Components:**`.
- [ ] `derived-contract.md` § `requires` lists a layout's `**Components:**` line.
- [ ] `.inspire/bin/deriver.js` matches a build of `plugin/deriver-src/`.

## Notes

- **INSPIRE Factory work.** The Factory runs the deriver INSPIRE ships, pinned by release
  and sha256, and refuses a project whose `.inspire/bin/deriver.js` is another file. The
  INSPIRE release that ships this ticket needs a Factory release that pins its deriver. The
  Factory's planner already orders a unit after every unit it `requires`, so it needs no
  other change.
- No update migration: the line is optional, and a layout without it derives as before. A
  project whose layouts already carry the line gets the order for the components it names
  with no edit. Vitacora Core's line names logo, avatar and confirm-dialog; if its shell
  also draws form-dialog, which run 3 found unbuilt, the line needs it too.
- Every screen already waits for `shell` (layouts README), so the shell's components join
  every screen's critical path.
- `0290-review-ignores-unread-layout-lines` covers why nothing told the author that the
  line was not read. It waits for this ticket: shipped first, it would report the very line
  this ticket makes work.
