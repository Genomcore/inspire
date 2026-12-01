---
name: inspire-config
description: "Write and check the project's .inspire/emanate.yml, the file that tells INSPIRE Factory its settings and which image, services, environment, setup and checks every unit runs with: derive a proposal from stack.md and its profiles, ask what they cannot answer, and validate it with the factory's own reader. Use when preparing a project for its first factory run, after a stack change, or when the factory refuses the file. Operator work only: never part of coding a unit."
argument-hint: "init|review"
user-invocable: true
---

# /inspire-config — The factory's project file

## Scope

**INSPIRE Factory** is the separate service that runs emanation for a project in
containers. It reads one file from the project, `.inspire/emanate.yml`, and stops
the run without it. This skill owns that file: it explains the format, proposes the
file from what the knowledge base already declares, asks for what it cannot
deduce, and validates the result.

**Owns:** `.inspire/emanate.yml`, its `factory` section included: the Factory's own
settings (`kb_root`, `spec_root`, `model`, `review_model`, `subagent_models`,
`concurrency`, `check_concurrency`, `max_tries`, `spec_strictness`, `spec_max_revisions`,
`spec_classifier_model`, `find`, `find_judge_model`, `base_branch`, `viewer_port`,
`sandbox`).

**Does NOT own:**

- The skills and files a `review` check names. The check points at them; it never
  writes them.
- `stack.md` and the profiles. They are the source this skill derives from; a gap
  in them goes to `/inspire-bootstrap stack`, never patched here.
- Starting services, or any container left running.
- The commit. The operator commits the file; the skill says where.

## Invocation

- `/inspire-config init` — derive, ask, validate, then write the file on
  approval. On an existing file it proposes a migration, never a rewrite
  ([`references/derive.md`](references/derive.md) § Updating an existing file). An
  `.inspire/emanate.json` is moved under `factory` and deleted
  ([`references/derive.md`](references/derive.md) § Migrating `emanate.json`).
- `/inspire-config review` — read-only: validate the file and
  list every warning from [`references/validate.md`](references/validate.md).
  Writes nothing.

## References

Read the reference before the step it covers. The table is an index, not the flow.

| Reference | What it holds |
|---|---|
| [`format.md`](references/format.md) | Every key, its rule and the factory's exact error; how the factory runs each key; the quoting rule; a worked example |
| [`derive.md`](references/derive.md) | The `init` flow: from `stack.md` and the profiles to each key, the questions, what is never deduced, an empty project, updating an existing file |
| [`validate.md`](references/validate.md) | The factory's reader, the checks it cannot make, the optional image probe, and the hand-over |

## The flow

1. **Preconditions.** A git repository; `<kb_root>/00_bootstrap/stack.md` exists;
   the profiles resolve. `ios` in `profiles` stops the skill: iOS needs macOS and
   the factory's sandbox is Linux.
2. **Read** `stack.md`, every `*.face.md` and `*.bundle.md` under
   `<kb_root>/01_spec/` (their `package` and `profiles`), and the resolved profiles.
3. **Inspect** the repository, read-only: lockfiles, `package.json` scripts, runner
   configs, test directories, the compose file, `.gitignore`, and
   `.inspire/emanate.json` when it exists.
4. **Propose** the whole draft before the first question. Each key carries one
   line saying where it came from: *derived from X*, or *proposed, confirm*.
5. **Ask** only what cannot be deduced, one question at a time, the default in
   brackets. "I don't know" is accepted and recorded as undecided.
6. **Validate** the draft with the factory's reader, then with the checks it
   cannot make. One error per round, since the reader stops at the first.
7. **Write** on approval, then tell the operator what to commit and on which
   branch.

## Rules

> **Output language.** Talk to the operator in the project's declared
> `output_language` (default English), per
> [`_references/output-language.md`](../_references/output-language.md). The
> file itself is machine-read: keys, `image.description`, phase and check names
> stay in English, since the factory quotes them inside English prompts.

> **Writing contract.** Operator-facing prose follows
> [`_references/writing-style.md`](../_references/writing-style.md).

> **Lesson capture.** At a natural pause, when the operator's feedback should
> change how this skill behaves, offer `/inspire-lesson note` — never auto-write
> a lesson. Protocol and ticket-vs-lesson routing:
> [`_references/lesson-capture.md`](../_references/lesson-capture.md).

1. **Never claim a validation that did not run.** Without the factory's reader,
   the verdict is *validation pending*, said in those words.
2. **Write only what the reader accepts today.** A key the factory does not yet
   read fails the whole run, so a key the operator remembers from a ticket
   (`tests`, `roots`) is never written until validation accepts it.
   A `review` check needs a factory with review checks (0.11.0 or later); an
   older reader refuses it, so validate before proposing one. The `factory` section
   needs a factory 0.13.0 or later: an older reader refuses it as an unknown key.
   `spec_strictness`, `spec_max_revisions` and `spec_classifier_model` need a
   factory 0.18.0 or later, for the same reason, `check_concurrency` 0.19.0 or later,
   a run check's `run_timeout` and `run_related_timeout` 0.24.0 or later, and
   `setup_timeout` 0.26.0 or later.
   The parallel e2e flags also wait for 0.19.0: an older factory caps each unit's CPUs,
   so the rule proposes them only on 0.19.0 or later. The version is `version` in
   `$INSPIRE_FACTORY_ROOT/orchestrator/package.json`, the checkout validation uses
   ([`validate.md`](references/validate.md)). With no checkout the version is unknown:
   propose neither, and say why.
   `run_related` is the exception: it is written by default, with no check of the
   factory's version. A factory that does not know it refuses the file when the run
   starts, before any unit, with `… has unknown key run_related`; the fix is to
   update the factory, not to drop the key.
   `report` is written by default too, on every Jest, Vitest and pytest test check,
   with its reporter flags ([`derive.md`](references/derive.md) § `report`): a run whose
   plan has units with claims does not start without one.
3. **Never write a secret.** `env` is committed, and every agent reads it in
   plain text. Test credentials only.
4. **Never invent an image.** An image is pulled at every run; a reference that
   cannot be pulled stops it. Propose, then have the operator confirm.
5. **Never start a service** and never leave a container behind. The optional
   image probe in [validate.md](references/validate.md) runs one throwaway container on an explicit yes.
6. **The operator commits.** A run reads `.inspire/emanate.yml` from its clone of
   `factory.base_branch`, so only the committed file counts: an uncommitted edit never
   reaches it. Only `base_branch` itself is read from the working tree, because the
   factory needs it before it clones. Say so every time the file is written, offer
   the commit command, and never run it unasked.
7. **No silent overwrite.** An existing file is changed through a shown diff and
   an approval, block by block or change by change.

## Related skills

- `/inspire-bootstrap stack` — owns `stack.md`, the source this skill reads.
- the stack skills — their `## Build & verify` and `## Test conventions`.
