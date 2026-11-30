---
id: auth.expire-sessions
lifecycle: accepted
---
# Expire sessions
## Trigger
The person inactive for 30 minutes.

## Requires
- [auth::session::renew](../_domain/session/session.renew.action.md)

## Behaviour
- B1: renew every session.

## Affects
- [auth::session](../_domain/session/session.entity.md)
