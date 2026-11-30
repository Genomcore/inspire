---
id: auth.expire-sessions
lifecycle: accepted
---
# Expire sessions
## Trigger
Every night at 02:00 UTC.

## Requires
- [auth::session::renew](../_domain/session/session.renew.action.md)

## Behaviour
- B1: renew every session and set store `expiresAt`.

## Affects
- [auth::session](../_domain/session/session.entity.md)
