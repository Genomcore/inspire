---
id: portal.sign-in-on-session-end
lifecycle: accepted
---
# Sign in on session end
## Trigger
A call refused as `unauthenticated`.

## Runs
once per tab

## Requires

## Behaviour
- B1: clear store `expiresAt` in every tab.
- B2: → [admin.sign-in](../../admin/_screens/sign-in.screen.md) with return.

## Affects
