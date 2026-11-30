---
id: portal.sign-in-on-session-end
lifecycle: accepted
---

# Sign in on session end

The portal sends the person to sign-in when the session has ended.

## Trigger

A call refused as `unauthenticated`.

## Runs

once per tab

## Requires


## Behaviour
- B1: clear store `expiresAt` in every tab.
- B2: → [portal.sign-in](../_screens/sign-in.screen.md) with return.

## Affects

