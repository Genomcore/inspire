---
name: api
description: "backend conventions."
stack: nestjs
layer: frontend
language: typescript
---

## Bindings

| verb | method + path |
|---|---|
| `create` | `POST /{module}/{entities}` |

**Guard owner:** `auth.missing`
