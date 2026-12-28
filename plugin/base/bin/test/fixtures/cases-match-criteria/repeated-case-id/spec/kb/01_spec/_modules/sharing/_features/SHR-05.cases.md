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

| AC | Case | Data | Expected | Level |
|----|------|------|----------|-------|
| AC-1 | C1 — Friends ordered by name | Default data. Owner lists friends. | Carla, Mateo, Zoë, in this order. | api |
| AC-2 | C2 — Remove opens the confirmation | Default data. Owner chooses Remove on Zoë. | A dialog titled "Remove Zoë?" with Remove and Keep. | browser |
| AC-3 | C3 — Empty state | Loner opens My friends. | "You have no friends yet." is shown. | browser |
| AC-3 | C2 — Empty state again | Loner reloads. | The same text. | browser |
