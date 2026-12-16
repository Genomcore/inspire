# Android test-authoring conventions

The authoring detail behind `## Test conventions` in [`SKILL.md`](../SKILL.md).

The sections between `base:start` and `base:end` markers are the development team's
Android testing rules, imported by `plugin/scripts/import-base.sh` and never edited by hand.
Text outside the markers is INSPIRE's own, and so is [`SKILL.md`](../SKILL.md): where
either differs from an imported section, INSPIRE's text wins.

<!-- base:start android/tdd/SKILL.md#Test Structure: GIVEN / WHEN / THEN sha256:faa2138b13051cb5ee042281f4d00c90ff9979c5020270ee167fa5a15b414182 -->
## Test Structure: GIVEN / WHEN / THEN
<!-- base:end -->

<!-- base:start android/tdd/SKILL.md#Test Structure: GIVEN / WHEN / THEN/MockK example sha256:a6c64f32d3c8beb7ba0335dcf7c3ca89f1835dd42ba3b977d8023ace6be1b66e -->
### MockK example
```kotlin
@Test
fun `should return user when found by id`() {
    // GIVEN
    val userId = "user-123"
    val expectedUser = UserMother.random(id = userId)
    coEvery { repository.findById(userId) } returns expectedUser

    // WHEN
    val result = runTest { viewModel.loadUser(userId) }

    // THEN
    assertEquals(expectedUser, result)
    coVerify(exactly = 1) { repository.findById(userId) }
}
```
<!-- base:end -->

<!-- base:start android/tdd/SKILL.md#Test Structure: GIVEN / WHEN / THEN/Mockito example sha256:291048ac92b1ea8f2fa23251f45d12d4d31f84929bbc32a0be846ecabaf4f727 -->
### Mockito example
```kotlin
@Test
fun `should return user when found by id`() {
    // GIVEN
    val userId = "user-123"
    val expectedUser = UserMother.random(id = userId)
    whenever(repository.findById(userId)).thenReturn(expectedUser)

    // WHEN
    val result = runTest { viewModel.loadUser(userId) }

    // THEN
    assertEquals(expectedUser, result)
    verify(repository, times(1)).findById(userId)
}
```
<!-- base:end -->

<!-- base:start android/tdd/SKILL.md#Testing Layers sha256:bdf3b6eae78e4fb73002ba96320c577f39e475a0c3eed1b5e0ceac93da8bc830 -->
## Testing Layers

| Layer | Framework | Mock Strategy |
|-------|-----------|---------------|
| ViewModel / StateMachine | JUnit 5 + MockK or Mockito | Mock repository, use TestDispatcher |
| Repository | JUnit 5 + MockK or Mockito | Mock DataSource/API |
| Use Case | JUnit 5 + MockK or Mockito | Mock repository |
| Compose UI | Compose Testing | Use `createComposeRule()` |
| Fragments/Activities | Espresso | Use `launchFragmentInContainer` |
<!-- base:end -->

<!-- base:start android/tdd/SKILL.md#Coroutine Testing sha256:8ba9051e1454b6b9d081f72d74dc08f0a16c9aa9906f2dcfdcc9e4647e1d3a31 -->
## Coroutine Testing

```kotlin
@Test
fun `should emit loading then success`() = runTest {
    // GIVEN
    coEvery { repo.getData() } returns testData

    // WHEN
    viewModel.loadData()

    // THEN
    val states = viewModel.uiState.take(2).toList()
    assertEquals(UiState.Loading, states[0])
    assertEquals(UiState.Success(testData), states[1])
}
```
<!-- base:end -->

<!-- base:start android/tdd/SKILL.md#Commands sha256:5d6db7a31ef96595dc1bdbb9d85ed576709351850bc120ede1ceb949447dd68e -->
## Commands

```bash
./gradlew test                        # Unit tests
./gradlew testDebugUnitTest           # Debug variant only
./gradlew connectedAndroidTest        # Instrumented tests
./gradlew jacocoTestReport            # Coverage
```
<!-- base:end -->
