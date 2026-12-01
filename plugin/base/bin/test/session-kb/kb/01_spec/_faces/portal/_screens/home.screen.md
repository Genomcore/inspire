---
id: portal.home
module: auth
screen: home
lifecycle: accepted
---

# Home

**Features:** FEAT-01

## SCR1: Purpose

A person lands here after signing in, and leaves from here.

## SCR2: Bindings

### SCR5: Dispatches

| Key | Action | Trigger | On success | On error |
|---|---|---|---|---|
| `sign-out` | [auth::session::end](../../../_modules/auth/_domain/session/session.end.action.md) | primary action | → [portal.sign-in](sign-in.screen.md) | state `failed` |

### SCR7: States

| Key | When | Presentation |
|---|---|---|
| `failed` | `sign-out` rejects | the failure message, with the person still on the screen |
