---
name: api
description: "backend conventions."
stack: nestjs
layer: backend
---

## Bindings

| verb | method + path |
|---|---|
| `create` | `POST /{module}/{entities}` |

**Guard owner:** `shop.caller.resolve`
