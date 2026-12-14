---
id: 0290-review-ignores-unread-layout-lines
title: "0290 — the review says nothing when a layout carries a header line nothing reads"
created: 2026-12-14
updated: 2026-12-14
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: S
importance: Mid
skills: [screens, workspace]
status: Open
blocked_by: []
related_to: [0290-layout-components-not-ordered]
---

## Origin

Vitacora Core, on INSPIRE 0.29.0, 2026-12-04. The face's `shell.layout.md` lists the
components it draws on a `**Components:**` line, as a pattern and a component do. A
layout's format has no such line, so the deriver never read it, and INSPIRE Factory built
the shell before its components (`0290-layout-components-not-ordered`, from finding #5 of
the early adopters' feedback log, reported by Rubén López). The review passed the shell,
and nothing told the author that the line had no effect until a Factory run failed.

## Description

### What happens today

- A layout's header lines are `**Purpose:**`, `**State:**` and `**Pattern:**`
  (`inspire-screens/templates/layout.template.md`). The deriver reads `**Pattern:**`
  (`deriveLayout`), and the review reads `**State:**` and `**Pattern:**`
  (`sdd_catalog_state` in `_lib.sh`, `screen-coherence.sh`, `screen-presentation.sh`).
- Any other `**Label:**` line in a layout is read by nothing. No rule in
  `.inspire/bin/` and no deriver refusal reports it, so it reads as a declaration and
  does nothing.
- An author copies such a line from a pattern, a component or a screen, where it means
  something. The format gives no sign that it means nothing in a layout.

### What this ticket asks for

- The review reports a header line in a `*.layout.md` that the layout format does not
  define, naming the file, the line and the header lines a layout does take, so the
  author moves the content or deletes the line.
- The set of header lines a layout takes is written once, in the layout format, and the
  review reads it from there.

### Open questions

- Warning or error? The line breaks nothing on its own; it only declares something that
  does not happen.
- Do patterns, components and screens need the same report? The same mistake is possible
  in each of them.

## Acceptance criteria

- [ ] A fixture layout with an undefined header line (`**Owner:** …`) gives one finding
      that names the file and the line.
- [ ] A fixture layout carrying only the header lines its format defines gives no finding.
- [ ] Adding a header line to the layout format makes the review accept it with no change
      to the rule.

## Notes

- `0290-layout-components-not-ordered` adds `**Components:**` to the layout format. Once
  it lands, that line is defined and this rule accepts it. The two tickets can ship in
  either order.
- No INSPIRE Factory work: the Factory reads layouts through the deriver.
