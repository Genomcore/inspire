---
id: auth::session::renew
module: auth
entity: session
action: renew
lifecycle: accepted
requires: []
superseded_by: null
---

## ACT1: Purpose
Push the expiry of the current session forward, so an active person is not signed out. [The session entity](session.entity.md) holds its expiry.

## ACT2: Inputs

| Parameter | Type | Required | Description |
|---|---|---|---|
| `id` | uuid | yes | The session to renew. |

## ACT3: Outputs

| Field | Type | Description |
|---|---|---|
| `expires_at` | timestamp | The new expiry. |

## ACT4: Entities

### [auth::session](session.entity.md)
**As input:** id · **Effect:** update

| Field | Touch | Type | Mapping | Notes |
|---|---|---|---|---|
| `id` | read | uuid | `input.id` | The session to renew. |
| `expires_at` | written | timestamp | `now()` | Moved forward. |

## ACT5: Preconditions
- `P1` — exists(auth.session) — The session has not ended.

## ACT6: Behavior
1. `B1` — Move the expiry of the session forward, following [the session entity](session.entity.md).

## ACT7: Postconditions
- `Q1` — updated(auth.session) — The expiry is later than before.
- `Q2` — returns(expires_at) — The caller receives the new expiry.

## ACT8: Errors
- `token_expired` — operator-facing message: "Your session has expired."
