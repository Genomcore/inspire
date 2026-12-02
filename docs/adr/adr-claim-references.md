# ADR — A test and the code name the same claim

- **Status:** Proposed — 2026-12-02
- **Source:** INSPIRE Factory's mapping specification (`docs/new-planner/mapping.md` in the
  Factory's repository): its agreed decisions 6, 7, 10 and 12, and its §6.3, §6.6 and §14.7.
- **Builds on:** the derived contract's claim ids and fingerprint
  ([derived-contract.md](../../plugin/base/skills/_references/derived-contract.md) § *Claim ids*,
  § *The fingerprint*).
- **Scope:** How the tests and the code of a project name a claim, and what INSPIRE states about
  a refactor. Not the Factory's reader, graph, checks or planner. Not inferring a region from a
  test. No new field in any KB artifact, and nothing an existing knowledge base has to change.

---

## Context

A test names the claim it asserts with a `@claim` citation. INSPIRE named that token in passing
(`authority.md`, `derived-contract.md`, the config format) and gave it no home: its form lived in
the Factory's own citing skill.

Nothing named the code that implements a claim. The Factory reads a claim's citations and learns
a test file and a line. It learns nothing about which code those tests exercise, and one test file
can cover many behaviours. The Factory's maintainers report that it builds new functionality
better than it changes code that exists. Their investigation centres on traceability, and no
experiment has measured its effect yet.

The Factory's mapping specification relates the specification, its claims, the implementation and
the tests by deterministic rules and checkable evidence. The reader and the graph are the
Factory's. The forms that a project's code carries are methodology: every stack skill and every
reader has to agree on them, so INSPIRE states them.

## Decisions

### D1 — One canonical claim

A claim is identified by its id. Its fingerprint is its revision. It belongs to one unit, and the
derived contract's `unit.path` names the `.md` file that defines that unit; the mapping
specification calls a unit a *concept*. A unit whose file moves keeps its identity and its claims
while its kind and id stay the same.

A test and the code reference the same claim by the same id. There are no implementation claims:
a requirement that only the code states is not a claim.

### D2 — Two reference forms, told apart by the directive

| | form | names |
|---|---|---|
| **citation**, in a test | `@claim <id> <fingerprint>` | the test case directly below it |
| **region**, in the code | `@claim-begin <id> <fingerprint>` … `@claim-end` | the code between the two directives |

The region is an opening and a closing because a claim's code is not always a whole function. A
function may hold regions of several claims, and a claim may have several regions in several
files. The directive's name tells a region from a citation, so a directory that holds both tests
and code is read correctly.

The first version writes regions explicitly. Inferring them from the code a test executes is a
later investigation, and it is neither a fallback nor a precondition of this version.

### D3 — A citation belongs to the test case directly below it

A citation, or a block of citations on consecutive lines, directly above a test case belongs to
that test case. A citation with no test case directly below it has no valid association, and a
reader never assigns it to a later test.

### D4 — The TypeScript grammar of a region

The first grammar covers TypeScript `//` comments, and
[claim-references.md](../../plugin/base/skills/_references/claim-references.md) § *A region*
carries it in full. In summary:

- The opening and the closing are line comments, each alone on its line, with indentation and
  trailing horizontal whitespace allowed. The comment's content is exactly
  `@claim-begin <id> sha256:<64 lowercase hexadecimal digits>` or `@claim-end`.
- A reader recognises comments of the language, never the same text inside a string or a template.
- Each opening carries one pair. The last token is the fingerprint, and the id is the text between
  the directive and the fingerprint, inner spaces included.
- Openings on consecutive lines form one region shared by their claims. The body starts after the
  last opening, ends before the closing in the same file, holds code, and spans whole consecutive
  syntactic elements of one parent.
- An opening inside a body starts a child region, and a closing ends the innermost open region.
  Two claims that overlap in part take three consecutive regions: A, A and B, B.

A reader for another language recognises that language's own comments before it declares that it
covers regions.

### D5 — Each occurrence carries the revision it was checked against

Every citation and every opening carries a fingerprint copied from the contract. A reader compares
each occurrence with the claim's current fingerprint and reports the stale ones by location: two
current regions do not clear a third that keeps an earlier fingerprint.

Nothing updates a fingerprint automatically. Its author changes it after reviewing the code or the
test under that reference.

A reader keeps three findings apart: a syntax error, found in the file alone; an unknown id; and a
stale fingerprint. The last two appear when a well-formed reference is checked against the
contracts.

### D6 — A reference declares, and never observes

A citation declares that a test asserts a claim. A region declares that code implements a claim. A
current fingerprint declares that its author reviewed that occurrence. None of them proves that
the assertions demonstrate the claim, or that the test runs the region: the same id on both sides
is not a connection, and reaching the function around a region is not running the region.

Observed execution comes from running the test, and it is recorded as a different kind of evidence
from a declared reference.

### D7 — A refactor is declared in a document of its own, at the level of an ADR

A refactor changes the structure of the code and keeps every claim. Two equal contracts carry no
information about which refactor the operator wants, or which files it reorganises. So a refactor
is declared in an INSPIRE document of its own, at the same level as an ADR. The document states
the objective and points at the code the refactor starts from. The claims and their tests name the
behaviour the refactor preserves.

**Two parts are open, and nothing ships for this document until both close:**

- how the document points at a region inside a file;
- how a reader tells whether that pointer still holds once the code changes.

A pointer made of a commit, a path and a line range is a proposal, and it is not approved. This
ADR defines no file name, typed extension, frontmatter, template, skill or validator for the
document.

## Open

Questions this ADR leaves to a later agreement with the Factory's maintainers:

1. **Other languages.** Which languages need a region grammar after TypeScript.
2. **"Directly" and "consecutive".** Whether a blank line or an ordinary comment between two
   openings, or between a citation and its test case, breaks the group.
3. **A citation on the test's own line.** The Factory's citing skill also accepts it; D3 defines
   the association for the block above only.
4. **JSX.** Between JSX children `//` is text, so D4 gives no way to open a region there.
5. **Claims without TypeScript code.** The mapping specification agrees that the ids in regions
   and the ids in citations are the same set within an analysed scope. A grouping bundle's mount
   claim is built by a run that changes test files only, a `store` claim may stand uncited, and a
   datastore skill may write a schema in another language. The scope of that equality has to say
   what these cases count as.
6. **Renamed ids.** The Factory's id-map rewrite updates citations when a unit's id changes. It has
   to update openings the same way.
7. **D7's pointer and its validity**, as above.

## Consequences

- `_references/claim-references.md` is the one home of both forms, and `derived-contract.md`,
  `authority.md` and the config format link to it.
- `inspire-code-typescript` tells a unit's agent to write regions. Code in another language, the
  Swift and Kotlin of the shipped profiles included, carries no region until a grammar covers it.
- No validator under `.inspire/bin/` reads a citation or a region. The Factory's reader does, and a
  Factory release without that reader treats a region as two comments.
- An existing knowledge base changes nothing, and built code without regions stays valid for
  INSPIRE. What the Factory requires of built code is the Factory's to state.

## Alternatives considered

- **Infer the implementation from the tests.** Following every import relates an integration test
  to most of the application, and executed code includes setup and other claims' logic. An exact
  inference is not demonstrated, so it stays a later investigation (D2).
- **A separate map file from claim to files and symbols.** A second place to maintain beside the
  code. Such an object is at most the index a reader derives from the regions.
- **Implementation claims as requirements of their own.** Two definitions of one behaviour. D1
  keeps one.
- **Mark whole functions.** A function can implement several claims, and a claim can need part of
  one. D2 marks regions.
