---
feature: SHR-05
status: reviewed
reviewed: "2026-12-17"
ac_sha256: "25267a00c8195d5e9f0d6a63d791233eb0e34d0ef711132924b1d49e167a10b0"
---

# SHR-05: Test cases

## Actors and data

| Actor | Who |
|---|---|
| Owner | Signed-in person, "Ana Pérez". |
| Loner | Signed-in person with no friend. |

Default data: Owner has three friends, Zoë, Carla and Mateo.

## Cases

| Case | Level | AC | Data | Expected | Owner |
|---|---|---|---|---|---|
| C1 — Friends ordered by name | api | AC-1 | Default data. Owner lists friends. | Carla, Mateo, Zoë, in this order. | QA |
| C2 — Remove opens the confirmation | browser | AC-2 | Default data. Owner chooses Remove on Zoë. | A dialog titled "Remove Zoë?" with Remove and Keep. | QA |
| C3 — Empty state | browser | AC-3 | Loner opens My friends. | "You have no friends yet." is shown. | QA |
