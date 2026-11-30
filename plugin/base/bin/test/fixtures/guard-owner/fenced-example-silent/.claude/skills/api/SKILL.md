---
name: api
description: "backend conventions."
stack: nestjs
layer: backend
language: typescript
---

## Bindings

| verb | method + path |
|---|---|
| `create` | `POST /{module}/{entities}` |

**Guard owner:** `auth.caller.resolve`

An example, which is no declaration:

```md
~~~
**Guard owner:** `auth.other.resolve`
```
