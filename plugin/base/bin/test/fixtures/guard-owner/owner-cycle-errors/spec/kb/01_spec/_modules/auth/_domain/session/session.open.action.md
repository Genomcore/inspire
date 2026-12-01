---
id: auth::session::open
module: auth
entity: session
action: open
lifecycle: draft
requires: [users::membership::grant]
---

## Purpose
open a session.

## Preconditions
- `P1` — exists(auth.session) — The session holds credentials.

## Behavior
1. `B1` — Do it.


## Entities

### [users::membership](../../../users/_domain/membership/membership.entity.md)
**Effect:** read
