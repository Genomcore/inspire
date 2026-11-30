---
id: auth::session::create
module: auth
entity: session
action: create
lifecycle: accepted
requires: []
superseded_by: null
---

## ACT1: Purpose
Open a session for a person who signed in, so the portal can call the other actions on their behalf. [The session entity](session.entity.md) holds its expiry.

## ACT2: Inputs

| Parameter | Type | Required | Description |
|---|---|---|---|
| `email` | email | yes | The address the person signs in with. |

## ACT3: Outputs

| Field | Type | Description |
|---|---|---|
| `expires_at` | timestamp | When the new session expires. |

## ACT4: Entities

### [auth::session](session.entity.md)
**As input:** shape · **Effect:** create

| Field | Touch | Type | Mapping | Notes |
|---|---|---|---|---|
| `id` | written | uuid | `uuid()` | Generated at write. |
| `expires_at` | written | timestamp | `now()` | Set at write. |

## ACT5: Preconditions
None.

## ACT6: Behavior
1. `B1` — Insert the session row, following [the session entity](session.entity.md).

## ACT7: Postconditions
- `Q1` — created(auth.session) — One session row exists.
- `Q2` — returns(expires_at) — The caller receives the expiry.

## ACT8: Errors
- `none`
