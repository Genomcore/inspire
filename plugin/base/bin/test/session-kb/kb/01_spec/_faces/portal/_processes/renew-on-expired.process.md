---
id: portal.renew-on-expired
lifecycle: accepted
---

# Renew on expired

The portal renews the session when a call is refused because the token expired, then sends the call again.

## Trigger

A call refused with `token_expired`.

## Runs

once per device

## Requires
- [auth::session::renew](../../../_modules/auth/_domain/session/session.renew.action.md)

## Behaviour
- B1: call [auth::session::renew](../../../_modules/auth/_domain/session/session.renew.action.md) and set store `expiresAt` from `expires_at`.
- B2: retry the call.

## Affects
- [auth::session](../../../_modules/auth/_domain/session/session.entity.md)
