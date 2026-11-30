---
id: portal.idle-sign-out
lifecycle: accepted
---

# Idle sign-out

The portal signs the person out when the inactivity limit is reached.

## Trigger

The person inactive for 15 minutes.

## Runs

once per device

## Requires
- [auth::session::end](../../../_modules/auth/_domain/session/session.end.action.md)

## Behaviour
- B1: call [auth::session::end](../../../_modules/auth/_domain/session/session.end.action.md).
- B2: clear store `expiresAt` in every tab.
- B3: → [portal.sign-in](../_screens/sign-in.screen.md) with return.

## Affects
- [auth::session](../../../_modules/auth/_domain/session/session.entity.md)
