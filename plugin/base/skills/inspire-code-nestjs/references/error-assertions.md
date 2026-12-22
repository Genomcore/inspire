<!-- base:start nestjs/testing/references/error-assertions.md sha256:fa1338fea5c785d7a451a311cb05d6888f7fc81a5a39cf4d80a1b304efb9ea8e -->
# Error Assertions

Always assert error message AND cause. `toThrow('msg')` is incomplete — it ignores `cause` and lets the error class drift silently.

**`toStrictEqual` is for errors, and only for errors.** The class identity is part of what you are
asserting here, which is why the strict form earns its place. A regular object — a response body, a
domain entity, a repository result — is compared with `.toEqual`, which treats a property explicitly
set to `undefined` as absent. Do not carry `toStrictEqual` over to those; see *Never these matchers*
in the [`testing.md`](testing.md).

## Async — `rejects.toStrictEqual`

```typescript
// Incomplete
await expect(promise).rejects.toThrow('Failed to send email');

// Complete
await expect(promise).rejects.toStrictEqual(
  new Error('Failed to send email', { cause: error }),
);
```

`toStrictEqual` validates the error class, message, and cause. Use the same constructor (and constructor args) the production code uses.

## Sync — `Expect.throwStrictEqualError`

For synchronous code, use the throw-capture helper written once into the shared test support:

```typescript
import { Expect } from '../support/expect';

const callback = (): void => field.validateOrThrow(args);
const expectedError = new ValidationException('Field', errors);

Expect.throwStrictEqualError({ callback, expectedError });
```

Internally it wraps the call, captures the thrown error, and runs `toStrictEqual` against `expectedError`.

## Custom exception classes

When the production error is a domain-specific class:

```typescript
await expect(promise).rejects.toStrictEqual(
  new RecordNotFoundException({ id: recordId, projectId }),
);
```

The constructor args must match exactly — no `expect.objectContaining`, no `expect.any`.

## Nested causes

Match the full cause chain:

```typescript
const dbError = new Error('connection refused');
const wrappedError = new RepositoryException('find failed', { cause: dbError });

await expect(promise).rejects.toStrictEqual(
  new ServiceException('cannot fetch record', { cause: wrappedError }),
);
```

## Anti-patterns

- `rejects.toThrow(/regex/)` — fragile, ignores cause and class.
- `rejects.toThrow(SomeError)` — checks nothing but the class; the message and the cause go unasserted.
- `rejects.toThrow(new SomeError('msg'))` — looks strict, is not: Vitest compares only the **message**, so the class can drift underneath it.
- `rejects.toMatchObject({...})` — silently allows missing/extra fields.
- `try { ... } catch (err) { expect(err.message).toBe(...) }` — verbose and skips class/cause checks. Use `toStrictEqual`.
<!-- base:end -->
