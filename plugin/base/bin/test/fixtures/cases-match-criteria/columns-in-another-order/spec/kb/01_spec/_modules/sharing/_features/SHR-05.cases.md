---
feature: SHR-05
status: reviewed
reviewed: "2026-12-17"
ac_sha256: "e8c378b0f71bd5c85c17fbc7f3e34c27ca411c8bdaaf27a23fbfa847f3486295"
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
