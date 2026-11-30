---
id: auth::session
module: auth
entity: session
lifecycle: accepted
---

## ENT1: Purpose
A session lets one person use the portal until it expires.

## ENT2: Rationale
A session expires on a fixed time, so the portal can renew it before then, as [auth::session::renew](session.renew.action.md) does, or end it.

## ENT3: Invariants
- `I1` — immutable(id) — The id of a session never changes.

## ENT4: Fields

| Field | Type | Notes |
|---|---|---|
| `id` | uuid | Primary key. |
| `expires_at` | timestamp | When the session stops being valid. |

### id
Constraints: `nonnull, unique, immutable`

### expires_at
Constraints: `nonnull`

## ENT5: Touched by

| Action | Touch | Notes |
|---|---|---|
| [auth::session::create](session.create.action.md) | write | It opens the session. |
| [auth::session::renew](session.renew.action.md) | write | It pushes the expiry forward. |
| [auth::session::end](session.end.action.md) | write | It removes the session. |
