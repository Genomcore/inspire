# `01_spec` · the specification

Everything the product **is**: its decisions, its modules and their use cases and
domain, how it is exposed (bundles), the faces people use and their screens, the
processes that run with nobody behind them, and the design system. One directory
per concept, so reviewing a module or a face is one directory.

**No tool reads this layout.** Every validator, every skill and the INSPIRE Factory
find an artifact by its **typed extension**. A link names its target file by a
relative Markdown path, so moving a file rewrites the links to it; the target's id
comes from the file, never from the link text. The directories are for people.

```
01_spec/
├── _adr/                 ← global ADRs
├── _design-system/       ← design-system.md, its tokens, components/, layouts/, patterns/
├── _modules/{module}/    ← {module}.module.md, _adr/, _features/, _domain/{entity}/, _processes/
├── _bundles/             ← {bundle}.{type}.bundle.md
├── _faces/{face}/        ← {face}.face.md, {face}.store.md, {face}.tokens.json, _adr/, _screens/, _processes/
└── _processes/           ← global processes
```

A leading `_` on a directory means INSPIRE structure, so it never collides with a
name you chose: a project can have a module called `processes`. A module, face,
bundle, entity, action, process or screen id never starts with `_`.

## The four concepts

| Concept | What it is | Lives in |
|---|---|---|
| **Module** | A slice of the domain: its use cases, entities and actions | `_modules/{module}/` |
| **Bundle** | The unit of exposure: which actions are published together, by which package | `_bundles/` |
| **Face** | What a person uses: a set of screens with its own shell, store, package and tokens | `_faces/{face}/` |
| **Process** | Work that runs on a trigger (a schedule, an event, start-up), with nobody behind it | `_processes/`, or a module's or face's `_processes/` |

## Typed extensions

| Type | File | Id |
|---|---|---|
| Module hub | `{module}.module.md` | `{module}` |
| Feature (use case) | `{use-case}.feature.md` | `{use-case}` |
| Entity | `{entity}.entity.md` | `id:` (`{module}.{entity}`) |
| Action | `{entity}.{action}.action.md` | `id:` (`{module}::{entity}::{action}`) |
| ADR (decision) | `{slug}.adr.md` | `adr-{slug}` |
| ADR (rationale) | `{slug}.adr.rationale.md` | `adr-{slug}.rationale` |
| Bundle | `{bundle}.{type}.bundle.md` | `{bundle}` |
| Face | `{face}.face.md` | `{face}` |
| Store | `{face}.store.md` | `{face}` |
| Screen | `{slug}.screen.md` | `id:` (`{face}.{slug}`) |
| Process | `{process}.process.md` | `id:` (`{scope}.{process}`) |
| Component · layout · pattern | `{name}.component.md` · `.layout.md` · `.pattern.md` | `{name}` |
| Design system | `design-system.md` | — |
| Tokens | `{scope}.tokens.json` | — |
| Template | `{type}.template.md` | — (never a unit) |

The typed extension is never part of an id: `list.pattern.md` is the pattern
`list`. Where the frontmatter has `id:`, it wins.

## Technical content: `.tech`

The specification says what the product does, without naming the technology that
does it, so the technology can change without touching it. What the product does is
functional; the technology that does it is technical. A `.tech` suffix marks technical
content, so `**/*.tech.*` selects all of it:

| Form | File | Id |
|---|---|---|
| Twin | `{name}.{kind}.tech.md`, beside `{name}.{kind}.md` | its unit's |
| Technical ADR (decision) | `{slug}.tech.adr.md` | `adr-{slug}` |
| Technical ADR (rationale) | `{slug}.tech.adr.rationale.md` | `adr-{slug}.rationale` |

A **twin** holds the technical detail of the one unit beside it: the library, the
algorithm, how a store uses its database. An entity, action, bundle, face, store,
screen, process or catalog entry may have one; a module hub, a feature and an ADR
have none. It has no
id or lifecycle of its own, links once to its unit, and the unit does not link back.
The skill that writes the unit writes its twin. A **technical ADR** records a stack
choice. A technology the context imposes as a requirement, such as models that must
run on PyTorch, stays in a functional file. `tech` is never a segment of an id or a
unit's file name.

**A link to something that does not exist yet requires its file,** created from its
template in its type's first state: `lifecycle: draft` for an entity, an action, a
screen, a face, a store, a bundle or a process; `**State:** 🟡 Planned` for a feature;
`**Status:** design` for an ADR. A module hub has no state, so its file is enough. A
missing target then always means a broken link, never a concept nobody wrote down.
Links are written as `.claude/skills/_references/kb-links.md` says.

## `_migration/`

A project that came from the layered layout (`01_adr` … `05_screens`) has a
`_migration/` directory written by `/inspire:migrate`: the screen id map the
INSPIRE Factory reads (`id-map.json`), the plan it applied, and any file it could
not place. The only other writer is `/inspire-face`: splitting a face changes the ids
of the screens it moves, and each change is added to `id-map.json`.
