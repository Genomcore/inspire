---
id: auth::session::end
module: auth
entity: session
action: end
lifecycle: accepted
requires: []
superseded_by: null
---

## ACT1: Purpose
End the current session when the person leaves or goes idle. [The session entity](session.entity.md) holds its expiry.

## ACT2: Inputs

| Parameter | Type | Required | Description |
|---|---|---|---|
| `id` | uuid | yes | The session to end. |

## ACT3: Outputs
None.

## ACT4: Entities

### [auth::session](session.entity.md)
**As input:** id · **Effect:** delete

| Field | Touch | Type | Mapping | Notes |
|---|---|---|---|---|
| `id` | read | uuid | `input.id` | The session to end. |
| `expires_at` | read | timestamp | — | Read to tell whether the session had already expired. |

## ACT5: Preconditions
None.

## ACT6: Behavior
1. `B1` — Delete the session row, following [the session entity](session.entity.md).

## ACT7: Postconditions
- `Q1` — deleted(auth.session) — The session no longer exists.

## ACT8: Errors
- `none`
