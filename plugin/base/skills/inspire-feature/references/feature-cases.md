# Feature — test cases
> Part of [inspire-feature](../SKILL.md). Read when the entry's index routes here.

## What a cases file is

`{feature-id}.cases.md` sits beside `{feature-id}.feature.md`. It fixes, once and
reviewed by a person, the data each acceptance criterion is checked with: who takes
part, what each case starts from, the outcome it expects and the level it is checked
at. Without it, each agent that checks a criterion chooses its own data.

Cases are opt-in per feature. A feature without the file is valid. The format is
[`templates/cases.template.md`](../templates/cases.template.md), and
[`../SKILL.md`](../SKILL.md) § Test cases file shows one filled in.

`.inspire/bin/cases-match-criteria.sh` checks what a machine can check: every
criterion has a case, every case names a criterion the feature has, each level is
valid, no case id repeats, and the criteria have not changed since the review. It
runs inside `review.sh`. A row or a criterion inside an HTML comment does not count.
A comment is one that starts a line and is closed; `<!--` after other text on its
line is text.

The check and the Factory find the cases by name. In every output language, write the
heading `## Cases` and the three headers `AC`, `Case` and `Level` as the template has
them. A label in the project's language goes after the name (`## Cases: Casos`). The
other headings and headers are prose: translate them. That the data of a case are possible is not something it can
check: that is the review below.

## Subcommand: cases

Draft the cases of one feature. **Required arg:** `{feature-id}`.

### Inputs

Read these, and only these:

1. The feature file.
2. Every spec file the feature links to, and the spec files that realize it: the
   actions whose `## Purpose` links to the feature, the entities those actions
   name, the screens whose `**Features:**` line names the feature, and the
   components, patterns and layouts those screens link to. Find the actions and the
   screens as [`feature-review.md`](feature-review.md) steps 2 and 4 do. A file
   counts as named only by a link or by its id, in backticks or not. A phrase such
   as "the home page" is not a link: do not go and find the file it may mean. Stop at
   those files: do not follow the links of a component to other components. Read
   them for exact wording: copy, error codes, field names, labels, order, limits.
3. The project's wire convention: the `## Wire conventions` section of
   `inspire_kb/00_bootstrap/stack.md` and the convention files it selects, resolved
   per [`_references/conventions/README.md`](../../_references/conventions/README.md).

**Never read the code, the tests or the output of a run.** The cases are written from
the spec. Cases written from the code describe what was built, not what was asked.
This is the same rule as the acceptance-criteria gate
([`feature-ac-gate.md`](feature-ac-gate.md)): never work backwards from the test suite.

### Steps

1. **Locate the feature** and read the inputs above.
2. **When the cases file exists,** stop and ask the operator. A `reviewed` file is
   never redrafted without an explicit yes: the redraft returns it to `draft` and
   removes `reviewed:` and `ac_sha256:`. Keep the ids of the cases that stay; a new
   case takes the next free id.
3. **Write "Actors and data" first.** Name every actor once, with the relationships
   and the data the cases need. Where a criterion shows text a person typed (a
   name, a title, a note), give one actor or one item such a text with an accent,
   an apostrophe and a hyphen.
4. **Write the cases** by the rules below, into
   `{feature-id}.cases.md` beside the feature, from the template, with
   `status: draft`.
5. **Write the questions.** One bullet for each thing the spec leaves open (see
   "Questions for the spec").
6. **Check and stamp** the file per [`../SKILL.md`](../SKILL.md) § Rules. From the
   project root, with the path of the cases file: run `.inspire/bin/review.sh
   <path>`, fix what it reports, then `.inspire/bin/trust.sh stamp <path> --skill
   feature`. The review prints its findings on stderr, one JSON line each. A draft
   with nothing to fix prints its `PASS` line and one `info` line that says the
   cases are still a draft. That line names the feature file as its target; it is
   expected and is not something to fix.
   Stamp again after any later edit: the stamp is replaced, never added twice. A
   link inside the cases file is a Markdown link, as in every spec file; the review
   reports a wikilink as an error.
7. **Report** the number of cases per criterion, the questions, and that the file is
   a draft a person reviews. Never mark it `reviewed` in this subcommand.

### How to write a case

- **Every criterion gets at least one case.** Ids are `C1…Cn` in the order of the
  criteria.
- **The level follows what the criterion observes.** Copy, buttons, dialogs,
  navigation and what stays on screen are `browser`. Stored state, who may do what,
  error codes and the order of an answer are `api`. A criterion that states both gets
  one case at each level, unless the `browser` case already shows the state. When a
  criterion fits both, its wording decides: what a person sees, or what the page
  shows or orders, is `browser`; who may, what is refused and what is stored is
  `api`.
- **A criterion that refuses someone, or that says something is not revealed, also
  gets one `api` case,** whatever its wording. A page that shows nothing proves
  nothing about the answer behind it. One `api` case for the rule is enough: it
  takes the actor the rule excludes and does not repeat every branch.
- **Split a criterion into several cases** when it has a happy path and an error path;
  a permission rule (one case with an actor who may, one with an actor who may not);
  "every", "never" or "whichever" (one case per branch it names, and the excluded
  one); an order (data that come out in another order when the rule is broken); or a
  duration or a count (a case at the boundary). Each branch gets one case, at the
  one level that fits it: the rule on two levels is for the criterion, not for each
  of its branches. Leave out the side of a permission rule that a case of another
  criterion already proves.
- **Data are concrete.** Names, values, which actor does what and in which order.
  Never "some item" or "valid data".
- **Data are possible.** A case starts from the actors and the default data of the
  file, plus what its Data cell adds, and the application must allow that state. Two
  people who are not friends cannot hold a reservation between them when the spec
  says only a friend reserves.
- **Expected is observable** and quotes the copy, code or field of the spec. One
  outcome per case where possible.
- **Every case proves something its criterion states.** The linked spec files give
  the exact wording of what the criterion says. They are not a source of new cases.
  This rule decides when it and the split rule disagree: a branch the criterion
  names gets a case, a branch you inferred does not. Raise the inferred one as a
  question when it matters to the user.
- **An `api` case may quote what the wire convention fixes** for an outcome the
  criterion states. When a criterion says a list is refused and the project's
  convention answers a refusal with one status code, the case expects that code.
- **Text of a criterion that states no outcome gets no case.** Who decided a
  criterion, and when, is not something to check.
- **No case for what the convention always gives** (an answer without a session, an
  unknown id), unless a criterion of the feature states it.
- **Never put an assumed value in Expected.** A duration, a count or a wording the
  spec leaves open stays out of the case and becomes a question.

### Questions for the spec

Add one bullet for each:

- an alternative or error flow (`AF-n`, `EF-n`) that no criterion covers;
- a criterion whose outcome is missing an edge (empty, maximum, two actors at once);
- a criterion whose wording differs from the action, the screen or a component of
  the screen that realizes it (quote both);
- a criterion that cannot be checked from outside (say why).

Each question names the criterion or the flow and what is missing. A question is
answered in the feature, through `/inspire-feature update`, never in the cases file.

## Review by a person

A draft becomes `reviewed` when a person has read every case. The skill assists the
review and never replaces it. Go through the file with the operator and check:

1. **The data of each case are possible.** Read the Data cell against "Actors and
   data" and against the rules of the spec. Flag a case that starts from a state the
   application does not allow, that uses an actor the section does not name, or that
   needs data no row sets up. This is the check no script makes, and a draft fails it
   more often than any other.
2. **The expected outcome is what the criterion says,** in the words of the spec, and
   holds nothing the spec does not state: no wait time, count or wording the draft
   assumed.
3. **Each case earns its row.** Remove a case that proves nothing its criterion
   states, or that repeats what another case already proves.
4. **The level is right** for what the criterion observes.
5. **Each question is answered or kept.** A question the operator answers goes to the
   feature first; the case follows the feature.

Then, only on the operator's explicit yes for this file:

1. Set `status: reviewed` and `reviewed: "{today}"`.
2. Set `ac_sha256:` to the output of `.inspire/bin/cases-match-criteria.sh --hash
   <path>`, run from the project root with the path of the feature file. Never write a
   hash by hand.
3. Run `.inspire/bin/review.sh <path>` from the project root, with the path of the
   cases file. At `reviewed`, what was a warning in the draft is an error: fix it
   before the review is done.
4. Stamp the file.

Both commands take a path from the project root, as in step 6 of the subcommand. A
file name alone is not a path the review finds: `review.sh` then checks nothing and
prints `PASS`, and `--hash` stops with its usage line.

## When the criteria change

The hash covers the whole `Acceptance criteria` section of the feature: every
criterion, in order, and any other line of the section, such as a paragraph under a
criterion or a bullet without a checkbox. It leaves out the checkbox, the line wrapping
and the HTML comments that start a line, so marking a criterion done changes nothing. When anything else
in the section changes, `cases-match-criteria.sh` reports the cases of the feature as
out of date, as an error when they are `reviewed`. The fix is a review, not
a new hash: read the cases against the criteria of today, change the cases that no
longer hold, and only then set the hash again as above.
