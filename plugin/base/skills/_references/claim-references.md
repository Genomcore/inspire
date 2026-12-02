# Claim references — how a test and the code name a claim

A test and the code that implements a requirement both name it by one id: the
claim's. This file owns the two forms that name a claim, the TypeScript grammar of
the form the code carries, and what a reader reports about each. What a claim's id
and fingerprint are derived from is [`derived-contract.md`](derived-contract.md)'s.

## The claim

A **claim** is one requirement a unit makes, as its derived contract lists it:
`{ "id", "oracle", "fingerprint" }`.

- **The id is the claim.** There is one claim per id, and a test and the code name
  that same id. The code has no claims of its own: a requirement that only the
  implementation states is not a claim.
- **The fingerprint is the claim's revision.** It changes when the claim's derived
  content changes, and the id stays. A reference carries the fingerprint of the
  revision its author checked the test or the code against.
- **A claim belongs to one unit, and the unit to one file.** The unit's kind and id
  identify it, and the contract's `unit.path` names the `.md` file that defines it.
  A unit whose file moves keeps its claims while its kind and id stay the same.

## Two forms

| | citation | region |
|---|---|---|
| lives in | a test file | an implementation file |
| form | `@claim <id> <fingerprint>` | `@claim-begin <id> <fingerprint>` … `@claim-end` |
| names | the test case directly below it | the code between its two directives |
| declares | that test case asserts the claim | that code implements the claim |

The directive tells the two forms apart, so a directory that holds both tests and
code is read correctly. Each occurrence of either form is a **reference**.

**Copy the id and the fingerprint from the contract, as one pair.** Never compute a
fingerprint, shorten it or take it from another claim. Change the fingerprint of a
reference only after reading the claim as it is now together with the test or the
code under that reference. Nothing updates a fingerprint automatically.

## A citation

A citation is a line comment that carries `@claim`, one claim's id and its
fingerprint, and nothing after the fingerprint:

```ts
// @claim auth.user.create/step/B1 sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
// @claim auth.user.create/step/B2 sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
it('stores the user and returns its id', async () => {
  // …
})
```

- **A citation belongs to the test case directly below it.** So does a block of
  citations on consecutive lines: the test case above asserts both claims, and
  carries one citation for each.
- **A citation with no test case directly below it belongs to no test.** A reader
  never assigns it to a test case further down the file.

## A region

A region exists only in a language this file gives a grammar for. That language is
TypeScript, in `//` comments.

### The two directives

```text
// @claim-begin <id> sha256:<64 lowercase hexadecimal digits>
// @claim-end
```

- Each directive is a line comment alone on its line. Indentation before it and
  spaces or tabs after it are allowed.
- The content of the comment is exactly one of the two forms above.
- Only a comment of the language is a directive. The same text inside a string or a
  template literal is not one.
- An opening names one claim: one id and its fingerprint. The last token is the
  fingerprint. The id is the text between `@claim-begin` and the fingerprint, and
  the spaces inside it stay as the contract writes them.

### Bounds

```ts
function createUser(input: CreateUserInput) {
  const candidate = normalize(input)
  // @claim-begin auth.user.create/step/B1 sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
  const user = insertUser(candidate)
  // @claim-end
  return user
}
```

- The body starts after the opening and ends before the closing, in the same file.
- The body holds code. A region with nothing between its directives is an error.
- The body is one or more whole syntactic elements, consecutive and under the same
  parent: statements of one block, or members of one class. A region never cuts an
  element in two, and it can be smaller than a function.

### Several claims, several regions

Openings on consecutive lines form **one** region, which starts at the first
opening and names every claim its openings name. One closing ends it:

```ts
// @claim-begin auth.user.create/step/B1 sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
// @claim-begin auth.user.create/step/B2 sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
const user = insertUser(candidate)
// @claim-end
```

A claim may have several regions, in one file or in several. Each region carries
its own opening, with the same id and the same fingerprint.

### Nesting and overlap

An opening inside a body starts a child region. Each closing ends the innermost
open region, and the child's code is inside both:

```ts
// @claim-begin auth.user.create/step/B1 sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
const user = insertUser(candidate)
// @claim-begin auth.user.create/step/B2 sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
recordCreation(user)
// @claim-end
publishCreation(user)
// @claim-end
```

The first `@claim-end` closes `B2`, and the second closes `B1`.

Two claims that share only part of their code take three consecutive regions: the
first claim alone, both together, then the second alone.

```ts
// @claim-begin auth.user.create/step/B1 sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
const candidate = normalize(input)
// @claim-end
// @claim-begin auth.user.create/step/B1 sha256:aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa
// @claim-begin auth.user.create/step/B2 sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
const user = insertUser(candidate)
// @claim-end
// @claim-begin auth.user.create/step/B2 sha256:bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb
recordCreation(user)
// @claim-end
```

## What a reader reports

A reader reports every finding with its file and line. The findings are three
separate classes:

| class | found by | the finding |
|---|---|---|
| **syntax error** | reading the file alone | a directive that fits neither form; one id twice in the openings of one region; an empty region; a region that cuts a syntactic element; a region directive inside a test case; openings and closings that do not pair |
| **unknown id** | checking the reference against the contracts | the reference is well formed and no claim carries its id |
| **stale fingerprint** | checking the reference against the contracts | the claim exists and its current fingerprint differs from the one the reference carries |

A region with a syntax error declares nothing. When the openings and closings of a
file do not pair, the reader reports the file and reads no region from it.

```ts
// @claim-begin auth.user.create/step/B1
// @claim-begin auth.user.create/step/B1 sha256:5D41402A
// @claim-end of the insert
```

All three are syntax errors: the first opening carries no fingerprint, the second
carries one that is not 64 lowercase hexadecimal digits, and the closing carries
text after `@claim-end`.

```ts
// @claim-begin auth.user.create/step/B9 sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc
const user = insertUser(candidate)
// @claim-end
// @claim-begin auth.user.create/step/B1 sha256:cccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccccc
recordCreation(user)
// @claim-end
```

Both regions are well formed. The contracts list no `B9`, and they list `B1` with the
fingerprint of the examples above, so the first is an unknown id and the second a
stale fingerprint.

**The check is per occurrence.** A reader compares each reference with the current
fingerprint of its claim. Two regions that carry the current fingerprint do not
clear a third that carries an earlier one, and a citation that carries no
fingerprint is reported like a stale one.

## What a reference proves

A reference is a declaration by whoever wrote it:

- a citation declares that a test case asserts a claim;
- a region declares that a piece of code implements a claim;
- a current fingerprint declares that the author checked that one occurrence
  against the claim's current revision.

A declaration is not an observation, and no reader reports one as the other. A
citation does not prove that the assertions of its test demonstrate the claim. A
citation and a region with the same id do not prove that the test runs the region,
and neither does a test that reaches the function around it. Only a run of that
test observes which code it executes, and only the test's assertions check the
behaviour.
