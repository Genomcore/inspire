---
feature: {FEATURE-ID}
status: draft
# `status:` is `draft` until a person reviews the cases, then `reviewed`.
# A reviewed file adds two keys, written at the review and never by hand before it:
#   reviewed: "{YYYY-MM-DD}"        the date of the review
#   ac_sha256: "{hash}"             `.inspire/bin/cases-match-criteria.sh --hash <path of the feature file>`
---

# {FEATURE-ID}: Test cases

> Feature: [{FEATURE-ID}]({FEATURE-ID}.feature.md)

## Actors and data

| Actor | Who |
|---|---|
| {Actor A} | {who this person is and what they have before any case starts} |
| {Actor B} | {a second actor, or delete this line} |

Default data: {the data every case starts from unless its row says otherwise}.

Levels: `api` is a test against the API alone. `browser` is a test in a browser against
the application running whole.

<!--
  Name every actor once and reuse the names in every row. A case uses only the actors
  and the data of this section, plus what its own Data cell adds. What the application
  does not allow (a reservation between two people who are not friends) is not valid
  starting data for a case, unless the case is about that refusal.
-->

## Cases

| AC | Case | Data | Expected | Level |
|----|------|------|----------|-------|
| AC-1 | C1 — {short name} | {who does what, with which values, in which order} | {one observable outcome, in the words of the spec} | browser |
| AC-2 | C2 — {short name} | {…} | {…} | api |

<!--
  One row is one case. `AC` names one criterion of the feature. `Case` starts with the
  case id, `C<n>`: ids are write-once, never renumbered and never reused, and gaps are
  legal. `Level` is one of the project's levels (`api` and `browser` by default). The
  columns are found by their names, so their order is free and a project may add
  columns. The heading `## Cases` and the headers `AC`, `Case` and `Level` stay as they
  are in every output language; a label goes after the name (`## Cases: Casos`). Every
  criterion of the feature has at least one row.
-->

## Questions for the spec

- {AC or flow}: {what the spec does not say, and the case it leaves without an outcome}

<!--
  Optional. A question stays here until the feature answers it. Delete the section
  when there is none.
-->
