# Acceptance-to-test map

This ledger points to checks that exist in the repository. A mapped test is not
release evidence until the test passes in the required environment. Packaged
platform acceptance is tracked separately under **Open acceptance**.

| Acceptance / contract                           | Checked-in executable evidence                                                                                                                                                        | Status                                                                                             |
| ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------- |
| AC-INPUT, AC-SAFE-INPUT                         | `unit/domain/scoring.test.ts`: blank/zero semantics, score limit, huge exponent                                                                                                       | Implemented; run full gate                                                                         |
| AC-TRANSFER, AC-ZERO-EQUAL                      | `unit/domain/scoring.test.ts`: wind/winner settlements, exact deltas, zero-sum                                                                                                        | Implemented; run full gate                                                                         |
| AC-CUMULATIVE, AC-RANK-AWARDS                   | `unit/domain/scoring.test.ts`, `unit/domain/session.test.ts`: totals, competition ranks, tied awards                                                                                  | Implemented; run full gate                                                                         |
| AC-PROGRESSION, AC-REVIEW, AC-ONE-SHOT          | `unit/domain/session.test.ts`: submit/confirm timing, progression, repeated commands                                                                                                  | Implemented; run full gate                                                                         |
| AC-IDENTITY, AC-TIE-DISPLAY                     | `unit/domain/session.test.ts`: distinct names, all first-place finishers                                                                                                              | Implemented; run full gate                                                                         |
| AC-FOLDER, AC-RESET                             | `unit/services/folders.test.ts`, `unit/session-controller.test.ts`                                                                                                                    | Implemented; run full gate                                                                         |
| AC-FOLDER-FAILURE                               | `unit/services/folders.test.ts`: missing path and non-directory rejection                                                                                                             | Partial; creation failure and preservation of a prior selection remain untested                    |
| AC-TIME                                         | `unit/services/excel-workbooks.test.ts`: offset-aware 3,661-second duration, 13-column timing, historical unknown play times                                                          | Partial; blank endpoints and additional malformed/reversed endpoint cases remain                   |
| Preferences, IPC and command gates              | `unit/desktop-api.test.ts`, `unit/services/preferences.test.ts`, `unit/operation-gate.test.ts`                                                                                        | Implemented; packaged recovery remains open                                                        |
| Utility process lifecycle and analytics offload | `unit/utility-jobs.test.ts`: result, failure, exit, timeout, shutdown, analytics response validation                                                                                  | Implemented; packaged worker-failure acceptance remains open                                       |
| Workbook discovery and import/export            | `unit/services/workbook-candidates.test.ts`, `unit/services/excel-workbooks.test.ts`, `fixtures/excel-workbooks.ts`                                                                   | Implemented; supported-platform publication acceptance remains open                                |
| AC-IMPORT-ERRORS                                | `unit/services/excel-workbooks.test.ts`: malformed OOXML, missing sheet, invalid timestamp, formula contradiction, `.xls`/lock files                                                  | Partial; remaining structural, identity, numeric, and timestamp cases are listed below             |
| AC-METRICS, AC-WIND-TIES, AC-CHRONOLOGY         | `unit/analytics/metrics.test.ts`: values, denominators, ties, UTC ordering, precision, chronology blockers                                                                            | Implemented; unknown timestamps block the timeline while other metrics include all loaded sessions |
| AC-ANALYSIS                                     | `unit/services/excel-workbooks.test.ts`, `unit/services/workbook-candidates.test.ts`, `e2e/recording.spec.ts`: direct-child discovery, empty/all-invalid reports, successful analysis | Partial; loaded-plus-rejected E2E reporting remains open                                           |
| AC-SAVE, AC-SAVE-FAILURE, AC-OPEN               | Workbook and folder service unit tests; `e2e/recording.spec.ts` covers report open retry                                                                                              | Partial; packaged save/open failure cases remain open                                              |
| AC-CHARTS                                       | `unit/analytics/charts-and-report.test.ts`; chart switch, offline report, replacement and open retry in `e2e/recording.spec.ts`                                                       | Partial; all hover/legend/zoom/reset/image-export controls need acceptance                         |
| AC-ANALYSIS-STATE                               | `unit/operation-gate.test.ts`, `unit/utility-jobs.test.ts`, `e2e/recording.spec.ts`: job progress plumbing and blocking                                                               | Partial; progress visibility, duplicate UI actions and recovery states need end-to-end acceptance  |
| AC-SETUP, AC-REVIEW, AC-COMPLETE, AC-RESET      | `e2e/recording.spec.ts`: keyboard-driven complete round, recent-name option selection, save, restart, analysis                                                                        | Partial; packaged journey, focus and resize/theme checks remain open                               |
| Renderer isolation                              | `e2e/scaffold.spec.ts`: app shell and no Node access from renderer                                                                                                                    | Implemented; run full gate                                                                         |

The scoring fixture is `fixtures/scoring-contract.json`. Preserved acceptance IDs
are defined in `docs/acceptance-scenarios.md`; recommendations are covered only
when explicitly accepted in the repository migration plan.

## Open acceptance

- Confirm the complete preserved/accepted case inventory against
  `docs/acceptance-scenarios.md`; add or link tests for every uncovered case.
- Exercise installed and portable Windows builds and Linux AppImage in clean
  supported environments without developer runtimes.
- Verify Ubuntu 22.04/24.04 and Debian 12 runtime requirements, writable paths,
  offline launch, save/restart, analysis and report opening.
- Exercise packaged import/save denial, collision/retry, preference-write
  warning, malformed/all-invalid folders, worker failure and duplicate commands.
- Add import cases for missing/duplicate player-wind rows, conflicting play
  identities, invalid numeric/wind cells, contradictory standings, and reversed
  play timestamps.
- Verify keyboard-only operation, suggestion selection, focus restoration,
  accessible controls/errors, both themes, resizing and remaining chart controls.
- Confirm actual native CI results; workflow configuration alone is not evidence.
