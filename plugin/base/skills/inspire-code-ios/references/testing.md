# iOS test-authoring conventions

The authoring detail behind `## Test conventions` in [`SKILL.md`](../SKILL.md).

The sections between `base:start` and `base:end` markers are the development team's
iOS testing rules, imported by `plugin/scripts/import-base.sh` and never edited by hand.
Text outside the markers is INSPIRE's own, and so is [`SKILL.md`](../SKILL.md): where
either differs from an imported section, INSPIRE's text wins.

<!-- base:start ios/tdd/SKILL.md#Swift Testing Framework sha256:f8c375bd263c9d0cba33253ee47f171bfe3bedeebc190d21f0f278fb03d77c25 -->
## Swift Testing Framework

```swift
import Testing
@testable import MyModule

@Suite("Feature Name Tests")
struct FeatureTests {

    @Test("Should return localized welcome message")
    func testWelcomeLocalization() {
        let welcome = String(localized: "welcome")
        #expect(!welcome.isEmpty)
        #expect(welcome != "welcome")
    }

    @Test("Should handle missing key gracefully")
    func testMissingKey() {
        let result = String(localized: "nonexistent.key")
        #expect(result == "nonexistent.key")
    }

    @Test("Item count formats correctly", arguments: [
        (0, "No items"),
        (1, "1 item"),
        (5, "5 items")
    ])
    func testPluralization(count: Int, expected: String) {
        let result = formatItemCount(count)
        #expect(result == expected)
    }
}
```
<!-- base:end -->

<!-- base:start ios/tdd/SKILL.md#Test Rules sha256:0d00651ab3bd6766ad4749a3644a755b7d36f9a7675ab280400e8c3be91f1b0d -->
## Test Rules

- `#expect` for assertions, `#require` for unwrapping optionals
- Arrange-Act-Assert pattern
- Test behavior, not implementation
- Edge cases: empty strings, nil, boundaries, different locales
- Keep tests fast (< 1 second each)
- Descriptive test names using `@Test("description")`
<!-- base:end -->

<!-- base:start ios/tdd/SKILL.md#Commands sha256:7f5ea10eac399319ea378ccf6853c17e83564efee2a4ba80a2d7608474994456 -->
## Commands

```bash
swift test                          # All tests
swift test --filter testName        # Specific test
swift test --enable-code-coverage   # With coverage
swift test --parallel               # Parallel execution
```
<!-- base:end -->
