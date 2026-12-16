# Production-code standards beyond the lint gates

Conventions the toolchain cannot fully enforce, referenced from `## Forbidden patterns`
in [`SKILL.md`](../SKILL.md).

The sections between `base:start` and `base:end` markers are the development team's
NestJS coding rules, imported by `plugin/scripts/import-base.sh` and never edited by
hand. Text outside the markers is INSPIRE's own, and so is [`SKILL.md`](../SKILL.md): where
either differs from an imported section, INSPIRE's text wins.

<!-- base:start nestjs/coding-standards/SKILL.md#Never silence the toolchain sha256:3962de16525bc23a531877da332bb628923477aea39493e121acd47404bdac6c -->
## Never silence the toolchain

Fix the root cause; do not gag the messenger.

Forbidden:

- `eslint-disable`, `eslint-disable-next-line`, `eslint-disable-line`
- `@ts-ignore`, `@ts-expect-error`, `@ts-nocheck`
- `as any`
- `as unknown as X` casts used to bypass a real type error
- **Non-null assertion `!`** (e.g. `user!.email`, `getValue()!`, `array[0]!`). It is a cast in disguise — it disables strict null checks at the call site and crashes at runtime when the assumption is wrong. Narrow with `if (value)`, `??`, or a type guard instead.
- `// prettier-ignore` to hide formatting decisions

If ESLint or tsc reports an error or warning, treat it as a real defect: change the code, the type, or the design until the toolchain is happy. The only acceptable use is a documented, time-boxed escape hatch approved in code review — never as a default move.

```ts
// Wrong — silences the symptom
// eslint-disable-next-line @typescript-eslint/no-explicit-any
const payload = response.data as any;

// Wrong — non-null assertion hides the real case
const email = user!.email;

// Right — model the type
interface CreateUserResponse { id: string; email: string }
const payload: CreateUserResponse = response.data;

// Right — narrow explicitly
if (!user) {
  throw new Error('User not found');
}
const email = user.email;
```
<!-- base:end -->

**In INSPIRE:** the linter, not a review, decides which escape hatches are allowed
([`quality-gates.md`](quality-gates.md) § Escape hatches): `@ts-expect-error` and a disable
directive are allowed when they name their rules and say why; `@ts-ignore`, `as any`, `x!`
and `as unknown as` never are. The toolchain is oxlint and tsc. Where this section and the
gates differ, the gates win.

<!-- base:start nestjs/coding-standards/SKILL.md#Never swallow errors silently sha256:adf0d042daaa7d759bf01c5ce6cee03946b34b7b093ed0a8c62640f0e1b61016 -->
## Never swallow errors silently

A `try`/`catch` MUST do at least one of these in the `catch`:

- Re-throw — original or wrapped: `throw new Error('context', { cause: error });`
- Handle the error meaningfully (fallback value, compensating action, …).
- Log it via `this.logger.error(...)` when "do nothing" is the conscious choice.

Bare `catch {}` blocks, `catch (error) {}` with no body, or `// swallow` comments are forbidden — they make incidents undebuggable.

```ts
// Wrong — silent swallow during rollback
try {
  await this.conversationRepository.deleteOneById({ projectId, id });
} catch {
  // swallow — original error wins
}

// Right — log and continue
try {
  await this.conversationRepository.deleteOneById({ projectId, id });
} catch (error) {
  this.logger.error('Failed to rollback conversation delete', {
    projectId,
    id,
    message: error instanceof Error ? error.message : String(error),
  });
}
```
<!-- base:end -->

## Audit every meaningful domain mutation

The requirement is not optional and does not depend on the mechanism: **a backend
must be observable — every meaningful action a caller can trigger leaves a trace in
the logs.** An action that happened and shows up nowhere is undebuggable and
unauditable. Which emitter realizes this is the project's choice; the shape below is
this profile's.

Operational logging (`this.logger.error/warn/log`) and **audit logging are a
different concern**: the audit emitter writes a *typed* event to the project's audit
sink for traceability.

**Rule:** every meaningful domain mutation (create, update, delete) emits a typed
audit event in the **service (application) layer**, on **success**:

- **Success only, by default.** If the write throws, the action did not happen — do
  not emit a success audit for it.
- **Audit the failed attempt too only when the attempt itself is the fact of
  record** — e.g. sending an email/notification: emit success on delivery and error
  on failure under the same event name, so the intent stays traceable. This is the
  exception, not the rule.
- **Meaningful mutations only.** Derived/bookkeeping writes (updating a cache field
  like `lastMessageAt`) and incidental find-or-create side writes are deliberately
  NOT audited. Audit domain-meaningful events, not every DB round-trip.
- **Layer:** the service that owns the mutation — never the controller or the
  repository. (A guard may emit one for a security-relevant rejection, e.g. a failed
  signature check.)
- **Shape:** a stable UPPERCASE event name plus a payload keyed by the domain entity,
  type-checked against a per-API payload union so a new event extends the type.
- **Wrapping:** inline the call for a single event; extract a small private
  `log<Event>()` helper when the emit is conditional, reused, or the method produces
  several outcomes.

This is independent of error handling: a write can emit both an operational error log
and an audit event in the same flow. The test-side half — audit events asserted in
every write test, operational logging never asserted — is in
[`testing.md`](testing.md).

Changing the emitted shape of an audit event already in production is a **consumer
migration, not a refactor**: whatever reads the audit sink (dashboards, alerts, saved
searches) breaks silently on a field-path change. Identify the consumers first, and
update them in the same change — or leave the event alone.

<!-- base:start nestjs/coding-standards/SKILL.md#Comments — name it, don't narrate it sha256:b34852540559fa074951c17b818d92ad11178eb8e3992a00c334208404003358 -->
## Comments — name it, don't narrate it

Production TypeScript ships **no narrative comments**. This is the most repeated correction in our
backend reviews, by a wide margin. Readability is bought with names and extraction, never with prose
beside the code.

Delete on sight:

- **Restatements** — a comment that says what the next line already says.
- **Decorator and type echoes** — a comment on an enum, a DTO field, an entity column or a constant
  that repeats what the code states. `type: 'enum'` already says it is an enum, `array: true`
  already says it is an array, and a domain-layer enum does not need a paragraph explaining the
  domain.
- **Section banners** — `// ---------- Eligibility ----------`. A file that needs signposting needs
  splitting.
- **File-header blocks** explaining what the module is for. Its name and its folder already say it.
- **Step narration** inside a method — `// 1. fetch the record`, `// then map it`. Extract the steps
  into named private methods instead; the method names are the narration.

```ts
// Wrong
// Get all the templates for the project
async listTemplates({ projectId }: { projectId: number }): Promise<Template[]> {

// Right — `listTemplates` is clear enough
async listTemplates({ projectId }: { projectId: number }): Promise<Template[]> {
```

What survives review:

- A comment that records **a fact the code cannot express** — an upstream field you must match
  because the provider misspelled it, a workaround with its ticket reference. Even then, prefer a
  named constant: `UPSTREAM_MISSPELLED_STATUS` carries the fact without a comment.
- **One or two lines of JSDoc** on a constant or helper whose *domain* meaning is not obvious from
  its name. Two lines, not a paragraph.

Outside TypeScript the balance changes: **Helm YAML and SQL migrations do take comments**, because
there the reason behind a value is genuinely not derivable from the value.

In tests the only comments are the bare `// Given` / `// When` / `// Then` markers — see the
[`testing.md`](testing.md).
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#Never commit commented-out code sha256:b4e1cad58f8a508486f75783a911712fd95aebcf74d0583b3f132ffc10bad21c -->
## Never commit commented-out code

Delete it. Git history is the archive. Commented-out blocks rot, mislead readers, and survive renames invisibly. The same applies to `/* … */` blocks containing old logic.

Exception: a single short comment explaining *why* a block was removed, when the reasoning is non-obvious and not captured in the commit message.
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#Never leave anonymous TODOs sha256:4e7ab0a458d18b40def5487503176ba4573461d4a9fa2c5738134267cb313dc9 -->
## Never leave anonymous TODOs

A bare `// TODO` or `// FIXME` is forbidden. Every deferred item must include:

- An owner (`@username` or initials) **and**
- A ticket reference (Jira/GitHub issue) **or** a concrete trigger that closes the loop

```ts
// Wrong
// TODO: handle pagination

// Right
// TODO(@ruben, GC-1234): replace with cursor pagination once batch endpoint ships
// FIXME(@ruben): remove after auth-v2 rollout (target 2026-Q3)
```

If you cannot name an owner or a trigger, the work is not deferred — it is forgotten. Do it now or open a ticket before writing the TODO.
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#Validate input in the service, never in the repository sha256:b1ecacfb1334c3febd1e73fcaff11d51a04e72e1d718dbd65e29fbf9af338244 -->
## Validate input in the service, never in the repository

Argument validation belongs at the layer that owns the boundary:

- **With a controller** → validate in the **DTO** (`class-validator` + `@ApiProperty`).
- **Without a controller** (shared libraries, internal services, Kafka consumers, anything with no DTO layer) → validate in the **service** (application layer).
- **Repositories never validate input.** They are pure data access and must assume arguments are already valid. Putting range/non-empty/finite/format checks in a repository couples data access to domain rules and hides the validation from the layer that callers actually use.

```ts
// Wrong — guard lives in the repository
class OrderRepository {
  async removeLineItems({ orderId, skus }: { orderId: string; skus: string[] }): Promise<void> {
    if (skus.length === 0) throw new Error('skus must not be empty'); // ❌ data layer validating
    await this.orderModel.updateOne({ _id: orderId }, { $pull: { lineItems: { sku: { $in: skus } } } });
  }
}

// Right — service validates, repository assumes valid input
class OrderService {
  async removeLineItems({ orderId, skus }: { orderId: string; skus: string[] }): Promise<void> {
    this.assertNonEmpty(skus, { context: 'removeLineItems' }); // ✅ application layer owns the rule
    await this.orderRepository.removeLineItems({ orderId, skus });
  }
}
```
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#Validate input in the service, never in the repository/Encode the invariant in the type when you can sha256:3c84509accf2a736c2264b0122812acff2a6608e975d50f7ff0a2a1c490b6188 -->
### Encode the invariant in the type when you can

Some invariants live **entirely in the type system** — TypeScript proves them with zero runtime cost because the constraint is part of the type itself. Null-safety is the main one:

```ts
// Built-in: removes null AND undefined from a type
type A = NonNullable<string | null | undefined>; // => string

// With strictNullChecks on (required by our tsconfig), null/undefined are
// not assignable unless you opt in — so a `string` param simply cannot be null:
function getKey({ key }: { key: string }): string { /* key is guaranteed non-null at compile time */ }
```

`NonNullable<T>` needs **no runtime check** because `null`/`undefined` are part of the *type* — TS can exclude them. (Never recover non-null-ness with the `!` operator; that is the forbidden non-null assertion above. Narrow with `if (x)`, `??`, or a type guard, or take `NonNullable<T>` in the signature.)

Contrast this with constraints TypeScript has **no built-in for** — `NonEmpty<>`, `NotEmptyArray<>`, `Positive<>`, `Finite<>` etc. You can still model some of them (e.g. a non-empty array as a tuple with at least one element) so that obvious misuse fails at **compile time**, but — as the catch below explains — they cannot be proven for runtime data the way `NonNullable` can:

```ts
type NonEmptyArray<T> = [T, ...T[]];

// `[]` no longer compiles
async removeLineItems({ orderId, skus }: { orderId: string; skus: NonEmptyArray<string> }): Promise<void>
```

**The catch — and why the runtime check still lives in the service:** the type only protects values whose shape TypeScript can *prove*. A literal `['a', 'b']` satisfies `NonEmptyArray<string>`; a `string[]` coming from JSON, a request body, or a DB row does **not** — and the consumer will either be forced to cast (`as NonEmptyArray<string>`, which **defeats** the guarantee) or to validate.

So the two techniques are **complementary, not alternatives**:

```ts
type NonEmptyArray<T> = [T, ...T[]];

// runtime proof → narrows the variable so it satisfies the typed signature
function assertNonEmpty<T>(items: T[], { context }: { context: string }): asserts items is NonEmptyArray<T> {
  if (items.length === 0) {
    throw new Error(`${context}: skus must not be empty`);
  }
}

async removeLineItems({ orderId, skus }: { orderId: string; skus: string[] }): Promise<void> {
  assertNonEmpty(skus, { context: 'removeLineItems' }); // skus is now NonEmptyArray<string>
  await this.orderRepository.removeLineItems({ orderId, skus });
}
```

Rule of thumb: **type the invariant to catch literal misuse at compile time, but keep the runtime assertion in the service** because external data is the realistic input and TypeScript cannot prove it. Never reach for `as NonEmptyArray<…>` to silence the type — that is the `as`-cast escape hatch this skill already forbids; validate instead.
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#A method takes a single parameter, never a positional list sha256:b40db205d7d0140f746e560bf0eac41916dc10db29d26f50516984230f12bd4c -->
## A method takes a single parameter, never a positional list

A method that takes input — public or private, and likewise an arrow-const helper — takes exactly
**one** parameter. A new input never becomes a second parameter, so a call keeps its shape and
every call names what it passes.

- [ ] A single primitive input is still wrapped: `findById({ id })`, not `findById(id)`
- [ ] A domain value that is the **only** input is the parameter itself, unwrapped:
      `create(conversation)`, `count(filter)`, `resolve(axis)`. Domain value means a domain object
      type or a domain enum (`domain/`), or the persistence model that `toDomain()` maps from. A
      primitive alias such as `type ConversationId = string` is not one
- [ ] When a second input joins a domain value, the signature becomes an args object with the
      domain value as one field: `create({ conversation, requester })`. Never a second positional
      parameter, and never a field added to the domain type, because everything in
      `ConversationCreate` travels on to the repository
- [ ] Every field optional → the parameter is optional too, via a `= {}` default. A destructured
      parameter cannot take `?`
- [ ] Optional fields are declared `field?: T`, never `field: T | undefined`. The latter makes the
      key required, and `= {}` stops compiling
- [ ] At least one field required → the parameter is required, with no default
- [ ] Signatures someone else imposes stay as they are: constructors (DI injects positionally),
      decorated handler params (`@Param`, `@Body`, `@Query`, `@Payload`, `@Ctx`), framework
      contracts (`canActivate`, `intercept`, `catch`, `transform`, Passport `validate`, middleware
      `use`) and callbacks handed to `map`/`filter`/`reduce`/`sort`
- [ ] Type guards and assertion functions: TypeScript narrows only a parameter, so the narrowed
      value stays first and positional, and any other input goes in an object after it

```ts
// Wrong — positional; adding `locale` changes every call site
async sendInvitation(projectId: string, email: string): Promise<void> {

// Right
async sendInvitation({ projectId, email }: { projectId: string; email: string }): Promise<void> {

// Right — the domain object is the only input, so it is the parameter
create(conversation: ConversationCreate): Promise<Conversation> {

// Wrong — a second input as a second parameter, or pushed into the domain type
async create(conversation: ConversationCreate, requester: Requester): Promise<Conversation> {
async create(conversation: ConversationCreate & { requester: Requester }): Promise<Conversation> {

// Right — the second input turns the signature into an args object
async create({ conversation, requester }: { conversation: ConversationCreate; requester: Requester }): Promise<Conversation> {

// Wrong — every field is optional, yet every caller must still pass `{}`
listPending({ limit, cursor }: { limit?: number; cursor?: string }): Promise<Invitation[]> {

// Right — the parameter is as optional as its fields; `listPending()` compiles
listPending({ limit, cursor }: { limit?: number; cursor?: string } = {}): Promise<Invitation[]> {
```

Existing positional signatures in untouched code are not rewritten as drive-by cleanup. They
converge when their feature is substantially touched.
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#Production style the linter does not catch sha256:7636e47882d8d4ccacde93a2402f0991e7c9df39f35a9f3f00c7fe5bec85be14 -->
## Production style the linter does not catch

- **Arrow consts, never `function` declarations.** This applies to production code, not only to the
  test helpers the [`testing.md`](testing.md) already covers.
- **No `async` on a method that never awaits.** Return the promise. The `async` costs a microtask
  and misdescribes the method.
- **`Readonly<T>` before `Object.freeze`.** Reach for the runtime freeze only when something
  actually mutates the object at runtime; otherwise the type carries the intent at zero cost.
- **`x == null` to cover `null` and `undefined` in one check.** The loose equality is deliberate and
  is the only sanctioned use of `==`.
- **An exhaustive check on the `default` branch** when switching on a closed union or enum: assign
  the value to a `never` and throw. Adding a member then breaks the build instead of silently
  falling through to a fallback.

```ts
// Wrong — async that never awaits, and a default that swallows a new enum member
async countBySegment({ snapshotId, segment }: { snapshotId: string; segment: Segment }): Promise<number> {
  return this.repository.count({ snapshotId, segment });
}

resolve(axis: Axis): Target {
  switch (axis) {
    case Axis.AGE: return ageTarget;
    case Axis.SEX: return sexTarget;
    default: return defaultTarget;
  }
}

// Right
countBySegment({ snapshotId, segment }: { snapshotId: string; segment: Segment }): Promise<number> {
  return this.repository.count({ snapshotId, segment });
}

resolve(axis: Axis): Target {
  switch (axis) {
    case Axis.AGE: return ageTarget;
    case Axis.SEX: return sexTarget;
    default: {
      const exhaustiveCheck: never = axis;
      throw new Error(`Axis ${String(exhaustiveCheck)} not implemented`);
    }
  }
}
```
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#Build only what the ticket specifies sha256:0a93ce48f3342a1170758687213a4d100fe704a79725af9e964d5c67363b07d1 -->
## Build only what the ticket specifies

No `ORDER BY`, no sort, no extra filter, no extra field that the ticket did not ask for. "It seemed
useful" is not a specification: every unrequested behaviour is behaviour somebody has to review,
test, document and keep working afterwards.

Reviewers ask this literally — *"This order doesn't seem to be in the specification of the task. Is
it part of the feature?"* — and answering it costs a review round trip.

If you think the ticket is missing something, say so in the PR description or on the ticket. Do not
ship it and let the reviewer discover it.

This is not licence to do less than asked. Implement the ticket **in full**; the rule is about the
boundary of the change, not its depth.
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#The API surface ships in English sha256:65ba6f03100fc62f55c27d28f4cc147c7fc38b30ea901dc41ee576f7989c5fe2 -->
## The API surface ships in English

Everything is in English. What is specific here is the surface other systems bind to, where a rename is a
breaking change rather than a commit:

- [ ] Route paths and path params (`reports/:reportId`, never `informes/:idInforme`)
- [ ] Query params, and every request/response body field at every nesting level
- [ ] Swagger `summary`, `description`, and every `example` / `examples` value — the example is what
      a client copies into their integration
- [ ] Kafka topic names, event type names and the keys inside an event payload

Exception: an upstream or regulatory term with no English equivalent (`CIP`, `historiaClinica`) is
kept verbatim **at the boundary** and mapped to a domain name before it reaches a published DTO.

Reasoning, worked example and the full list: see [`english-api-surface.md`](english-api-surface.md).
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#An environment variable is for a value that varies by environment sha256:0cb2f807da045cbd4b51cff9d0be1106a24d3c678417e932bfa3939763d26357 -->
## An environment variable is for a value that varies by environment

- [ ] Same value in every environment → a `private readonly` constant on the service that owns it
- [ ] It becomes a variable the day it **actually** has to differ — not in anticipation
- [ ] Read through the feature's `registerAs` config (`src/config/*.config.ts`), validated at boot,
      and injected — `ConfigType<typeof xConfig>` or `ConfigService`, both accepted for now
- [ ] Never `process.env` outside the config factory — it bypasses boot-time validation
- [ ] Secrets, credentials and the addresses of other systems are always variables

The cost of declaring one up front, and the `ConfigType` vs `ConfigService` trade-off: see
[`env-vars.md`](env-vars.md).
<!-- base:end -->

<!-- base:start nestjs/coding-standards/SKILL.md#Naming and module surface sha256:25ddfe29fa2663d73e60543631fa310a9b6e6ad9de3243b31b982fffb6352ea2 -->
## Naming and module surface

- **Match the vocabulary already in the repo.** Read the neighbours before inventing a name. The
  result of `app.getHttpServer()` in an e2e spec is `response`, not `httpResponse`, because that is
  what every other spec calls it.
- **No API version in service or domain names.** Services are not versioned: `find`, not `findV2`.
  The version belongs to the controller and its route, and the service name has to still read
  correctly the day v1 is deleted.
- **Upstream and transport vocabulary stays out of the domain.** If the domain concept is an
  audience, the filter field is `excludeAudiences` even when the upstream system calls them tags.
  A domain interface that speaks the provider's language leaks the provider into every layer above.
- **A `@Module` exports only what another module imports.** An export nobody consumes is public API
  by accident — delete it.
<!-- base:end -->

**In INSPIRE:** a route carries no version either: `## Bindings` in [`SKILL.md`](../SKILL.md)
derives every route from the action id.
