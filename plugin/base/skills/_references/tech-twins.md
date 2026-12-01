# Technical content: twins and technical ADRs (shared reference)

The specification says what the product does, without naming the technology that does
it, so the technology can change without touching it. A `.tech` suffix marks technical
content, so one glob, `**/*.tech.*`, selects all of it (`inspire_kb/01_spec/README.md`,
§ Technical content).

## Functional or technical

What the content describes decides it, not who writes it. What the product does is
functional. The technology that does it, its settings and the algorithm around it are
technical: how a store uses its database, the library a screen renders a chart with,
the queue a process runs on.

A technology the context **imposes as a requirement** stays in the functional file: if
the models must run on PyTorch because the client's platform only runs PyTorch, that is
a requirement of the product, and the unit states it. Ask the operator when you cannot
tell; record the answer where the content goes, never both places.

## A twin

A unit's technical detail goes in its **twin**, `{name}.{kind}.tech.md`, in the unit's
directory and with the unit's stem: `order.entity.md` has `order.entity.tech.md`,
`invoice.scan.action.md` has `invoice.scan.action.tech.md`. An entity, action, bundle,
face, store, screen, process or catalog entry may have one: the units the Factory builds.
A module hub, a feature and an ADR have none; a `*.tech.md` beside one of them is an
error (`orphan-attachments`).

- Write it from [tech.template.md](templates/tech.template.md). Its one fixed part is
  the link to its unit, written once, at the top.
- It is an attachment of its unit, never a unit. It has no `id:`, no `lifecycle:` and no
  state; it takes its unit's id.
- The unit never links to its twin: tools find a twin by its name. A functional file
  that links to technical content would no longer be technology-agnostic.
- The skill that writes the unit writes and updates its twin, in the same step, and
  checks and stamps it as it does the unit, with the unit's skill: `trust.sh stamp
  <twin> --skill <the unit's skill>`.
- Renaming, moving or deleting a unit does the same to its twin. A twin left without its
  unit is an error (`orphan-attachments`).
- Write a twin only when there is technical content to hold. A unit with none has no
  twin, and an empty one says nothing.

## A technical ADR

A decision that chooses technology, such as the database, a third-party service or the
framework of a face, is a **technical ADR**: `{slug}.tech.adr.md`, with its rationale
`{slug}.tech.adr.rationale.md`. It is a full ADR, written by `/inspire-adr` from the same
templates. Its id is still `adr-{slug}`: `.tech.adr.md` is its extension. A decision
about what the product does stays a plain `{slug}.adr.md`.

## Names

`tech` is never a segment of an id or a unit's file name (`spec-identity`), so
`**/*.tech.*` selects only twins and technical ADRs.
