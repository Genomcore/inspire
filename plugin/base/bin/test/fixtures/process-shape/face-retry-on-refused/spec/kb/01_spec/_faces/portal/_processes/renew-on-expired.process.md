---
id: portal.renew-on-expired
lifecycle: accepted
---
# Renew before expiry
## Trigger
A call refused with `token_expired`.

## Runs
once per device

## Requires
- [auth::session::renew](../../../_modules/auth/_domain/session/session.renew.action.md)

## Behaviour
- B1: call [auth::session::renew](../../../_modules/auth/_domain/session/session.renew.action.md) and set store `expiresAt` from `expires_at` in every tab.
- B2: retry the call.

## Affects
- [auth::session](../../../_modules/auth/_domain/session/session.entity.md)
