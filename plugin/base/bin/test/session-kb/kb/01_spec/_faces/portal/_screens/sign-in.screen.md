---
id: portal.sign-in
module: auth
screen: sign-in
lifecycle: accepted
---

# Sign in

**Features:** FEAT-01

## SCR1: Purpose

A person comes here to open a session and reach the portal.

## SCR2: Bindings

### SCR5: Dispatches

| Key | Action | Trigger | On success | On error |
|---|---|---|---|---|
| `create` | [auth::session::create](../../../_modules/auth/_domain/session/session.create.action.md) | primary action | set store `expiresAt`; → [portal.home](home.screen.md) | state `refused` |

### SCR7: States

| Key | When | Presentation |
|---|---|---|
| `refused` | `create` rejects | the failure message, with the form still filled |
