# Entity-datastore corpus

Copied unchanged from INSPIRE `plugin/base/bin/test/fixtures/entity-datastore/` at commit
`2526471a` (branch `docs/adr-entity-datastore`, Genomcore/inspire#127). Each case is a KB that
INSPIRE's `entity-datastore.sh` validator checks; `expect.json` is the validator's expectation.
`test/entity-datastore.test.ts` derives every entity in each case and holds the Factory's
`unit.datastore`, datastore claim and `DR-D3` refusals to the same cases. Refresh it from there,
never edit it here.

The three `embedded-*` cases come from INSPIRE's branch `feat/0190-entity-in-a-parent-row`
(ticket `0190-entity-in-a-parent-row`). `test/entity-embedding.test.ts` holds the Factory's
`unit.embedded_in`, embedded claim and `DR-D4` refusals to them.
