---
id: 0320-test-cases-per-feature
title: "0320 — a feature's acceptance criteria have no reviewed test cases, so each agent decides how to check them"
created: 2026-12-23
updated: 2026-12-28
reporter: "@jorge.delafuente"
closed_by: null
closed_at: null
epic: follow-up
size: M
importance: Mid
skills: [feature, workspace]
status: Open
blocked_by: []
related_to: [FB2-kb-contradiction-check, B4-one-home-per-value]
---

## Origin

QA trials on the `wishlist-app` bench case, from 2026-12-17 to 2026-12-22, on the Board factory
(`release/board-factory` of `Genomcore/inspire-factory`): one full build of 17 tickets, 42 faults
planted in the built app, and three single-ticket trials on a changed spec.
Versions: INSPIRE 0.30.1 in the project, Factory 0.32.0 on that branch.
INSPIRE 0.32.0 has no format for test cases either.

- **A criterion says what must hold.** It does not say with which data, or which exact result.
  The agent that checks it decides: the implementer when it writes its tests, and the validator
  when it picks its flows. No person reviews that decision before the build.
- **The planted faults show the cost.** 18 of the 42 faults broke how the web and the API fit,
  with the tests of each side updated, as an agent that writes code and tests together does. In
  the features with test cases, the suite caught 6 of 6. In the features without, it caught 2 of
  12, and the other 10 passed with 993 tests green.
- **With test cases the check repeats.** Two features had a file of reviewed test cases (23 and
  24 cases). Both ended with one test per case, 47 of 47, and the validator walked the 23 browser
  cases one by one. No agent changed a cases file in the 17 tickets. The other 14 features ended
  with no browser test in the repository.

## Description

### What happens today

- **The spec has no place for test cases.** `_features/` holds `{use-case}.feature.md` only.
- **A changed criterion does not flag what was reviewed against it.** In a trial, a person changed
  the message of one criterion and of its screen, and did not update the two cases that name the
  old message. The ticket ended green on the first attempt, in 8 min 21 s. The implementer
  changed the tests of those cases to the new message. It left the cases file as it was and said
  so in its last message. Nothing marked the ticket.
- **A check on that link stops it.** The same trial ran again with a project check that compares
  a hash of the criteria, saved when the cases were reviewed, with the criteria of today. The
  implementer could not commit, reported a spec error, and the ticket was blocked in 2 min 16 s.
  The reason named the two cases and the criterion.

### What this ticket asks for

- **A format `{use-case}.cases.md`, beside its feature.** It has three parts:
  - A header: `feature`, `status` (`draft` or `reviewed`), the date of the review and
    `ac_sha256`, the hash of the acceptance criteria at the time of the review. A script
    computes the hash. Nobody writes it by hand.
  - "Actors and data": who takes part, and the data each case starts from.
  - "Cases": one table with the columns `AC`, `Case` (an id `C<n>` and a title), `Data`,
    `Expected` and `Level`.
- **A check in the spec review, with these rules:**
  - Every criterion of a feature that has cases has at least one case.
  - Every case names a criterion that exists.
  - The level is one of the allowed levels.
  - No case id repeats in the file.
  - The saved hash equals the hash of the criteria of today. When a criterion changes and nobody
    reviews its cases, the check fails and names the feature.
  - A `draft` never fails the check. What is an error in a `reviewed` file is a warning in a
    draft, and a draft needs no hash. The review names the files that are still a draft, so
    cases that nobody reviewed do not look reviewed.
  - A feature without a cases file is valid. The review says it in one note, which counts the
    features without cases and names them. It gives no finding per feature.
- **A skill that drafts the cases from the feature.** A person reviews the draft and marks it
  `reviewed`. In the two features of the trial, the review removed 3 of 27 draft cases and a wait
  time that the spec does not ask for, and it left 3 questions about the spec.
- **A review rule on the data.** The data of each case must be possible with the actors and the
  starting data of the file. One reviewed case of the trial had a reservation between two people
  who were not friends, which the app does not allow.
- **The format documented where the feature format is.**

### What this ticket does not ask for

- **Running the cases.** That the validator follows them, and that a check asks for a test per
  case, is Factory work (see Notes).
- **Cases for every feature.** A feature without cases stays valid.
- **A change to claims, citations or `@covers`.** A test of a case cites its criterion with the
  `@covers` of today.

### Open questions

- **Does the hash leave out the checkbox of each criterion?** In the trial it included `- [ ]`,
  so marking a criterion done changed the hash. Proposed: leave it out.
- **Which names do the levels take: `api` and `e2e`, or `api` and `browser`?** The trial used
  `api` and `e2e`. In the projects the Factory builds, "e2e" names API tests. Proposed: `api`
  and `browser`.
- **Does the review of a cases file reuse `endorsed:`?** `trust.sh endorse` already records who
  put their name on a file and when, and the trust report says when the file changed after
  that. It does not see a change in another file, the feature, which is what the hash is for.
  Proposed: `trust.sh endorse` records the review, in place of a date of its own in the
  header. `status` and `ac_sha256` stay.
- **What does the hash cover once `B4-one-home-per-value` ships?** Then a criterion cites a
  value of the domain and does not repeat it, while `Data` and `Expected` still copy it. The
  value can change while the text of the criteria and the hash stay the same, and the stale
  cases pass. Proposed: the hash also covers the claims that the criteria cite.
- **Does a case say that it waits for another feature?** In the trial, 4 browser tests of 32
  could pass only after a later ticket landed. Factory's tickets on cases ask what to do with
  such a case. Their answer may need a mark in this format.
- **Questions about the spec that appear while writing cases.** Two of the trial have no case:
  the flow of an item that no longer exists, and the text of a banner when every item is
  reserved. Where do they stay until someone answers them?
- **Does the derivation of a unit read a `.cases.md` that is inside `_features/`?** Answered on
  2026-12-28: no. The 70 units of the trial project were derived with its two cases files and
  without them, and again with links to an action, an entity and a screen inside a cases
  file. The contracts, the reports and the exit codes are the same, and no unit is refused.
  The spec review does read a cases file as a file of the spec: a wikilink inside it is an
  error, as in a feature.

## Acceptance criteria

- [ ] The format `{use-case}.cases.md` is described beside the feature format, with an example.
- [ ] The check fails when a criterion has no case, when a case names a criterion that does not
      exist, when a level is not valid and when a case id repeats. A test covers each rule.
- [ ] The check fails when the saved hash does not equal the hash of the criteria of today, and
      it names the feature. A test covers it.
- [ ] A `draft` with a fault gives warnings and the check passes. The review names the files
      that are still a draft.
- [ ] Features without a cases file give one note for the whole review, with their count and
      their names, and the check passes. No feature gets a finding of its own for this.
- [ ] The skill writes a draft with `status: draft` and at least one case per criterion.
- [ ] The review guidance says to check that the data of each case are possible.
- [ ] The open questions are answered and the answers are recorded in this ticket.

## Notes

- **Factory work, filed in the Factory's tracker at the same time.** The validator follows the
  browser cases of a feature that has them, in place of picking its own flows. A fixed check asks
  for one test per case. Both need this format to ship first.
- `FB2-kb-contradiction-check`: related. A cases file that names a value its criterion no longer
  has is a contradiction inside the KB. The hash rule finds it without reading the values.
- `B4-one-home-per-value`: related. In a third trial, a person changed the message in the screen
  file only, and the criterion kept the old one. The implementer reported the two lines and the
  ticket was blocked in 26 s. That stop is an agent's judgment, seen in two trials of two.
- **A `.cases.md` inside `_features/` did not change what was tried.** On 2026-12-23 the review
  of INSPIRE 0.32.0 gave the same findings on the bench case with the two cases files and without
  them. On the Board factory, `gcf claims`, `gcf: covers` and `gcf: spec` worked with the file
  present.
- **One note, not a warning per feature.** A warning per feature without cases was tried on
  2026-12-23. On the bench case, with 17 features and 2 cases files, it added 15 warnings to
  every review. The note replaces them.
- **What exists already, outside this repository:** a script with the six rules, a skill that
  drafts the cases, and the two cases files of the bench case.
- **Added on 2026-12-28, from the review of the pull request that filed this ticket:** the
  rule for a `draft`, that a script computes the hash, and the open questions on `endorsed:`,
  on `B4-one-home-per-value` and on a case that waits for another feature. The question on
  derivation was answered the same day, with the trial that its answer describes.
- **One build, one model, one bench case.** The three single-ticket trials ran once each.
