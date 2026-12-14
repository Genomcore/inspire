# Production-code standards beyond the lint gates

Two conventions the toolchain cannot fully enforce, referenced from
`## Forbidden patterns` in [`SKILL.md`](../SKILL.md). The universal authoring rules
(never silence the toolchain, never swallow errors, no anonymous TODOs, no
commented-out code) apply too and are not repeated here.

## Audit every domain mutation

The requirement is not optional: **a backend must be observable — every action a
caller or a process triggers that writes leaves a trace.** An action that happened and
shows up nowhere is undebuggable and unauditable.

Operational logging (`this.logger.error/warn/log`) and **audit logging are a
different concern**: the audit emitter writes one structured event per action to the
audit sink, for traceability.

**The default sink**, used when `stack.md` § Conventions names no other: `AuditLogger`,
an injectable in `src/common/audit/`, exported by `AuditModule`. Its one method,
`emit(event: string, payload: { id: string; fields: string[] }): void`, writes one
JSON line through Nest's `Logger` with the context `audit`: `{ event, id, fields }`.
The scaffold builds it once per package, or the operator after `/inspire:update`; a
unit never builds or changes it, and a unit that finds it missing reports that
instead of writing one.

**Rule:** every action that writes emits one audit event from its **service
(application) layer**, on **success**:

- **Event name** — the action id (`samples::sample::edit`).
- **Payload** — `id`, the id of the entity the action id names, and `fields`, the
  names of the fields the action wrote (`[]` for a delete). **Never a value**: no
  personal data, no secret, no hash. An action that writes several rows of its entity emits
  one event per row.
- **When** — after the write succeeds, in the same service method; after the commit
  when the action opens a transaction. If the write throws, the action did not happen
  — emit nothing.
- **Audit the failed attempt too only when the attempt itself is the fact of
  record** — e.g. sending an email/notification: emit on delivery and on failure
  under the same event name, so the intent stays traceable. This is the exception,
  not the rule.
- **Layer:** the service of the action — never the controller or the repository. (A
  guard may emit one for a security-relevant rejection, e.g. a failed signature
  check.)
- **A KB entity that records changes is domain data, not this sink.** A table such as
  a `status_change` trail is written because its spec says so, and the audit event is
  emitted besides it — unless `stack.md` § Conventions names that entity as the sink.

This is independent of error handling: a write can emit both an operational error log
and an audit event in the same flow. The test-side half — the audit event asserted in
the service's unit spec, operational logging never asserted — is in
[`testing.md`](testing.md).

Changing the emitted shape of an audit event already in production is a **consumer
migration, not a refactor**: whatever reads the audit sink (dashboards, alerts, saved
searches) breaks silently on a field-path change. Identify the consumers first, and
update them in the same change — or leave the event alone.

## Encode the invariant in the type when you can — keep the runtime check regardless

Some invariants live **entirely in the type system**. Null-safety is the main one:
with `strictNullChecks`, a `string` parameter simply cannot be null, and
`NonNullable<T>` needs no runtime check because `null`/`undefined` are part of the
*type*. (Never recover non-null-ness with the forbidden `!` operator; narrow with
`if (x)`, `??`, or a type guard, or take `NonNullable<T>` in the signature.)

Constraints TypeScript has no built-in for — non-empty, positive, finite — can still
be modeled so literal misuse fails at compile time:

```typescript
type NonEmptyArray<T> = [T, ...T[]];

// `[]` no longer compiles
async removeLineItems({ orderId, skus }: { orderId: string; skus: NonEmptyArray<string> }): Promise<void>
```

**The catch — and why the runtime check still lives in the service:** the type only
protects values whose shape TypeScript can *prove*. A literal `['a', 'b']` satisfies
`NonEmptyArray<string>`; a `string[]` coming from JSON, a request body, or a DB row
does **not** — and the consumer is forced either to cast
(`as NonEmptyArray<string>`, which **defeats** the guarantee) or to validate. So the
two techniques are complementary:

```typescript
// runtime proof → narrows the variable so it satisfies the typed signature
function assertNonEmpty<T>(items: T[], context: string): asserts items is NonEmptyArray<T> {
  if (items.length === 0) {
    throw new Error(`${context}: items must not be empty`);
  }
}

async removeLineItems({ orderId, skus }: { orderId: string; skus: string[] }): Promise<void> {
  assertNonEmpty(skus, 'removeLineItems'); // skus is now NonEmptyArray<string>
  await this.orderRepository.removeLineItems({ orderId, skus });
}
```

Rule of thumb: **type the invariant to catch literal misuse at compile time, but keep
the runtime assertion in the service**, because external data is the realistic input
and TypeScript cannot prove it. Never reach for `as NonEmptyArray<…>` to silence the
type — that is the `as`-cast escape hatch the profile's lint rules refuse; validate
instead. Where the check lives follows the profile's layering rule: the DTO when
there is a controller, the service when there is not, never the repository.
