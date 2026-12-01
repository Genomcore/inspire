---
name: inspire-domain
description: "SDD object lifecycle for both action descriptors (inspire_kb/01_spec/_modules/{module}/_domain/{entity}/{entity}.{action}.action.md) and entity documents (inspire_kb/01_spec/_modules/{module}/_domain/{entity}/{entity}.entity.md). Interview-driven authoring → consolidation; after operator approval the agent reconciles the affected entity document's Fields + Touched by tables. Use for define, show, update, refactor, delete, promote, demote, review, source, graph subcommands."
argument-hint: "<subcommand> [<id>|<scope>] [args]"
user-invocable: true
---

# /inspire-domain — Domain (SDD object lifecycle)

Every file in the SDD layer is an **object**: either an **action descriptor** (`inspire_kb/01_spec/_modules/{module}/_domain/{entity}/{entity}.{action}.action.md`) or an **entity document** (`inspire_kb/01_spec/_modules/{module}/_domain/{entity}/{entity}.entity.md`). Both live in their module's `_domain/`, and the typed extension (`.action.md`, `.entity.md`) tells them apart. An action descriptor is a pure behavioral contract — what an action does, what it consumes and returns, which entities it touches, what invariants it upholds. An entity document is a design-discipline artefact — *why* the entity exists as a discrete object and *what motivates* its field shape. Neither is derived from the other; "object" is the umbrella term.

This skill owns the full lifecycle of both kinds — from first interview through promotion to stable. **Authoring is an interview, not a fill-in-the-blanks.** The single most important thing this skill does is run a socratic per-section walk; the on-disk format is secondary and lives in references.

## Conversational ownership

This skill **owns its conversational frame**. While inside any `/inspire-domain` subcommand:

- **Do NOT invoke `superpowers:brainstorming`** or any meta-skill that imposes its own dialogue shape. Authoring an SDD object is creative work, but it is **this skill's** creative work, and its protocol is the interview cadence below.
- **Do NOT present numbered decision trees or "must resolve before X" walls.** When you hit ambiguity (naming, type, effect), surface it as one focused question and let the operator drive.
- **Default to natural conversation.** Reach for `AskUserQuestion` (closed-set) only after dialogue has narrowed a choice to 2–4 mutually exclusive options — never as a first move.

This overrides any default "structured proposal" behavior the agent might reach for.

## Interview cadence

`define` and content-adding `update` are **interview-driven**. The cadence below is load-bearing — skipping it (jumping to a drafted structure after one question) is the exact drift this skill guards against.

**Step 0 — Authoring-contexts gate.** Before any design question, establish which context the interview runs in:

- **Fresh authoring** — the object doesn't exist yet. Walk every section.
- **Field-addition mid-flow** — an action introduced a field not yet in the entity doc. Interview *only* the entity's `## Rationale` (+ maybe a per-field H3) before the row lands.
- **Targeted revision** — `update` against named sections. Walk only those.

A bare `define <id>` is almost always fresh authoring; surface it explicitly so the walk is scoped right. Never skip this gate.

**Step 1 — Load the prompt catalogue.** Read [`references/interview-prompts-action.md`](references/interview-prompts-action.md) (action id) or [`references/interview-prompts-entity.md`](references/interview-prompts-entity.md) (entity id) *before* asking the first design question. These catalogues carry the categorical prompts + design-forcing probes per section.

**Step 2 — Ground, don't draft.** Read the feature row and any ADRs it references. Produce a short grounding digest so the operator sees your anchor. This is reading only — no structure proposal yet.

**Step 3 — Walk the sections, one question at a time.** Weave the operator's own language into each question:

- **Action**: Purpose → Inputs (+ per-input constraints) → Outputs → Entities (effect verb + field touches) → Preconditions → Behavior → Postconditions → `requires` → Errors.
- **Entity**: Purpose → Rationale → Invariants → Fields → per-field H3 (constraints, then rationale).

Capture each resolved section incrementally (see Conversation capture). Only after the operator confirms the whole shape do you run consolidation.

The full annotated example is in [`examples/define-interview.md`](examples/define-interview.md) — read it to feel the rhythm.

## Anti-patterns to avoid

- ❌ **Proposing a draft field-list / structure before walking the sections.** This is *the* drift. Walk Purpose → … one question at a time; do not emit a populated descriptor after a single probing question.
- ❌ **Discussing storage, runtime, boot mechanics, or exposure** (HTTP route, CLI command, MCP tool, workflow node, agent tool). These are not SDD-layer concerns — the descriptor is a pure contract; the action's bindings come from the stack skill's `## Bindings`, the bundles that publish it list it in their own files, and implementation lives in the code.

  A face or bundle name pushing into a domain file — "admin-console only", "this one is portal-side" — is almost always something missing elsewhere, and naming it in the descriptor buries it. Either an **actor or trust-boundary invariant** is missing: "only an administrator may suspend a tenant" is a claim about who may act, true wherever the action runs, so it belongs in Behavior/invariants — faces and bundles bind to actors downstream, not the reverse. Or a **module boundary** is missing: when half a module's actions want one face or bundle and half another, the module wants splitting (`/inspire-module`), not tagging. Which bundle exposes which modules or actions is the bundle's own file (`{bundle}.{type}.bundle.md`, owned by `/inspire-face`; see [`/inspire-adr`](../inspire-adr/SKILL.md#exposure-lives-in-bundles)); no domain file records it.
- ❌ **Skipping the Authoring-contexts gate** (Step 0). Establish fresh / field-addition / targeted-revision before any design question.
- ❌ "Before drafting, we need to resolve X, Y, Z." Operators experience this as a wall. Pick the one that blocks progress, ask about it, defer the others.
- ❌ "I see three options: (1) …, (2) …, (3) …". The brainstorming reflex. Unless the operator asked for options, don't enumerate.
- ❌ Restating the operator's request in your own taxonomy. If they said "the user create action," don't reframe it as "the auth subsystem's user-provisioning verb." Use their language.
- ❌ Long preambles before a question. Ask, then explain if asked back.

## Conversation capture

The interview produces files **incrementally as the dialogue unfolds**, not in a big-bang write at the end. The operator watches the objects grow turn by turn.

- **Incremental writes during the interview.** Once a section resolves in dialogue (`## Purpose` settled, an effect verb confirmed, a field row decided), write it immediately. No "draft staging buffer." Later turns may revise prior sections in place — that's expected.
- **Cross-document capture is the agent's responsibility.** When an action interview implies an entity change (operator: "add `last_login_at` to the user row"), update **both** files in the same flow — the action's `## Entities` table gets the touch row, the entity doc's `## Fields` table gets the field row plus the rationale prompt. Do **not** ask "should I also update the entity doc?" — co-evolution is the contract.
- **Hybrid reflection volume.** Default is **quiet**: just write; the operator sees the edit in the tool-call stream and pushes back if wrong. Switch to **loud** ("capturing `X` in `Y` — sound right?") only at genuine attribution ambiguity (an invariant that could belong to either of two entities, a field that could live on `auth::user` or `auth::session`).
- **Only resolved decisions land in files.** False starts, hypotheticals, "wait, actually no" pivots stay in conversation. Recognize when the operator has *settled* (verbal confirmation, "yes do that," moving on) and only then capture.
- **In-session revisions are in-place.** Operator can revise captured content anytime ("change that purpose sentence to …"). Edit the file directly; no separate "revise mode." Commits remain operator-only — the agent never `git add` / `git commit` as a side-effect of capture.

## Scope

This skill owns: **action descriptors**, **entity documents**, **consolidation** (rebuilding the entity doc's derived `## Fields` + `## Touched by` tables after a descriptor change), and the **subcommands** below.

This skill does NOT own: **feature authoring** (`/inspire-module` — back-sourcing to feature via links is required, but the feature is not modified here); **feature-level grouping + prioritization** (`/inspire-feature`); **exposure** (HTTP / CLI / MCP / workflow node / agent tool — the action's bindings come from the stack skill, and the bundles that publish it are `/inspire-face`'s); **implementation** (storage, runtime, SQL/TypeScript shapes).

## Invocation

```
/inspire-domain define   <id>              # author a new object (interview-driven)
/inspire-domain show     <id>              # render an existing descriptor with resolved cross-refs
/inspire-domain update   <id> [args]       # iterate on an existing descriptor (blocks on stable — demote first)
/inspire-domain refactor <id> [args]       # rename / split / merge actions
/inspire-domain delete   <id>              # remove an action (refuses if any other action requires it)
/inspire-domain promote  <id> {accepted|stable|superseded}
/inspire-domain demote   <id>              # lifecycle backwards (stable→accepted, accepted→draft)
/inspire-domain review   [<scope>]         # run quality_lib checks; show findings
/inspire-domain source   <id>              # show the back-source trail for every claim
/inspire-domain graph    [<scope>]         # print the action→action requires graph + supersession edges
```

`<id>` is `module::entity::action` (e.g. `auth::user::create`) for actions, or `module::entity` (e.g. `auth::user`) for entities. `<scope>` is `module` or `module::entity`.

Subcommands accept **natural-language continuations** — e.g. `/inspire-domain update auth::user::create add ERROR_QUOTA_EXCEEDED to errors` is parsed as "update `auth::user::create`, change: add `ERROR_QUOTA_EXCEEDED` to errors" and applied as a patch without re-asking for the id.

## Subcommands

Each subcommand's full flow lives at `references/subcommands/{name}.md`. **Before executing any subcommand, read its reference file** — the table below is an index, not the flow.

| Subcommand | What it does |
|---|---|
| [`define`](references/subcommands/define.md) | Author a new action or entity from scratch (interview-driven) |
| [`show`](references/subcommands/show.md) | Render an existing descriptor with cross-refs resolved (read-only) |
| [`update`](references/subcommands/update.md) | Iterate on an existing descriptor (blocks on stable) |
| [`refactor`](references/subcommands/refactor.md) | Rename / split / merge actions (walks consumers individually) |
| [`delete`](references/subcommands/delete.md) | Remove an action (refuses if dependents exist) |
| [`promote`](references/subcommands/promote.md) | Walk lifecycle forward (draft → accepted → stable / superseded) |
| [`demote`](references/subcommands/demote.md) | Walk lifecycle backwards (refuses with cascade preview) |
| [`review`](references/subcommands/review.md) | Read-only quality_lib check (the whole gate) |
| [`source`](references/subcommands/source.md) | Show the back-source trail for every claim (read-only) |
| [`graph`](references/subcommands/graph.md) | Print action→action requires graph + supersession edges (read-only) |

After any descriptor change, the agent reconciles the affected entity document — see [`references/consolidation.md`](references/consolidation.md).

## Object formats

On-disk shape specs (consult when authoring; they govern the file, not the cadence):

- Action descriptor → [`references/format-action.md`](references/format-action.md);
  copyable shape at [`templates/action.template.md`](templates/action.template.md)
- Entity document → [`references/format-entity.md`](references/format-entity.md);
  copyable shape at [`templates/entity.template.md`](templates/entity.template.md)
- Semantic types → [`references/type-mapping.md`](references/type-mapping.md) — the
  authority for the `Type` vocabulary and `Mapping` tokens used by both formats,
  and the project's own types in `00_bootstrap/semantic-types.md`.
- Keyed entries and machine-readable heads →
  [`_references/keyed-heads.md`](../_references/keyed-heads.md) — the authority for
  every keyed section in both formats (entity `## Invariants` and per-field
  `Constraints:` lines; action `## Preconditions`, `## Behavior`,
  `## Postconditions`, `## Errors` and per-input `Constraints:` lines): the entry
  grammar, the closed head vocabularies, the derived claim ids, which oracle
  asserts what, and the catalogue of old shapes a strict reader refuses.
- Externally populated entities use `population: external` — see [references/format-entity.md](references/format-entity.md).
- An entity outside the default database names it with `datastore:` when `stack.md` declares `datastores:` — see [references/format-entity.md](references/format-entity.md) § *Datastore*. Ask, never infer it.
- An entity whose rows live inside another entity's row, with no table of its own, names that entity with `embedded_in:` — see [references/format-entity.md](references/format-entity.md) § *Embedded entities*. Write it only when an ADR or the stack says so, and ask when they do not.

## Rules

> **Output language.** Write every artifact you produce in the project's declared
> `output_language` (default English) — see
> [`_references/output-language.md`](../_references/output-language.md). Applies
> whatever language the conversation is in, and independently of the product's own
> i18n; machine-read tokens (frontmatter keys/values, link paths, filenames)
> stay verbatim.

> **Writing contract.** Descriptor prose follows
> [`_references/writing-style.md`](../_references/writing-style.md). `## Purpose`,
> `## Rationale`, `## Behavior`, `## Preconditions` and `## Postconditions` are
> normative prose (R1–R6); the `## Inputs`,
> `## Outputs`, `## Entities` and `## Fields` tables are structured sections
> (R3, R4, R6). Prosaic back-sourcing is stated there as a principle; the per-section
> mechanics stay in [`references/format-action.md`](references/format-action.md).

> **Lesson capture.** At a natural pause, when the operator's feedback should
> change how this skill behaves, offer `/inspire-lesson note` — never auto-write
> a lesson. Protocol and ticket-vs-lesson routing:
> [`_references/lesson-capture.md`](../_references/lesson-capture.md).

1. **`review`, `show`, `source`, `graph` are read-only.** They report, resolve, and visualize — never write files.
2. **`define`, `update`, `refactor`, `delete`, `promote`, `demote` require operator approval** of each proposed change before writing. At `promote`, the
   skill may also propose endorsing the object; on an explicit yes, run
   `.inspire/bin/trust.sh endorse <file>`
   ([trust-stamps](../_references/trust-stamps.md#endorsement)).
3. **Back-sourcing is not optional.** Every claim in a body requires an inline prosaic link. The agent prompts for the source; it never invents a link. Enforced at `review` time.
4. **`delete` refuses dependents.** If any action lists the target in `requires:`, delete is blocked — resolve consumers first, or supersede.
5. **`update` refuses stable.** Modifying a stable object requires `demote` → `update` → `promote`. The regression is an explicit, traceable act.
6. **`demote` refuses with cascade preview.** Walking lifecycle backwards refuses if downstream consumers depend on the current state. No `--cascade` flag.
7. **Consolidation follows approval** and goes through show-then-approve. Operator-authored sections (Purpose / Rationale / Invariants / per-field H3) are preserved untouched.
8. **Consult the task tracker** at the start of multi-step subcommands (`define`, `refactor`, `delete`). Surface known items as `(tracked: TASK-{id})`. If a session surfaces friction worth capturing (operator pushback, recurring `AskUserQuestion` patterns, drift the skill didn't anticipate), offer the operator a **skill-feedback ticket** per the convention in `/inspire-task` (`epic: skill-feedback`, `skills: [domain]`).
9. **No bypassing error findings.** Hard findings from `review.sh` block promotion. The escape hatch is a manual edit outside the skill, accountable via git author.
10. **Features are upstream of specs; no escape hatch.** Every action descriptor must back-source to a feature. No feature home → `/inspire-feature create` first. `define` refuses descriptors with no feature link in `## Purpose`.
11. **A link requires its target.** Links follow [kb-links.md](../_references/kb-links.md). When a write links to an object that does not exist yet — an entity under `## Entities` or in a head, an action in `requires:` or in prose, an ADR — create the target in the same flow from its template and name it in the output: an entity or action from [`templates/`](templates/) at `lifecycle: draft`, in its module's `_domain/{entity}/`; an ADR from [`inspire-adr`'s template](../inspire-adr/templates/adr.template.md) at `**Status:** design`. A missing feature is rule 10's case: it is created through `/inspire-feature create`, which writes it from its template.
12. **Check and stamp every write.** After a descriptor or entity document is
    written, run `.inspire/bin/review.sh <file>` and fix what it reports on that
    file: every error, and every warning the operator does not choose to keep
    ([write-checks](../_references/write-checks.md)). Then run
    `.inspire/bin/trust.sh stamp <file> --skill domain`
    ([trust-stamps](../_references/trust-stamps.md#stamping)); rewriting one
    that carries `endorsed:` is disclosed to the operator first
    ([trust-stamps](../_references/trust-stamps.md#endorsement)).
13. **Technical detail goes in the unit's twin.** What names the technology that
    does the work (a model, a library, how the unit uses its database) goes in
    `{name}.{kind}.tech.md` beside the unit, never in the unit
    ([tech-twins](../_references/tech-twins.md)). Write or update the twin in
    the same step as its unit, check and stamp it with `--skill domain`, and
    rename, move or delete it with its unit.

## References

- [`references/interview-prompts-action.md`](references/interview-prompts-action.md) / [`references/interview-prompts-entity.md`](references/interview-prompts-entity.md) — socratic prompt catalogues (load at interview Step 1).
- [`references/format-action.md`](references/format-action.md) / [`references/format-entity.md`](references/format-entity.md) — on-disk format specs.
- [`references/consolidation.md`](references/consolidation.md) — the entity-document reconciliation step.
- [`references/subcommands/`](references/subcommands/) — full flow per subcommand.
- [`_references/keyed-heads.md`](../_references/keyed-heads.md) — the keyed-entry grammar, the closed head vocabularies, the derived claim ids, the oracle split and the old-shape refusal catalogue.
- [`_references/lifecycle-rules.md`](../_references/lifecycle-rules.md) — 4-state lifecycle, per-state gate table, regression + supersession rules.
- [`_references/findings-format.md`](../_references/findings-format.md) — shared finding rendering format used by `review`.
- [`examples/define-interview.md`](examples/define-interview.md) — annotated interview walkthrough.
- [`examples/canonical-action.md`](examples/canonical-action.md) / [`examples/canonical-action-meta.md`](examples/canonical-action-meta.md) / [`examples/canonical-entity.md`](examples/canonical-entity.md) / [`examples/orchestrator.md`](examples/orchestrator.md) — worked examples: a canonical action descriptor, its meta/dispatch variant, the entity document they touch, and a multi-entity orchestrator.

## Related skills

- `/inspire-module` — module-level review and scaffolding. Its `scan` subcommand surfaces features↔specs candidate-action gaps and hosts candidate-narrowing dialogue before chaining to `define`.
- `/inspire-feature` — feature-level grouping. Its `scan` subcommand surfaces feature↔action linkback gaps.
