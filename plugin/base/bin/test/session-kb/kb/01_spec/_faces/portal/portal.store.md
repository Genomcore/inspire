---
lifecycle: accepted
---

# Store: portal

## STO1: Purpose

The portal keeps when the session expires, so the process that renews it can start before that time and every screen reads the same value.

## STO3: Client keys

| Key | Type | Initial | Persist | Notes |
|---|---|---|---|---|
| `expiresAt` | timestamp | — | local | when the session expires |
