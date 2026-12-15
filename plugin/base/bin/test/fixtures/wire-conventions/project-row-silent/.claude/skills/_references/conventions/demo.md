---
kind: wire-convention
id: demo
---

## Project policy — asked once, recorded in stack.md

| Decision | Options | Default if the operator has no opinion |
|---|---|---|
| Validation failure status | `400` · `422` | `400` — widely understood. |
| Pagination contract | cursor · offset | cursor — stable. |
