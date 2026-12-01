---
id: auth::caller::resolve
module: auth
entity: caller
action: resolve
lifecycle: draft
requires: []
---

## Purpose
resolve a caller.

## Preconditions
- `P1` — exists(auth.session) — The caller holds credentials.

## Behavior
1. `B1` — Do it.

## Entities

### [users::membership](../../../users/_domain/membership/membership.entity.md)
**Effect:** read
