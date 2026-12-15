---
kind: wire-convention
id: rest
transport: rest
---

## Error taxonomy → wire

The logical error classes on the left are the vocabulary an action descriptor's
`## Errors` uses. A descriptor never writes the right column — this table is the right
column, once, for every action in the project.

| Logical error class | Wire response | Notes |
|---|---|---|
| Malformed request (unparseable body, wrong content type) | `400` | Before validation — nothing was understood, so no field can be named. |
| Validation failure (missing required field, bad type, value outside an enum, constraint violated) | `400` or `422` — **project policy** | Whichever is chosen, the body **names the offending field**. That part is not optional. |
| Absent credential | `401` | |
| Invalid or expired credential | `401` — **project policy** may split expired out | An expired token is a different remedy (refresh) than a forged one (re-authenticate). |
| Authenticated, but the action is not permitted | `403` | The RBAC denial. |
| Authenticated, permitted, but the target does not exist | `404` | The target is the entity the path `{id}` names. An `{id}` that does not parse as its type takes the *Malformed path id* answer. |
| An entity a body input references does not exist | validation status — **project policy** | The body names the field. See policy table. |
| Target exists but the caller may not know that | `403` or `404` — **project policy** | The existence-leak decision. See policy table. |
| Uniqueness / natural-key collision on create | `409` | |
| Optimistic-concurrency loss (stale version) | `409` | |
| State machine refuses the transition (e.g. cancel an already-shipped order) | `409` | Not `400`: the request is well-formed and the caller is allowed; the *state* is the obstacle. |
| Rate limit exceeded | `429` | |
| Downstream dependency unavailable or timed out | `502` / `504` | Never surfaced as `500` — a `500` claims the fault is ours. |
| **Readiness probe** reporting the service cannot serve yet | `503` | A distinct case from the row above, and the distinction is the point: `502`/`504` answers *"your request failed because something downstream did"*, while `503` answers *"do not send me requests yet"*. The caller is an orchestrator, not a user, and it acts on the difference — a `503` withholds traffic or fails a deploy, a `502` does not. The body names **which** dependency is not ready; the probe checks its dependencies for real (a cheap query), because a probe that only proves the process is alive reports a healthy deploy on a service that cannot answer anything. |
| Unhandled fault | `500` | Body carries **no** stacktrace, no internal paths, no framework frames. |

Success side, by verb (the action verb taxonomy in
[`inspire-domain/references/format-action.md`](../../inspire-domain/references/format-action.md)):

| Verb | Success | Notes |
|---|---|---|
| `get` | `200` | |
| `list` | `200` | Always paginated, including when the page is empty — an empty page is `200` with an empty collection, never `404`. |
| `create` | `201` | |
| `edit` | `200` | |
| `delete` | `204` | |
| A verb from the project's `adr-action-verbs` | by its effect | The `**Effect:**` on the action's own entity, the `{module}::{entity}` of its id: `create` or `append` → `201`; `delete` → `204`; anything else → `200`. Rows it creates on other entities do not change it. |

## Project policy — asked once, recorded in stack.md

| Decision | Options | Default if the operator has no opinion |
|---|---|---|
| Existence leak: resource exists, caller may not see it | `403` (honest, leaks existence) · `404` (hides existence, indistinguishable from absent) | `404` — it leaks less, and the caller cannot act on the difference anyway. |
| Validation failure status | `400` · `422` | `400` — more widely understood; `422` only buys a distinction most clients ignore. |
| Expired credential | same `401` as absent · distinct code in the error body | distinct code in the body, status stays `401` — the status is for the transport, the code is for the client. |
| Error body shape | `application/problem+json` (RFC 7807) · project schema | `problem+json` — it is a standard, so the test asserts a shape that outlives the project. |
| Create with an existing natural key | `409` · `200` with the existing resource (idempotent) | `409` — silent idempotency hides a caller bug. Only choose `200` where the caller genuinely cannot know. |
| Pagination contract | cursor · offset+limit | cursor — stable under concurrent inserts, which offset is not. |
| Wire member naming | as written in the KB · camelCase | as written in the KB — one name from descriptor to test, nothing to translate. |
| Malformed path id | validation status, naming the input · `404` | validation status — the caller sent a value of the wrong type, and the store is never asked. |
| Body reference to a missing entity | validation status, naming the field · `404` · `409` | validation status — the target exists; one input is wrong, and the caller fixes that input. |

Recording an answer is **not** optional. An unanswered policy question is
[`quality-gates.md`](../quality-gates.md) Rule 5 in miniature: the gate exists and
nothing enforces it, so the agent silently picks one and the choice becomes whatever
was written first.

## Response shape

- A test asserts the **whole** body, success or error — never a field or two out of
  an envelope.
- The expected value is built from the domain entity, never from the value under test.
- Loose matchers are for values that are genuinely non-deterministic: generated ids,
  timestamps, cursors. Everything else is an exact value, including the error code and
  the field name inside a validation error.

## Wire shape — defaults

What a test asserts while the project keeps this convention's policy defaults. A `stack.md`
answer that differs replaces the line it touches, and nothing else.

**Error body** — `application/problem+json`, with exactly these members:

| Member | Value |
|---|---|
| `type` | `"about:blank"` |
| `title` | the status's reason phrase as RFC 9110 writes it (`"Bad Request"`, `"Not Found"`) |
| `status` | the status, as a number |
| `code` | the descriptor's error code as written. An error no descriptor declares carries its class's code: `malformed_request`, `validation_failed`, `unauthenticated`, `credential_expired`, `forbidden`, `not_found`, `conflict`, `rate_limited`, `dependency_unavailable`, `not_ready`, `internal_error` |
| `detail` | the descriptor's operator-facing message; omitted when it gives none |

No other member, except `errors` where this section gives one and the `dependency` a
readiness `503` names; a malformed request has none.

**A declared error's status** — read from its head when the descriptor writes no
`**Wire deviation:**`:

| Head | Status |
|---|---|
| `actor(…)` | `403` |
| `exists(…)` on the path `{id}` | `404` |
| `exists(…)` or `references(…)` on any other input | the policy answer to *Body reference to a missing entity* |
| `unique(…)` · `absent(…)` · `state(…)` | `409` |
| any other constraint word (`enum`, `min`, `max`, `len`, `pattern`, …) | validation status |
| none | `409` when the refusal reads stored data; validation status when it reads only the request and the clock |

A declared error with the validation status keeps its own `code`. Its one `errors`
entry names the input its head names, with the head's word as `rule`; an error whose
head names no input, or that has no head, carries no `errors`.

**Validation failure** — `code` `validation_failed`, and `errors`: one `{ "field", "rule" }`
per failing input, ordered by `field`.

- `field` is the input's name as the descriptor writes it, path, query and body
  alike. A nested input is a path: dots for record members, brackets for list
  indexes (`lines[0].product_id`).
- `rule` is the KB constraint word the value broke (`enum`, `len`, `min`, `max`,
  `pattern`, …), `required` for a missing input or `type` for a value of the wrong
  type — never a validation library's message text.
- A path `{id}` that does not parse as its type takes the *Malformed path id* answer;
  under the validation status it fails on that input with rule `type`. The store is
  never queried with it.
- Checks run in order: credential, permission, the inputs' own constraints, then the
  action's steps.

**Pagination** — every `list`, under cursor:

- takes `cursor` (opaque string, the previous page's `next_cursor`) and `limit`
  (integer 1–100, default 50) as query parameters, beside its own filters;
- answers `{ "items": [...], "next_cursor": <string | null> }`, with `next_cursor`
  `null` on the last page, an empty page included;
- orders by the action's own order, then `id` ascending, so the order is total;
- treats a malformed `cursor` or `limit` as a validation failure on that input: rule
  `type` for a cursor the list did not issue or cannot decode, or a `limit` that is not
  an integer, and `min` or `max` for a `limit` outside 1–100.

A test never decodes or builds a cursor; it only passes back one a page returned.
Under offset+limit: `offset` (integer ≥ 0, default 0) and `limit` as above, and the
body is `{ "items": [...], "total": <integer> }`.

**JSON**

- A field's wire name follows *Wire member naming* — by default its KB name as
  written, in request, response and query parameters alike. The convention's own
  members (`next_cursor`, `errors`) follow the same answer.
- An optional field with no value is `null` in a response, never omitted.
- A timestamp is ISO 8601 UTC ending in `Z`; a date is `YYYY-MM-DD`; a decimal is a
  string only where its semantic type says so.
- A boolean query parameter is `true` or `false`, nothing else.
- On `edit`, an absent field means unchanged, `null` clears a nullable one, and `null`
  on any other field is a validation failure with rule `nonnull`.

**Routes** — the method and path are the stack skill's binding table. The entity's identifier travels in the path as `{id}`. Every
other input travels in the body, or in the query string on a `GET` — a reference to
another entity (`owner_id`) included.

## Always-present cases

These exist for every action of this transport, whether or not a criterion mentions
them. A feature author forgetting one is normal; a reviewer having to remember them
every time is the defect.

- **Every declared error** in the descriptor's `## Errors` gets a test.
- **Auth, wherever the action is authenticated**: no credential → `401`; valid
  credential without the permission → `403`. Both, not one.
- **`get` / `edit` / `delete` on an unknown id** → `404`; on an id that does not
  parse → the *Malformed path id* answer.
- **`list` with no matches** → `200` with empty `items` and `next_cursor` `null`
  (`total` `0` under offset+limit).
- **Required-field omission** → the validation status, with the field named.
- **No stacktrace in any error body**, asserted on the whole body rather than on the
  absence of one key.

## Deviation

An action that does not follow this convention says so in its descriptor, directly
below `## Errors`:

```markdown
**Wire deviation:** `not_found` returns `403` instead of `404` — this endpoint is
reachable pre-authorization and a `404` would let an unauthenticated caller enumerate
valid ids.
```

A deviation without a reason is a finding, not a deviation.
