---
id: auth
kind: module-hub
prefix: AUT
---

# Auth

## MOD1: Overview

Auth keeps the session that lets a person use the portal.

## MOD2: Relationships

Nothing else depends on it, and it depends on no other module.

## MOD4: Screens

- [portal.sign-in](../../_faces/portal/_screens/sign-in.screen.md) — portal: the person signs in
- [portal.home](../../_faces/portal/_screens/home.screen.md) — portal: the person signs out

## MOD5: Domain

- [auth::session](_domain/session/session.entity.md) — a session of one person
  - [auth::session::create](_domain/session/session.create.action.md)
  - [auth::session::renew](_domain/session/session.renew.action.md)
  - [auth::session::end](_domain/session/session.end.action.md)
