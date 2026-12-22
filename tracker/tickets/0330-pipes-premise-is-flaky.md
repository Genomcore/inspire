---
id: 0330-pipes-premise-is-flaky
title: "0330 — the pipe test's premise depends on timing and fails CI at random"
created: 2026-12-22
updated: 2026-12-22
reporter: "@irene.gonzalez"
closed_by: null
closed_at: null
epic: follow-up
size: S
importance: Mid
skills: []
status: Open
blocked_by: []
related_to: []
---

## Origin

CI of inspire#249 (INSPIRE 0.33.0), 2026-12-22. Suite 3/4 failed on
`plugin/test/shipped/01-pipes-read-to-the-end.sh` with
`FAIL premise: grep -q after an early match fails under pipefail on a large writer`.
The PR did not touch the test or the pipe it proves, the same file passed on the
branch's previous run and locally, and a rerun of the failed jobs passed with no change.

## Description

### What happens today

- The file first proves the mechanism it guards against
  (`0180-sigpipe-in-scripts`): under `pipefail`, `printf "%s\n" "$big" | grep -q "^x"`
  fails, because `grep -q` exits at the match on the first line and the writer gets
  SIGPIPE once its output outgrows the 64 KiB pipe buffer.
- `$big` is about 80 KB written by one `printf`. Whether the writer is still writing
  when `grep -q` exits depends on scheduling: when `grep` drains the pipe before it
  exits, or the kernel takes the whole write before `grep` reads, the pipeline
  succeeds and the premise fails.
- A failing premise fails the file and the CI job, so any PR can fail at random on a
  test of a script it never touched.

### What this ticket asks for

- The premise holds on every run: the writer is still writing, whatever the timing,
  when `grep -q` exits. For example, a writer that never ends on its own (`yes x`), so
  SIGPIPE is the only way it stops.
- The two `check`s that follow (a `grep` that reads everything, an `awk` that exits in
  `END`) keep proving that a full reader holds on a writer of the same kind; a writer
  that never ends needs a bound there (`yes x | head -n 20000`, or a fixed size well
  above the buffer written in several writes).
- No change to the scan of shipped scripts, which is what the file holds every script to.

## Acceptance criteria

- [ ] The premise passes 200 runs in a row on macOS and on the CI runner
      (`for i in $(seq 200); do bash plugin/test/shipped/01-pipes-read-to-the-end.sh >/dev/null || echo fail; done`).
- [ ] The premise still fails if `pipefail` is removed from its pipeline, so it still
      proves the mechanism and not just that the writer was killed.
- [ ] The file's other assertions are unchanged in number and in what they check.

## Notes

- Same kind of defect as INSPIRE Factory's `0300-check-order-test-is-flaky`: a test that
  expects one timing of two things that run at the same time.
- No INSPIRE Factory work, and nothing shipped changes: only a file under `plugin/test/`.
