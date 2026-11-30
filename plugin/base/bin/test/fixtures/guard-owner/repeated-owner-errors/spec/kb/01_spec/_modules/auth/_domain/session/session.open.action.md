---
id: auth::session::open
module: auth
entity: session
action: open
lifecycle: draft
requires: []
---

## Purpose
open a session.

## Preconditions
- `P1` — exists(auth.session) — The caller holds credentials.

## Behavior
1. `B1` — Do it.
