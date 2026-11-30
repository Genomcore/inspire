# Subcommand: refactor

Rename, split, or merge actions. Used when the action's identity changes, not just its content.

## Flow

1. Clarify the intent: rename (same action, new id), split (one action becomes two or more), or merge (two actions collapse to one).
2. **Walk consumers.** Read every descriptor in the SDD tree that lists this action in `requires:` or references it via link. Present the consumer list to the operator.
3. For each consumer, show the proposed diff and ask for explicit confirmation before applying. **No batch-update** — every consumer change is a separate operator decision.
4. On all confirmations: apply the rename / split / merge, update all confirmed consumers, delete or rename source files, run [consolidation](../consolidation.md).
5. **Tell the operator what built code needs.** If the action was already built (its tests cite its claims), INSPIRE Factory updates the code afterwards in a run with `--refactor`, which moves the code and tests to the new id instead of writing them again. It recognises a rename when tests cite more than half of the action's claims, with their current fingerprints, under an id the knowledge base no longer has; a claim's fingerprint never includes the unit's id, so a rename alone keeps it. Rename without changing the content of the claims in the same change, and change the claims in a separate one. Without `--refactor`, INSPIRE Factory builds the renamed action as a new one.

The operator must confirm each consumer change individually. There is no `--cascade` flag.
