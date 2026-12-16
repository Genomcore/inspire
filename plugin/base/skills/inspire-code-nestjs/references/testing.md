# NestJS test-authoring conventions

The fine-grained authoring rules behind `## Test conventions` in
[`SKILL.md`](../SKILL.md): how a spec is *written* once the level is chosen.

The sections between `base:start` and `base:end` markers are the development team's
NestJS testing rules, imported by `plugin/scripts/import-base.sh` and never edited by
hand. Text outside the markers is INSPIRE's own, and so is [`SKILL.md`](../SKILL.md): where
either differs from an imported section, INSPIRE's text wins.

The helpers named here (`Mother`, `convertToHttpResponse`,
`Expect.throwStrictEqualError`, `Expect.arrayIsEqualIndistinctOrder`) come from no
package: **the first spec that needs one writes it** — a few lines each, semantics
specified below — into the project's shared test support (`test/support/`), and every
later spec reuses it instead of repeating the pattern inline. The names and semantics
are the contract; the implementation is authored once, in the project.

<!-- base:start nestjs/testing/SKILL.md#Structure: GIVEN / WHEN / THEN sha256:88d10bb1118ff2e39c16bd55fa903e13e65bcc96985fde93acfe740b35b16c17 -->
## Structure: GIVEN / WHEN / THEN

```typescript
it("should find record by id when record exists", async () => {
  // GIVEN
  const projectId = 123;
  const record = new RecordMother().make({ projectId });
  await recordFixture.insert(record);

  // WHEN
  const result = await recordService.findById({ id: record.id });

  // THEN
  expect(result).toEqual(record);
});
```

- **GIVEN**: setup. Method-under-test arguments at the end, close to WHEN.
- **WHEN**: single statement executing the logic under test.
- **THEN**: all assertions. Variables used only for assertions (`expectedError`, `expectedField`, …) are defined HERE — never in GIVEN or WHEN.
- Blank line before `// THEN` and before dependency-call assertions.
- **A marker with an empty block is deleted.** No setup means no `// GIVEN`; the test opens on
  `// WHEN`. An empty marker is a heading over nothing and reviewers ask for it to go.
- **The markers are the only comments in a test.** Nothing narrates what a block does — no
  `// mock the repository`, no `// check the response`. Nothing carries the ticket code either: the
  `it()` description states the behaviour, not the issue key. A block that needs explaining needs a
  named helper instead (see Test helpers).
- **Group expects by concern** with a blank line between every group. Typical order: returned-value assertions → mock/dependency verifications → audit-event verifications. Any distinct concern (e.g. `expect(result)…` vs `expect(mockedService.method)…`) is its own group and must be separated, even when only two groups are present.
- **One group per dependency in the mock-verification block.** Each distinct mock/collaborator is its own group, separated by a blank line — never merge assertions on different dependencies into one block. The two assertions on the *same* mock (`toHaveBeenCalledTimes(n)` + `toHaveBeenCalledWith(...)`, or a single `not.toHaveBeenCalled()`) stay together in that group.

  ```typescript
  // THEN
  expect(subjectReference.parse).toHaveBeenCalledTimes(1);
  expect(subjectReference.parse).toHaveBeenCalledWith({ subject: inboundEmail.subject });

  expect(conversationService.findById).not.toHaveBeenCalled();

  expect(messageCreateService.create).not.toHaveBeenCalled();

  expect(conversationCreateService.createWithExternalOwner).toHaveBeenCalledTimes(1);
  expect(conversationCreateService.createWithExternalOwner).toHaveBeenCalledWith(expected);
  ```
- **Keep together** in GIVEN: object creation and its immediate method calls. **Separate** with blank line: different objects.
- **Group each mock stub with the value it consumes.** Declare the value on the line directly above its `mockReturnValue`/`mockResolvedValue`, and put a blank line between one stub-group and the next. Never let an unrelated stub sit between a value and the stub that uses it, and never inline a value that belongs to a different stub.

  ```typescript
  // Wrong — inboundEmail belongs to toInboundEmail, but getEnvelope splits them
  const inboundEmail = buildInboundEmail({ recipients: [recipient] });
  strategy.getEnvelope.mockReturnValue(faker.string.uuid());
  strategy.toInboundEmail.mockResolvedValue(inboundEmail);
  projectConfigService.findByInboundEmail.mockResolvedValue(new ProjectConfigMother().make({ inboundEmail: recipient }));

  // Right — one value per stub, directly above it, blank line between groups
  const envelope = faker.string.uuid();
  strategy.getEnvelope.mockReturnValue(envelope);

  const inboundEmail = buildInboundEmail({ recipients: [recipient] });
  strategy.toInboundEmail.mockResolvedValue(inboundEmail);

  const projectConfig = new ProjectConfigMother().make({ inboundEmail: recipient });
  projectConfigService.findByInboundEmail.mockResolvedValue(projectConfig);
  ```

  Shared inputs used by several stubs (e.g. `recipient`, method-under-test arguments like `raw`) stay grouped at the top of GIVEN, above the stub-groups.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Mothers (Test Data Builders) sha256:d9954cfbd704d498d730832dabf4d1aefe4a74f9c86fe5416d6397bfb114498f -->
## Mothers (Test Data Builders)

The project's single abstract `Mother<T>`, written once by the first unit that needs one, with `@faker-js/faker`. Only specify fields significant to the test; let the mother randomize the rest.
<!-- base:end -->

**In INSPIRE:** entity data in a spec MUST come from a mother; an entity object literal
or a hand-written `buildX()` helper MUST NOT appear in a spec or in `test/support/`. A
mother generates **every field randomly** with faker, and `make(overrides)` merges the
fields the test needs fixed (`new RecordMother().make({ projectId })`);
`makeByList(overrides[])` builds collections the same way. The randomness of the rest is
the point: an accidental dependency on an unspecified field surfaces as a flaky red
instead of hiding behind a constant.

<!-- base:start nestjs/testing/SKILL.md#Fixtures (Database Setup) sha256:b3b2b20f90f5eb83a72da0d2ff72038c024ebd2a986120cddddda703bbdd45ed -->
## Fixtures (Database Setup)

Helpers in `test/fixtures/` for inserting data. Use mothers internally. Each e2e test prepares its own data.

```typescript
await recordFixture.insert(new RecordMother().make({ projectId }));
```

**Reading back is also a fixture.** Put DB reads in `test/fixtures/` too — `getRecordsInDb(app)` (`find().exec()` + `.map(doc => doc.toObject())`), never an inline `model.find()` in the test. Split the query from the map across two statements (no `await` + `.map()` on one line):

```typescript
export const getRecordsInDb = async (app: INestApplication): Promise<RecordModel[]> => {
  const documents = await getRecordModel(app).find().exec();

  return documents.map((document) => document.toObject());
};
```

A setup fixture takes a single object of **partial** overrides (`{ record, owner, members }`), defaults each, and builds collections via the mother's `makeByList(overrides[])` — never a positional list of fully-built entities.
<!-- base:end -->

**In INSPIRE:** the base's examples use Mongoose. The shape (a read fixture in
`test/fixtures/`, the query and the mapping in two statements) applies to the store
`## Persistence` in [`SKILL.md`](../SKILL.md) declares, with that store's query in place of
`find().exec()` and `toObject()`.

<!-- base:start nestjs/testing/SKILL.md#Mocking — `jest-mock-extended` sha256:8132d9e05b6d4fbab0799f05793fb726de4c8e4ef52868475a2f8ba22c41ad71 -->
## Mocking — `vitest-mock-extended`

**Never** hand-roll mock objects:

```typescript
// Never
const mockProvider: EmailProvider = {
  sendEmail: vi.fn().mockResolvedValue(undefined),
};

// Always
let emailProvider: MockProxy<EmailProvider>;
beforeEach(() => {
  emailProvider = mock<EmailProvider>();
});
```

- Verify mock calls in EVERY test: `toHaveBeenCalledTimes(n)` + `toHaveBeenNthCalledWith(n, …args)`. A dependency the path under test must NOT reach is asserted too, with `not.toHaveBeenCalled()` — silence is not an assertion, and it is what lets a later change start calling it unnoticed.
- **Every method of every injected collaborator is accounted for, in every test.** The class's
  constructor parameter list **is** the checklist: walk it, and for each method the class can call,
  the test says either `toHaveBeenCalledTimes(n)` + `toHaveBeenCalledWith` / `toHaveBeenNthCalledWith`,
  or `not.toHaveBeenCalled()`. A mock the test never mentions is the most common review finding on
  our specs; "it isn't relevant to this case" is exactly the assertion `not.toHaveBeenCalled()` makes.
- Verify **audit** log calls in EVERY test — success AND error paths. Only the audit emitters are asserted: the project's typed audit event. Operational logging (`error`/`warn`/`log`) is a debugging aid, not a contract — do not assert it.
- Verify the project's typed audit events in write tests — assert the `SUCCESS` event (level + event name + `custom` payload) after every create/update/delete. For attempt-audited flows (e.g. email), assert the failure event too.
- E2E external HTTP via `nock`; `nock.cleanAll()` in `afterEach`.
- E2E tests **never override providers** — use real providers + nock.
<!-- base:end -->

**In INSPIRE:** audit events are asserted in every write test, and operational logging
never is. Every create/update/delete test asserts the success event (level, event name and
payload) of the audit rule in [`coding-standards.md`](coding-standards.md); only an
attempt-audited flow (sending an email, say) asserts the failure event too. A failed write
emits no success event, so its test asserts none.

<!-- base:start nestjs/testing/SKILL.md#Nock Helpers (E2E) sha256:a72279fee9ca27508c0970d7f83adf1545115a99f767f2b1aa9fd1e2767a5463 -->
## Nock Helpers (E2E)

Static helper class per external API in `test/mocks/<api-name>.http-mock.ts`:

- Methods return `nock.Scope` — tests call `.done()` to verify the request was made.
- Naming: `<action>With<Outcome>Response` (`findByIdWithOkResponse`, `createWithValidationErrorResponse`).
- Each method takes a single `args` object — never positional parameters.
- Always `nock.cleanAll()` in `afterEach`.

Full template + conventions: see [`nock-helpers.md`](nock-helpers.md).
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Test Levels sha256:95b899cfb3f859469f0e9f8076dbe513ae2bf59594ee18e61475aa2cd574b0f1 -->
## Test Levels

| Level              | File            | Mock                           | Real                                  |
| ------------------ | --------------- | ------------------------------ | ------------------------------------- |
| Unit (services)    | `*.service.spec.ts` | repositories, external clients | business logic                    |
| E2E (controllers)  | `*.controller.e2e-spec.ts` | external HTTP (nock)    | HTTP layer, DB                        |
| E2E (DB repos)     | `*.repository.e2e-spec.ts` | external HTTP (nock)    | DB ops (real DB — never mock ORM/ODM) |
| Unit (HTTP repos)  | `*.repository.spec.ts` | upstream API service (vitest-mock-extended) | parsing contract (section names, field literals, value coercion) |
| E2E (consumers)    | `*.consumer.e2e-spec.ts` | outbound Kafka producer, external HTTP (nock) | consumer wiring, DB |
| E2E (cron jobs)    | `*.service.e2e-spec.ts` | outbound Kafka producer, external HTTP (nock) | cron service wiring, DB |

**A spec is named after the file it tests**, keeping that file's kind suffix — `upload.controller.ts` → `upload.controller.e2e-spec.ts`, `alert.consumer.ts` → `alert.consumer.e2e-spec.ts`, `cronjob.service.ts` → `cronjob.service.e2e-spec.ts`. A bare `*.e2e-spec.ts` says nothing about what is under test.

**HTTP repositories** (repos that call external APIs, not a database) are tested as **unit tests** with mocked upstream services — the interesting contract is the parsing/mapping logic, not the HTTP call itself. DB repositories are tested as e2e against a real database.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Every entrypoint gets an e2e spec — HTTP is not the only one sha256:abcd43af2fd09128f0a8bbc2402a0bba2b3a16bc1e8861fb522dbd0771d175e5 -->
## Every entrypoint gets an e2e spec — HTTP is not the only one

A use case reached only through a **Kafka consumer** or a **cron entrypoint** has no controller, so
the e2e suite never touches it. Its service's unit tests prove the logic, not the wiring. What
changes in how you write the spec:

- **Resolve the entrypoint from the booted container** — `app.get(AlertConsumer)`,
  `app.get(CronjobService)`. Never instantiate by hand, never override providers.
- **WHEN calls the handler exactly as the runtime does**: the consumer method with an event built by
  a Mother, or the cron service with the job selected the way `main.cron-job.ts` selects it.
- **Outbound Kafka is the boundary**: spy on `ProducerService.sendMessage`, assert topic + full
  message. External HTTP still goes through nock.
- **Test the effect, not the schedule** — no fake timers, no waiting for a cron expression.
- A new consumer or cron job **without** an e2e spec is an incomplete change.

DB assertions are the same as for any mutation (see Assertions → DB state). File naming,
why scheduled work is a CronJob, and a worked spec: see [`entrypoint-e2e.md`](entrypoint-e2e.md).
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions sha256:3607c40d8c61cbb8dffd95e7fcc6dec24da94af3d70180ac2dcf34be436426bb -->
## Assertions
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/Errors — `toStrictEqual` with cause sha256:bfe6a47e1c470ea211297659e0c396cd54cbba30d3f6dabf1bc6b4952f391d40 -->
### Errors — `toStrictEqual` with cause

Always validate class + message + cause. `toThrow('msg')` is incomplete (ignores cause and class drift).

```typescript
// Async
await expect(promise).rejects.toStrictEqual(
  new Error("Failed to send email", { cause: error }),
);

// Sync — Expect.throwStrictEqualError, the throw-capture helper in test/support/
Expect.throwStrictEqualError({ callback, expectedError });
```

Custom exception classes, nested causes, and anti-patterns: see [`error-assertions.md`](error-assertions.md).
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/HTTP — assert the FULL body, not properties piecemeal sha256:b3000bdd8d65db81383441d73406cc2091ef33b8287e27b8471161d9a02ee027 -->
### HTTP — assert the FULL body, not properties piecemeal

```typescript
// Wrong — partial
expect(response.body.statusCode).toEqual(HttpStatus.BAD_REQUEST);
expect(response.body.message).toMatch(/^foo/);

// Right — complete shape
expect(response.body).toEqual({
  statusCode: HttpStatus.BAD_REQUEST,
  message: "Validation failed",
  error: "Bad Request",
});

// Last resort — only when the value is genuinely non-deterministic
expect(response.body).toEqual({
  statusCode: HttpStatus.BAD_REQUEST,
  message: expect.stringMatching(/^foo:/),
});
```

`statusCode` (HTTP-level) can be asserted separately as `response.statusCode`, but anything checked on `response.body` MUST cover the full body.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/DB state — assert the FULL document, from the domain entity sha256:ba1f95146487ffccec536f698a4929b04791c4d7bf7e35837408357cf3de5960 -->
### DB state — assert the FULL document, from the domain entity

After a mutation, re-read the affected collection(s) and assert the **whole document**, never isolated fields:

```typescript
// Wrong — single field
const inDb = await recordModel.findById(id).lean();
expect(inDb?.tags).toEqual(["a", "b"]);

// Right — full collection, via the read fixture
await expectRecordsInDb([mapRecordDomainToModel({ ...record, tags: ["a", "b"], updatedAt: anyDate() })]);
```

- Re-read **every** collection the request could touch, including the ones that must stay **unchanged** (assert they are intact). An empty collection is asserted too (`[]`).
- Order-sensitive: `toEqual([...])`. Order-indifferent: `Expect.arrayIsEqualIndistinctOrder(expected, actual)` (matchers must go in the **first** arg, where it applies them).
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/Build the expected from the domain entity, never from the value under test sha256:8b78c682b0d16285fd6b56f453a5f4aada972f2cad235f360de292e31b81475c -->
### Build the expected from the domain entity, never from the value under test

The object passed to `toEqual` must NOT be derived from `response.body` (nor from variables extracted out of it) — comparing the response against itself proves nothing. Build the expected from the inserted **domain entity**:

- HTTP body: `convertToHttpResponse(entity)` / `convertArrayToHttpResponse(entities)` from the shared test support, written once (serializes dates, recurses, turns `anyDate()` into `anyString()`).
- DB document: a `mapRecordDomainToModel(record)` helper. Mappers named `*DomainTo*` take **domain interfaces** as input.
- Apply per-test changes as overrides on the domain object (`{ ...record, status: Status.CLOSED, updatedAt: anyDate() }`), not by editing the produced object.
- Server-generated values use the typed matcher helpers `anyString()`, `anyDate()`, `anyObjectId()` (the only sanctioned use of `expect.any` — see "Avoid weak matchers").

Full worked examples (read fixtures, mappers, matcher helpers, `expectXInDb`, create/unchanged cases): see [`db-assertions.md`](db-assertions.md).
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/Use enums, never string literals sha256:d701f71d768e4e3fdee0ea267fa190c83a8f070c2555527edb05caf9868391a7 -->
### Use enums, never string literals

In expected objects and arguments use the enum, not its raw value: `type: ContactType.INTERNAL` (not `'internal'`), `status: ConversationStatus.OPEN` (not `'open'`). String literals drift silently when the enum changes.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/Always capture and assert the awaited result sha256:8aaa5efbbdbcbe17936bd4024e7ea14f1e1e836e2c44fd002ebf04f519c2aad6 -->
### Always capture and assert the awaited result

Never write a bare `await service.method(...)` line. Capture the value into `const result = await ...` and assert it — even when the return type is `Promise<void>`:

```typescript
// Wrong — return value silently dropped
await variantObservationBatchMessagePublisherService.publishProcess(message);

expect(producerService.sendMessage).toHaveBeenCalledTimes(1);

// Right — contract is verified
const result = await variantObservationBatchMessagePublisherService.publishProcess(message);

expect(result).toBeUndefined();

expect(producerService.sendMessage).toHaveBeenCalledTimes(1);
```

If the method later starts returning data, the test fails loudly instead of silently ignoring the new return value. For error paths, `await expect(promise).rejects.toStrictEqual(error)` already asserts the result — that form is fine as-is.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/Never these matchers sha256:53971c76d49788c42355c9cc7808523a5daec42910ff47f6d9022b61e3d45dda -->
### Never these matchers

Every row below was a review comment before it was a rule, and the replacement is always the same
move: compare the whole thing.

| Never | Instead | Why |
|---|---|---|
| `toHaveLength(n)` | `toEqual([...])` with the whole array | the length is not the contract, the items are — a wrong item passes a length check |
| `toMatchObject({...})` | `toEqual({...})` | silently tolerates missing and extra keys |
| `expect.objectContaining` / `expect.arrayContaining` | the full object / array | the same hole, spelled differently |
| `toThrow(SomeError)` / `toThrow('message')` | `rejects.toStrictEqual(new SomeError('message', { cause }))` | ignores the cause and lets the class drift |
| reaching into the value — `response.body.data`, `.name`, `.length` | `expect(response.body).toEqual({ … })` | a property check leaves the rest of the payload unasserted |
| `.map(...)` before comparing | compare the whole objects | the mapping is untested logic living inside the test |

**Regular objects are compared with `.toEqual`.** It treats a property explicitly set to `undefined`
as absent, which is exactly right for a response body or a domain object where optional fields are
simply omitted. `toStrictEqual` is reserved for **errors**, where the class identity is part of what
you are asserting — see *Errors* above.

**No redundant expects.** Once a full-object matcher covers a value, a second `expect` on one of its
properties proves nothing and will be asked to go.

**Order is asserted only when the feature specifies an order.** When it does, `toEqual([...])` is the
matcher, because it is order-sensitive. When it does not, use the order-indifferent helper — and
then do not assert an order anywhere else either.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Assertions/Avoid weak matchers sha256:94532fc138536ce4e9e15ef33bbe9a976f56b2e63e0aab0bd4cb238e86279213 -->
### Avoid weak matchers

Prefer **exact values** over asymmetric matchers. Each weakening hides drift:

- `expect.anything()`, `expect.any(String)`, `expect.any(Number)` — accept any value of that type. Use only for values that are truly opaque to the test (e.g., framework-generated IDs you cannot pin).
- `expect.stringMatching(regex)` — only the matched portion is checked; the rest is invisible. Use only when the variable portion of the string is environment-dependent and the test must remain stable across runs (port numbers, timestamps in messages).
- `expect.objectContaining(...)`, `expect.arrayContaining(...)` — silently allow extra keys/items. Avoid; they invalidate the "full shape" rule.

Default rule: if you can capture the value deterministically (fixed clock, fixed UUID, controlled fixture), do so and assert the literal value. Reach for asymmetric matchers only after proving the value cannot be pinned.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#Test helpers sha256:ffdfa0f0963716a11850fde20fe365cb3c15de13f939e3fdfd955d459b3985aa -->
## Test helpers

**Repeated complex assertions become `expect<Feature><Outcome>` helpers.** When the same
multi-statement assertion block recurs across tests, extract it — never copy-paste it:

- Naming: `expect` + feature + outcome — `expectRecordToBeUpdated`, `expectRecordsCreated`,
  `expectConversationPersisted`, `expectAuditSuccessCalled`. Pair positive and negative outcomes
  (`expectRecordToBeUpdated` / `expectRecordToBeNotUpdated`) so the "nothing happened" branch is as
  cheap to assert as the happy path.
- Signature: a single destructured `args` object (same rule as fixtures and nock helpers).
- The helper is assertion-only — expects, no branching, no data setup. It still obeys every
  assertion rule (full body, full document, expected built from the domain entity); extracting a
  weak assertion just centralizes the weakness.
- Placement: bottom of the `describe`, like any helper. **Each spec file defines its own** —
  assertion helpers are never shared across spec files.
- Single-use assertion blocks stay inline — the trigger is repetition, not length.

**The same applies to repeated complex GIVEN setups.** A multi-stub mock arrangement or a compound
object build that recurs across tests extracts into a per-spec `build<X>` / `given<X>` helper
(`buildCreateInput`, `givenMongoError`) — same rules: single partial-overrides `args` object, bottom
of the `describe`, never shared across spec files. Two guardrails:

- **Significant fields stay visible at the call site.** The helper defaults the noise; the fields
  the test discriminates on are passed as overrides in the `it()` — a setup helper that buries the
  discriminating input defeats the point of Mothers.
- **A stub helper returns the values it stubbed**, so THEN can still assert exact arguments.

Compound *data insertion* is not a per-spec helper — that is a setup fixture in `test/fixtures/`
(`insertConversations`), shared, per the Fixtures section.

Auxiliary functions used inside `it()` blocks follow two rules:

- **Arrow consts**, never `function` declarations or class methods:

  ```typescript
  // Wrong
  function buildPayload(...) { ... }

  // Right
  const buildPayload = (...) => { ... };
  ```

- **Defined at the bottom of the `describe`**, after the last `it()`. Tests stay readable at the top; helpers live below.
<!-- base:end -->

<!-- base:start nestjs/testing/SKILL.md#General Rules sha256:f702a66b5be8bc4b16f30e84441dfd8a42db65a09a89c0a4d172c8e8d5803ecb -->
## General Rules

- One test = one scenario. A single WHEN statement and one asserted outcome per `it()`. Never bundle several endpoint/method calls (e.g. query + count, own + foreign) into one test — split into one test each.
- One `describe` per endpoint (e2e) or per method (unit) — **never group tests by a cross-cutting concern** (`authorization`, `validation`, `pagination`, …). A test that checks authorization on `GET /x` belongs in the `GET /x` block, not in a shared `authorization` block. Cases that span N endpoints get split across their N endpoint blocks.
- Each test creates its own data inside `it()` — **no shared variables outside tests**.
- After mutations (POST, PUT, DELETE): verify DB state, not just HTTP response — full document, all affected collections (see Assertions → DB state).
- Filter tests: include both matching AND non-matching data.
- Generic `find`/`updateMany`/`deleteMany`: tested **e2e against the real database**, like every DB-repository method (see Test Levels). **One test per filter field** (matching + non-matching data in the same test), plus ONE combined-filters test, plus pagination (`offset`+`limit`) and each `sortBy` enum value once. Never the combinatorial product of filters. When a legacy method-per-query repository converges to the generic surface, its per-method scenarios are rewritten as filter cases — the scenarios survive, the method names do not.
- **Never run production code inside a test** — not the class under test, and not its mappers,
  builders or resolvers either. Setup goes through a Mother or a fixture; the expected value is
  written out or built by a Mother. A test that calls the production mapper to build what it then
  compares is asserting that the mapper equals itself.
- Use `it.each()` for parameterized tests across the same logic with multiple inputs. Two `it()`s
  that differ only in their input values are one `it.each()`.
- **Happy paths first, failure cases after**, grouped together within each `describe` — never
  interleaved.
- Prefer `mockResolvedValue` / `mockReturnValue` over `mockImplementation`. Reach for an
  implementation only when the stub genuinely has to react to its arguments.
- **A value the test pins by hand is round and readable** — a frozen clock is
  `new Date('2026-01-01T00:00:00Z')`, not a plausible-looking timestamp. This is about the handful
  of values the test controls deliberately; everything else still comes from a Mother or faker.
- Audit only files modified in the current change (`git diff --name-only HEAD`); never scan the whole project.
<!-- base:end -->
