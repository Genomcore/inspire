# The bundle type pass

`/inspire-face type` gives each bundle its type and makes the `api` bundles a backend
needs. It is how a project written before bundle types reaches the current rule, and
it is safe to run again: a KB with nothing to fix ends the pass at once.

## Why a bundle has a type

A bundle's file is `{id}.{type}.bundle.md`. The type is one of:

| type | what the bundle is | what it gives the actions it lists |
|---|---|---|
| `api` | an API that other systems and the faces call | a route, a dispatch and a guard each |
| `cli` | a command-line tool | nothing per action; the bundle builds one command per action |
| `sdk` | a client library for the API | nothing per action |
| `library` | a package other code imports | nothing per action |

Only an action that an `api` bundle lists gets a route, dispatch and guard. Every other
action is **private**: it is built as a service method, and other actions and
processes call it. A start-up action, for example, is called by a process with a
start-up trigger and listed in no bundle. Every bundle, whatever its type, keeps its
one mount claim, `{bundle}/mount/every-action`.

A bundle has no default type. An untyped bundle is a `spec-identity` error, and the
INSPIRE Factory refuses a run while one exists. So does a project whose backend
renders binding claims (a `layer: backend` stack skill with `## Bindings`) with no
`api` bundle, since every action would be private.

## What the pass does

1. **Find the work.** Run `.inspire/bin/spec-identity.sh` and keep its bundle
   findings: untyped bundles, unknown types, ids that are type words, the missing
   `api` bundle, and `cli` bundle entries with no command or a whole module. Nothing
   to fix: say so and stop.
2. **Untyped bundles, one at a time.** For each one, show its `## Actions`, its
   `package` and the faces whose `bundles:` list it, then suggest a type with the
   reason (a package under `apps/` that the faces call reads as `api`; say when the
   evidence is thin). The operator chooses the type. The operator may also, before
   anything is written:
   - **group**: move modules or actions into another bundle, existing or new;
   - **rename**: choose another id. An id that is a type word (`api.bundle.md` read
     as id `api`) must change, because the type is read from the end of the name.
3. **The commands of a `cli` bundle.** For every bundle typed `cli` in step 2, and
   every `cli` bundle the findings name, expand a whole-module entry into one entry
   per action of the module, then ask the command of each action that has none,
   written as the operator types it, without arguments (`superuser invite`). The
   bundle's prose often says it already. A command is used once per bundle. An action
   with an `actor(…)` precondition cannot stay: a command runs with no caller, so the
   operator drops it from the bundle or drops the precondition
   ([`face-format.md`](face-format.md) § A `cli` bundle).
4. **No `api` bundle and a backend with bindings.** Suggest one `api` bundle per
   module that has actions, each listing its module whole. The operator may join
   modules into one bundle (N modules in one), drop a module whose actions are all
   private, and choose each id. Remind the operator that an action left out of every
   `api` bundle loses its route.
5. **Show the whole result as one batch** before the first write: every file
   renamed, created or changed, with its type and its actions, and the actions that
   are private after it. Then give the cost of the next Factory run, as counts with
   the ids under each:
   - the actions that **lose their route and are built**: a test in the project
     cites one of their `{action}/binding/` claims (search the source root for
     `@claim {action}/binding/`). Each one is built again, to remove its route,
     controller and HTTP tests;
   - the actions that lose their route and are not built yet: they cost nothing;
   - the actions that **gain a route** and are built: each one is built again, to add
     its route, dispatch and guard;
   - the bundles whose id changes: each one's mount claim is rebuilt;
   - the `cli` bundles that gain commands: the next run builds each command and its
     test.

   Nothing is written until the operator confirms the batch.
6. **Write.** Rename each file with `git mv` to `{id}.{type}.bundle.md`, set `id:` to
   the chosen id, and create the new bundles from
   [`../templates/bundle.template.md`](../templates/bundle.template.md). A changed
   bundle id is rewritten in every face's `bundles:` and in every `bundles:` field of
   a global ADR, feature or design-system entry, in the same change.
7. **Check.** Run `.inspire/bin/spec-identity.sh` and `.inspire/bin/face-exposure.sh`
   again, and fix what they report on the files the pass wrote. Stamp each written
   file as `add bundle` does.

## What changes for built code

Tell the operator before step 6, in one sentence per case that applies, next to the
counts of step 5:

- **An action that loses its route** (built, and now in no `api` bundle): the next
  Factory run removes its route, controller and HTTP tests, and keeps its service
  method.
- **An action that gains a route** (now in an `api` bundle, private before): the
  next run builds its route, dispatch and guard.
- **A bundle whose `## Actions` changed**: the actions that enter or leave an `api`
  bundle read as drifted until a run aligns them, and the bundle's mount claim is
  rebuilt.

Renaming a file or changing a bundle's id alone moves no action's claims. A new id renames the bundle's own mount claim, `{bundle}/mount/every-action`, which its next run rebuilds.
