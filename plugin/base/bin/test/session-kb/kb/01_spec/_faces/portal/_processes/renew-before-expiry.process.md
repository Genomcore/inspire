---
id: portal.renew-before-expiry
lifecycle: accepted
---

# Renew before expiry

The portal renews the session shortly before it expires, so an active person is never signed out.

## Trigger

1 minute before store `expiresAt`.

## Runs

once per device

## Requires
- [auth::session::renew](../../../_modules/auth/_domain/session/session.renew.action.md)

## Behaviour
- B1: call [auth::session::renew](../../../_modules/auth/_domain/session/session.renew.action.md) and set store `expiresAt` from `expires_at` in every tab.

## Affects
- [auth::session](../../../_modules/auth/_domain/session/session.entity.md)
