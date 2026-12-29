# Artifact trust — stamps (shared reference)

## Stamping

Two additive frontmatter blocks record two different things about a KB artifact.
Absence is honest: no block reads as "never endorsed" / "provenance unknown", stamps
accrue as artifacts are touched, nothing migrates. Author neither by hand — an LLM
writing a hash is not a trust primitive, so `.inspire/bin/trust.sh` owns all of it.

```yaml
---
endorsed:              # human-owned — the machine never writes, updates or removes it
  by: "@dario"         # resolved from git config user.email
  at: "2026-09-13T10:42:07+02:00"  # when they stamped, to the second
produced:              # machine-owned — overwritten wholesale on every write
  skill: domain        # the skill that performed the write
  skill_sha: 3f9c2a1   # composite hash of its deployed dir — THE staleness comparand
  refs_sha: 91b04e7    # composite hash of the deployed _references/ dir
  inspire: 0.5.0       # runtime version; a human label and retrieval key, never a trigger
  at: 2026-09-13
---
```

After every KB write you make, run `trust.sh stamp <file> --skill <name>` — a skill's
whole provenance duty, and what it writes replaces the block wholesale. Staleness is
**ecosystem divergence, never age**: no check reads a clock, the dates are for humans.
Even the one check that looks at time does not compare clocks — see `CHANGED SINCE
ENDORSED` below.

## Endorsement

`trust.sh endorse <file>`, run only after an explicit operator yes, is the only thing
that writes the human-owned block. It answers *who is the last human that put their name
on this?* — a name and a timestamp to the second, so every re-endorsement changes the
file and leaves a commit. Read it honestly: **a human put their name here at that point
in history; the content may have evolved since, and git history is the audit trail.**
Attestation, not content-pinning — but an edit since is no longer silent: the report
flags it, and re-endorsing (after an explicit yes) clears it. A skill may recognize an endorsement moment
and *propose* one — top-rung lifecycle promotions are the native place, those flows being
operator-confirmed ceremonies already — and the human decides. Consent is unenforceable
by machinery: nothing checks that anyone was asked, so the discipline lives in prose.

- Ask per artifact. "Endorse all 23?" is not a real vouch — one keystroke producing 23
  stamps a later reader trusts as if a human had read each one.
- **Disclosure:** before rewriting the body of a file carrying `endorsed:` — presence is
  the whole test — say so in-conversation: "this rewrites content @x endorsed on {date}".

## Scope

| Where | `endorsed` | `produced` |
|---|---|---|
| `01_spec/` artifacts, `design-system.md` included | yes | yes |
| Design-system `*.pattern.md`, `*.layout.md` and `*.component.md` entries | yes — an authored layout contract, not rebuilt output | yes |
| An `_index.md` hub at any path — a face's `_index.md` and the catalog's own `_index.md` files among them | no — rebuilt nav content, so endorsing it is drift by construction | yes |
| `00_bootstrap/project.md`, `stack.md` | yes | no — the operator interview generated them, not a skill run |
| `theme.md`, `*.template.md`, `README.md` | no | no |
| `06_spikes`, `98_lessons`, `99_tracker` | no | no — meta layers; lessons keep their own version stamping |

An ADR's decision `{slug}.adr.md` and its rationale `{slug}.adr.rationale.md` are two
artifacts: each carries its own blocks, and endorsing one says nothing about the other.

Exclusions go **by path and filename, never by frontmatter**: the live `design-system.md`
inherits `status: template` from the copy of `theme.md` that seeded it, so a frontmatter
predicate would excuse a project's real design system. Where a file has no frontmatter at
all — screens by design, most ADRs and features in practice — `stamp` creates the block.

**What `report` walks is narrower than the table**: every `*.md` under `01_spec/`
(`_migration/` excepted), plus `00_bootstrap/project.md` and `00_bootstrap/stack.md` by
name and nothing else from that layer. So a file elsewhere in `00_bootstrap` is neither
counted nor reported whatever it carries in frontmatter. The table says which blocks a
path may carry; it does not promise the report measures every path.

## Ownership

The typed extension decides the owning skill, never the directory. Short names, exactly
what `--skill` takes:

| File under `01_spec/` | Owner |
|---|---|
| `*.adr.md`, `*.adr.rationale.md` | adr |
| `*.module.md` | module |
| `*.feature.md`, `*.cases.md` | feature |
| `*.entity.md`, `*.action.md` | domain |
| `*.face.md`, `*.bundle.md` | face |
| `*.process.md` | process |
| `*.screen.md`, `*.pattern.md`, `*.layout.md`, `*.component.md`, `_index.md` | screens |
| `design-system.md` | bootstrap (its one artifact outside `00_bootstrap`) |

Hence: **a skill writing a type it does not own is misbehaviour — route the write to the
owner.**

## Report

`trust.sh report [--summary]` recomputes everything on every run — no ledger, nothing to
rebaseline; `trust.sh skill-sha <dir>` gives one directory's composite hash. Seven groups,
keyed by producer transition, since "23 artifacts under a different `inspire-feature`" is
one judgment and not 23:

| Group | What it means |
|---|---|
| `UNENDORSED` | no `endorsed:` block |
| `CHANGED SINCE ENDORSED` | the artifact changed after the commit that recorded its current endorsement — committed later in that commit's history, or edited in the working tree. Changes to the `endorsed:` and `produced:` blocks alone never count. Decided by history, not clocks, so a date-only `at` from before 0.15.0 works unchanged; outside a git repository the check is skipped |
| `STALE` | the stamped skill hash differs from the map owner's installed hash |
| `REFS-CHANGED` | the shared references moved — one KB-wide line |
| `PRE-PROVENANCE` | no `produced:` block; a shrinking cohort, never backfilled |
| `OWNER NOT INSTALLED` | the owning skill directory is absent, so provenance is unresolvable — never stale, deleting a skill being legitimate use |
| `MISROUTED` | the stamped skill is not the map owner |

The remedy for a stale artifact is its **owning skill**: invoke that skill's update or
review flow on the artifact. A genuinely misrouted artifact normally appears in both
`MISROUTED` and `STALE` — its `STALE` line compares against a map owner that never wrote
it, so it reflects the routing error rather than generator drift; read the two groups
together. `materialize.sh`'s writes during init and update are **not provenance
events**: an upgrade never stamps. The invariant is exactly *"nothing is stale without
the report saying so **when run**"*, which the pre-PR hook makes unconditional at the
review moment. All of this is signal; none of it gates.
