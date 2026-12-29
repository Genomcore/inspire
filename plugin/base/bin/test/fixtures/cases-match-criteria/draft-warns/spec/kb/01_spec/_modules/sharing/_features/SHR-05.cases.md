---
feature: SHR-05
status: draft
---

# SHR-05: Test cases

## Actors and data

| Actor | Who |
|---|---|
| Owner | Signed-in person, "Ana Pérez". |
| Loner | Signed-in person with no friend. |

Default data: Owner has three friends, Zoë, Carla and Mateo.

## Cases

| AC | Case | Data | Expected | Level |
|----|------|------|----------|-------|
| AC-1 | C1 — Friends ordered by name | Default data. Owner lists friends. | Carla, Mateo, Zoë, in this order. | api |
| AC-9 | C2 — Unknown | Default data. | Nothing. | manual |
