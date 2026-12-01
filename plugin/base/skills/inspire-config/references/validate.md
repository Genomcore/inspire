# Config — validating the file
> Part of [inspire-config](../SKILL.md). Read when the entry's index routes here.

Validation has three layers. The factory's reader decides the format. This skill
then checks what the reader cannot see. The image probe, which needs Docker, is
optional. INSPIRE keeps no copy of the format's rules: a copy would drift from the
reader, and the run applies the reader's rules anyway.

## 1. The factory's reader

Locate the factory checkout through `INSPIRE_FACTORY_ROOT`; when it is unset, ask
the operator for the path, except when `/inspire:update` runs this review (its Step 9):
then never ask, and go on to *validation pending* below. Anyone who launches a factory run already has that
checkout and `bun`. Then run its project-file check on the draft, from the
project root:

```
bun --config="$INSPIRE_FACTORY_ROOT/orchestrator/bunfig.toml" --no-env-file \
  "$INSPIRE_FACTORY_ROOT/orchestrator/src/check-project.ts" .inspire/emanate.yml
```

| Exit | Meaning | Act |
|---|---|---|
| `0` | valid; the parsed config is printed as JSON | show the normalized roots and phases, then every entry of its `warnings`, word for word, as a warning |
| `2` | usage | this skill built the command; report it as an internal error |
| `3` | the file is missing | write it first |
| `4` | invalid; the reader's message is on stderr | fix that one error and run again |

The factory's `warnings` carry each risk with its fix; the factory owns them, so this skill
adds no rule of its own for what they cover. An older factory prints no `warnings` key:
show none and go on.

The reader stops at the first error, so loop one error per round until `0`. The
check also requires `image`, which the bare reader accepts absent and the runner
does not.

**No factory checkout, or no such command in it: say *validation pending*.**
Never present the file as valid on the strength of this skill's own reading.

## 2. What the reader cannot see

Run these after exit `0`. An error blocks the write; the operator may accept a
warning explicitly.

| Check | Severity | Why |
|---|---|---|
| a repeated key at any level | error | the parser keeps the last value silently. `yq '[.. \| select(tag == "!!map") \| (keys \| length) - (keys \| unique \| length)] \| max'` above 0 means one |
| an unquoted string value | error | a leading `&` or `!`, or a ` #`, changes the command without an error ([`format.md`](format.md) § Quoting) |
| `HOME`, `PATH`, `USER`, `DOCKER_*`, `LITELLM_*`, `ANTHROPIC_*` in `env` | error | they override the factory's own |
| `localhost` in an `env` URL | error | inside a unit the host is the service name |
| a `## Test infrastructure` row with no service | error, unless the operator accepts it as external (Q4) | every unit would start without it |
| a root that is `.`, a glob, or holds `node_modules`, `target`, `.venv`, `dist-newstyle` | error | silently uncited claims, or a scan of every dependency |
| `--watch`, `--watchAll`, `npm run dev`, a server in the foreground | error | it never ends: the unit hangs, or fails at its time limit |
| `sudo`, `apt-get`, `npm install -g` in `setup` or a check | error | no root, `--cap-drop ALL` |
| a secret-looking value in `env` | warning | committed, and shown to every agent |
| an `env` URL host that is not a service | warning | it will not resolve |
| a root that does not exist yet | warning | skipped silently; fine when the scaffold will create it |
| a multi-line `run` without `set -e`, a pipe without `set -o pipefail` | warning | a red check reads green |
| `vitest` without `run`; Jest or Vitest with no worker limit | warning | the first may wait; the second risks running out of memory |
| no `bash_timeout` | warning | OMP kills an agent's command after 300 s unless the agent passes a timeout of its own ([`derive.md`](derive.md) § `bash_timeout`) |
| a run check in phase `tests` without `run_timeout`, or with `run_related` and no `run_related_timeout`, on INSPIRE Factory 0.24.0 or later | warning | a test run that never ends holds its slot until someone stops the run, or for 1800 s on 0.26.0 or later ([`derive.md`](derive.md) § `run_timeout` and `run_related_timeout`) |
| a `run_timeout` below `run_related_timeout` on the same check | warning | the whole suite runs every related test and more: its limit is almost surely too short, and the release check fails at it |
| `run_timeout` or `run_related_timeout` on a Factory older than 0.24.0; `setup_timeout` on one older than 0.26.0; `timeout` on any | error | the reader refuses the file when the run starts, with `… has unknown key <k>` |
| a Vitest e2e check whose config sets `fileParallelism: false`, with no `--fileParallelism`, while its test code gives each file its own database (`CREATE DATABASE … TEMPLATE` in a `beforeAll`), on INSPIRE Factory 0.19.0 or later | warning | its files run one at a time; four at once ran a 279-file suite in 120 s instead of 425 s ([`derive.md`](derive.md) § Run checks). No warning when the database is shared or cannot be found |
| a Jest or Vitest `run_related` without `--passWithNoTests` | error | a unit that changes only files no test relates to, such as another package's, fails the check |
| `{files}` or `{tests}` inside quotes in `run_related` | error | the factory already shell-quotes each path; quoted again, the paths reach the runner as one argument |
| a Jest or Vitest e2e check whose `run_related` uses `{files}` | warning | an e2e test seldom imports the file a unit changed, so it does not run in the unit and its citations do not count; use `{tests}` ([`derive.md`](derive.md) § `run_related`) |
| a `run_related` whose runner or flags differ from its `run` beyond the narrowing | warning | the units and the release check would run different suites |
| a `review` phase after a `tests` phase | warning | a change the review rejects costs a full test run before its repair |
| `npm run <x>` with no script `<x>`; `npx --no-install <bin>` with `<bin>` not a dependency | warning | the command fails in every unit |
| an image tag ending `-slim` or `-alpine`, or `latest` | warning | no `git`, musl, or a toolchain that moves between runs |
| `uv sync --frozen` | warning | propose `--locked` |
| a review check whose name repeats another review check's | error | the runner stops before the release |
| a review `skills` name with no `.claude/skills/<name>/SKILL.md` committed, and not a factory skill | error | the runner stops before the release |
| a review `read` file not committed, or a `#Section` with no `## <Section>` heading in it (in no profile, for `{profiles}`) | error | the runner stops before the release |
| a review check without `focus` | warning | the reviewer judges every rule it was given |
| a `factory.model`, `review_model`, `subagent_models`, `spec_classifier_model` or `find_judge_model` name that is not the exact name OMP resolves | not detectable here | the reader accepts the shape; the run stops when it creates the first agent (`<model> is not an exact model name: OMP would run <provider>/<id> instead`). Copy a name the operator has already run |
| a Jest, Vitest or pytest check in phase `tests` without `report` | error | a run whose plan has units with claims does not start ([`derive.md`](derive.md) § `report`) |
| a `report` that `run` or `run_related` does not write: no reporter flags, or an output file other than `report` once the command's `cd` is applied | error | the check fails on every run: the factory finds no report |
| a pytest check with `report` and no `pytest-json-report` among the development dependencies | error | pytest refuses `--json-report` and the check fails in every unit |
| a `report` that `.gitignore` does not cover | warning | the factory keeps it out of its commits, but a local run leaves it in the working tree |
| `.inspire/emanate.json` still on disk | error | the factory refuses the project until its keys move under `factory` ([`derive.md`](derive.md) § Migrating `emanate.json`) |

## 3. The image probe (optional)

Only with Docker present and an explicit yes from the operator. Without it, write
the file and report the image as *not probed*. The probe mirrors the factory's own:

```
docker pull "$IMAGE"
docker run --rm --user 1000:1000 -e HOME=/tmp --cap-drop ALL \
  --security-opt no-new-privileges --workdir / --entrypoint bash "$IMAGE" \
  -c 'command -v git && ldd --version && node --version && npm --version'
```

Replace the tools in the last line with the ones `setup` and the checks call
(`uv`, `cargo clippy`, `cabal`). A failed pull means the run will fail the same
way. `1000:1000` is the factory's default orchestrator user.

Never start a service to try its healthcheck: services are the factory's, started
fresh for each unit. A wrong healthcheck surfaces in the run's first 60 seconds,
and its message names it.

## 4. Hand over

A run reads `.inspire/emanate.yml` from its clone of `factory.base_branch` (`main`
when the key is absent), so the file must be **committed on that branch** before the
run: an uncommitted edit does not reach it. Only `base_branch` is read from the
working tree, because the factory needs it to choose the branch to clone. A missing
file stops the run with
`.inspire/emanate.yml is missing: commit the project configuration (see emanate.example.yml)`.

The operator commits; offer the command, never run it unasked. Then close with:

- a table of key → origin (derived, proposed, answered);
- the phase rules from [`format.md`](format.md) § How the factory runs the phases;
- that agents cannot fix the file mid-run, so a wrong value costs every unit;
- that only the worktree persists between containers, so caches under `HOME` are
  lost;
- whatever is still undecided, and *validation pending* if layer 1 did not run.
