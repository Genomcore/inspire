---
id: B6-stack-tech-and-scaffold
title: "B6 — the stack file carries no versions, and no project owns its scaffold"
created: 2026-11-30
updated: 2026-11-30
reporter: "@djessy.czaplicki"
closed_by: null
closed_at: null
epic: roadmap
size: L
importance: High
skills: [bootstrap, config]
status: Open
blocked_by: [B1-config-replaces-bootstrap]
related_to: [B6-tech-files, B6-migrate-tech]
---

## Origin

The INSPIRE maintainers held a design session on 2026-11-20 about where the scaffold and the
technical part of a specification live, and settled its details in a follow-up on 2026-11-30.
This ticket records one of its decisions. The session's working notes are not public, so this
ticket states everything needed to act on the decision.

The session agreed three goals: the functional specification stays technology-agnostic,
technical content cites functional content and never the reverse, and the technology can change
without touching functional content. A `.tech` suffix marks technical content
(`B6-tech-files`), and a project's technical layer is what the INSPIRE Factory needs to run.

**Decision:** `00_bootstrap/stack.md` becomes `00_bootstrap/stack.tech.md`, the single registry
of the project's stack. Its frontmatter keeps `profiles` and `source_root` and gains each
layer's technology and exact version. Its body says what each technology is for.
`/inspire-config` writes the default scaffold of the chosen stack into `00_bootstrap/scaffold/`.
From then on the project owns it, and a technical operator changes it there. The Factory does
not pick a default scaffold.

## Description

### What happens today

- `00_bootstrap/stack.md` holds `profiles`, `source_root` and, since the entity datastore ADR,
  `datastores` and `default_datastore` in its frontmatter. It records no versions. About 65
  files outside the tracker name it, among them `entity-datastore.sh`,
  `profile-gates-installed.sh`, `trust.sh`, `_lib.sh`, `materialize.sh`, the `0.13.0` hop and
  the update skill.
- `B1-config-replaces-bootstrap` retires `/inspire-bootstrap` for `/inspire-config` with one seed
  per stack, and moves `source_root`, `prototype_root` and `output_language` into
  `.inspire/config.json`, which wins when the two disagree.
- No KB holds a scaffold. The INSPIRE Factory builds one before the first unit, with templates or
  an agent, and is removing that step.

### What this ticket asks for

- The shipped skeleton has `00_bootstrap/stack.tech.md`, and every reader under `plugin/` reads
  that name.
- The stack's format reference documents the layers and their versions beside `profiles`, and
  each shipped seed fills them.
- `/inspire-config` writes each seed's default scaffold into `00_bootstrap/scaffold/`. Writing
  is additive: an existing scaffold is never replaced.
- Existing projects reach the new name through `B6-migrate-tech`; this ticket does not move
  anything in an existing KB.

### Open questions

- `B1-config-replaces-bootstrap` moves `source_root` to `.inspire/config.json`, and this
  decision keeps it in the stack's frontmatter. Which one owns it?
- What is a scaffold on disk: a file tree copied verbatim, or templates with placeholders?
- Once the Factory no longer builds a scaffold, who turns `00_bootstrap/scaffold/` into code in
  an empty source root: `/inspire-config`, or the Factory copying it with no agent?

## Acceptance criteria

- [ ] A new project gets `00_bootstrap/stack.tech.md`, and no file under `plugin/` reads
      `00_bootstrap/stack.md` except the migration and its warning.
- [ ] The stack's format reference documents each layer's technology and version, and every
      shipped seed fills them.
- [ ] `/inspire-config` writes the seed's default scaffold into `00_bootstrap/scaffold/` and
      never replaces an existing one; tests cover both.
- [ ] The open questions have written answers in this ticket's close note.

## Notes

- Blocked by `B1-config-replaces-bootstrap`, which rewrites the same files.
- **Factory work, filed in the Factory's tracker at the same time:** the Factory reads
  `stack.tech.md` and falls back to `stack.md`. It must be released before this ticket ships,
  so that a project on the new name still runs.
- Related to `B6-migrate-tech`, which renames `stack.md` in existing KBs.
