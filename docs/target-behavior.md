# Target behavior

[Documentation entry point](README.md) · [Acceptance scenarios](acceptance-scenarios.md)

These are bounded improvements to existing workflows, **not implemented
changes or silently approved requirements**. Historical import and compatible
export remain required scope. Preserve formulas, fixed winds, progression,
competition ranks, full tie awards and metric denominators.

Priorities: **P0** protects recording/compatibility correctness; **P1** clarifies
existing feedback and usability. Acceptance IDs refer to proposed target cases
unless explicitly described as preserved.

<a id="TARGET-IMPORT"></a>
## TARGET-IMPORT: validate and isolate workbook failures (P0)

| Item | Specification |
| --- | --- |
| Evidence | Import/export layouts and failure boundaries in [Excel compatibility](excel-compatibility.md#COMP-IMPORT) |
| Current | Reads sheets positionally, assigns an 11-column layout; 13-column exports fail after reading, aborting analysis |
| Proposed | Support both required layouts by exact named fields; validate a file fully before adding any of its records; isolate read and transformation failures; report filename, cause and remedy |
| Rationale | Analyze both existing recordings and newly played sessions without corrupt or partial records |
| Compatibility impact | Historical values/files unchanged; 13-column files become analyzable; reordered named sheets can be accepted; mislabeled or ambiguous data is rejected rather than reinterpreted |
| Decision status | 11/13-column support required; strict validation and per-file recovery recommended, with inconsistency policy unresolved |
| Acceptance | [AC-IMPORT](acceptance-scenarios.md#AC-IMPORT), [AC-IMPORT-ERRORS](acceptance-scenarios.md#AC-IMPORT-ERRORS), [AC-ROUNDTRIP](acceptance-scenarios.md#AC-ROUNDTRIP) |

Do not silently skip a file and report complete success. If valid files remain,
create a partial dashboard and explicitly list rejected files. If none remain,
provide errors and no misleading empty dashboard.

<a id="TARGET-CHRONOLOGY"></a>
## TARGET-CHRONOLOGY: correct cross-session timeline ordering (P0)

| Item | Specification |
| --- | --- |
| Evidence | [METRIC-TIMELINE](analytics.md#METRIC-TIMELINE), reproduced with older session ID `z` and newer ID `a` |
| Current | Initial date sort is overridden by lexically sorted session/play group numbers |
| Proposed | Parse session starts as offset-aware instants; order sessions by start instant, deterministic filename tie-breaker, then session-local play index; assign continuous indices from that order |
| Rationale | The timeline should describe progression over time, not hash order |
| Compatibility impact | Intermediate cumulative values/x order change; final totals, all-session reset semantics and other metric definitions do not |
| Decision status | Recommended correction; missing/equal timestamp policy requires explicit selection |
| Acceptance | [AC-CHRONOLOGY](acceptance-scenarios.md#AC-CHRONOLOGY) |

Do not use historical copied play endpoints to invent intra-session timing.
One observed play remains one continuous index.

<a id="TARGET-IDENTITY"></a>
## TARGET-IDENTITY: prevent ambiguous players and sessions (P0)

| Item | Specification |
| --- | --- |
| Evidence | [DOMAIN-IDENTITY](product-and-domain.md#DOMAIN-IDENTITY); live `(name, wind)` versus name-only export, hash-only session IDs |
| Current | Duplicate names accepted, running totals/ranks can collapse, cross-file names are merged; hash collisions unhandled |
| Proposed | Preserve fixed-wind player identity internally; require unique effective names within a session, including generated defaults; detect conflicting imported names/IDs instead of merging silently; keep source identity/provenance |
| Rationale | Protect four-player scores and one-to-many analysis joins |
| Compatibility impact | No new workbook columns required; new duplicate-name setups rejected/clarified; ambiguous historical files reported, not rewritten; global name grouping remains the baseline |
| Decision status | Recommended within-session uniqueness; cross-session alias/identity rules and replacement ID strategy unresolved |
| Acceptance | [AC-IDENTITY](acceptance-scenarios.md#AC-IDENTITY) |

Do not add a global player registry, infer that equal names always mean the same
person, or split existing aggregate identities without an accepted decision.

<a id="TARGET-CONFIRM"></a>
## TARGET-CONFIRM: truthful, one-shot review (P0)

| Item | Specification |
| --- | --- |
| Evidence | [FLOW-ENTRY](application-flows.md#FLOW-ENTRY) and [FLOW-SUMMARY](application-flows.md#FLOW-SUMMARY) |
| Current | Calculation already applies points; “apply” confirmation only records timing/progression; no explicit repeat guard |
| Proposed | Prefer preserving the current commit point, relabel confirmation as continuing/confirming the review, and ensure submission/confirmation are one-shot per play |
| Rationale | Avoid implying undo/edit capability or adding the same points/progression twice |
| Compatibility impact | No scoring, workbook shape or normal progression change; repeat dispatch cannot duplicate a play or advance twice |
| Decision status | Recommended one-shot guard and honest wording; moving commit to confirmation is unresolved and not required |
| Acceptance | [AC-REVIEW](acceptance-scenarios.md#AC-REVIEW), [AC-ONE-SHOT](acceptance-scenarios.md#AC-ONE-SHOT) |

Do not add editing/undo as part of this correction. A deferred-commit design
would require explicit pending state and changed timestamp/exit semantics;
it is not silently interchangeable with the current flow.

<a id="TARGET-SAVE"></a>
## TARGET-SAVE: recoverable, safe saving (P0)

| Item | Specification |
| --- | --- |
| Evidence | [FLOW-SAVE](application-flows.md#FLOW-SAVE) |
| Current | No in-progress guard; input disabled before writing and not restored on failure; possible partial files; unvalidated paths/extensions |
| Proposed | Validate a filename within the selected folder, append one extension, protect existing recordings, allow only one save in progress, make successful publication atomic where supported, restore editable retry state on failure |
| Rationale | Preserve completed scores while enabling a genuine retry |
| Compatibility impact | Excel contract unchanged; separator/absolute-path names rejected; `.xlsx` suffix not duplicated; existing files still not overwritten |
| Decision status | Recommended; retain current normal defaults and no-overwrite policy |
| Acceptance | [AC-SAVE](acceptance-scenarios.md#AC-SAVE), [AC-SAVE-FAILURE](acceptance-scenarios.md#AC-SAVE-FAILURE) |

Report the failed operation/path and next action. Keep completed session data
available. A failed save must not set the saved flag, open final statistics or
leave an apparently completed recording at the destination.

<a id="TARGET-INPUT"></a>
## TARGET-INPUT: bounded computation and useful errors (P0)

| Item | Specification |
| --- | --- |
| Evidence | [SCORE-CALCULATED](scoring-rules.md#SCORE-CALCULATED) and score submission validation |
| Current | UI checks the threshold after exponentiation; no explicit exponent bound; large-score wording does not explain how to recover |
| Proposed | Validate integer inputs and wind completeness, calculate/reject safely without enormous intermediates, and explain the offending player/field and maximum calculated value |
| Rationale | Preserve acceptance threshold while avoiding avoidable computation stalls |
| Compatibility impact | Preserve all ordinary legal inputs, zeros and threshold equality; settlement/cumulative values may exceed the threshold; no new payout cap |
| Decision status | Recommended safe equivalent calculation; any new doubling/input-length limit requires a decision |
| Acceptance | [AC-INPUT](acceptance-scenarios.md#AC-INPUT), [AC-SAFE-INPUT](acceptance-scenarios.md#AC-SAFE-INPUT) |

A zero gross value must remain zero without computing an enormous power.
Do not change the underlying formula or impose a speculative Mahjong limit.

<a id="TARGET-TIME"></a>
## TARGET-TIME: accurate timestamp provenance (P1)

| Item | Specification |
| --- | --- |
| Evidence | [COMP-TIME](excel-compatibility.md#COMP-TIME) |
| Current | Historical importer repeats session bounds as every play's times; current exporter captures processing-to-confirmation times |
| Proposed | Preserve actual exported endpoints, represent missing historical play times as unknown or explicitly session-bound copies, and expose provenance when presenting them |
| Rationale | Prevent fabricated duration/chronology claims |
| Compatibility impact | No historical edits; existing score/metric formulas unaffected; any newly measured actual play-start policy changes timing semantics and needs approval |
| Decision status | Recommended provenance; actual play-start trigger and naive-time policy unresolved |
| Acceptance | [AC-TIME](acceptance-scenarios.md#AC-TIME) |

<a id="TARGET-TIES"></a>
## TARGET-TIES: display all first-place players (P1)

| Item | Specification |
| --- | --- |
| Evidence | Completion headline picks first rank-1 row; [SCORE-RANK](scoring-rules.md#SCORE-RANK) preserves other tied ranks |
| Current | One name declared winner despite first-place ties |
| Proposed | Name all tied rank-1 players, keeping competition ranks and full placement awards |
| Rationale | Accurate feedback without changing the game |
| Compatibility impact | Headline only; score/rank/award/wind-rate definitions unchanged |
| Decision status | Recommended |
| Acceptance | [AC-TIE-DISPLAY](acceptance-scenarios.md#AC-TIE-DISPLAY) |

<a id="TARGET-FOLDER"></a>
## TARGET-FOLDER: actionable folder recovery (P1)

| Item | Specification |
| --- | --- |
| Evidence | [FLOW-FOLDER](application-flows.md#FLOW-FOLDER) |
| Current | Picker failures printed; creation exceptions propagate; setting a path does not prove directory/writability |
| Proposed | Validate the selected recording location at the appropriate operation, report creation/selection failures, retain prior usable selection and allow retry |
| Rationale | Avoid entering a misleading ready state before play or analysis |
| Compatibility impact | Default folder name and normal navigation unchanged; no storage technology selected |
| Decision status | Recommended |
| Acceptance | [AC-FOLDER-FAILURE](acceptance-scenarios.md#AC-FOLDER-FAILURE) |

<a id="TARGET-OPEN"></a>
## TARGET-OPEN: distinguish generation from external opening (P1)

| Item | Specification |
| --- | --- |
| Evidence | Mode opening uses a Windows-specific call; final opening is platform-dispatched but has silent/no-catch paths |
| Current | Opening can fail after successful generation and produce a generic evaluation error; folder opening may silently do nothing or propagate |
| Proposed | Use an appropriate opening mechanism for the host, report missing paths or launch failures, retain the generated/saved path and allow a separate retry/manual open |
| Rationale | A useful file should not be reported as never created merely because the viewer failed |
| Compatibility impact | No changes to Excel/HTML metric content; improve platform feedback only |
| Decision status | Recommended |
| Acceptance | [AC-OPEN](acceptance-scenarios.md#AC-OPEN) |

<a id="TARGET-ANALYSIS-UX"></a>
## TARGET-ANALYSIS-UX: reliable analysis state and chart presentation (P1)

| Item | Specification |
| --- | --- |
| Evidence | [FLOW-ANALYZE](application-flows.md#FLOW-ANALYZE), [METRIC-INTERACTION](analytics.md#METRIC-INTERACTION) |
| Current | Scheduled work can block UI; other navigation remains available; fixed-height result list; CDN rendering and duplicate page/div IDs |
| Proposed | Keep loading responsive, prevent conflicting actions, show complete accessible per-file results, use unique page/chart IDs, and state any viewer/network requirement explicitly |
| Rationale | Prevent ambiguous “loading” and inaccessible results without adding new analytical features |
| Compatibility impact | Metric observations, filters, formulas and button scope unchanged; HTML markup can differ |
| Decision status | Recommended; offline packaging requires selection; preserve the specified box statistics |
| Acceptance | [AC-ANALYSIS-STATE](acceptance-scenarios.md#AC-ANALYSIS-STATE), [AC-CHARTS](acceptance-scenarios.md#AC-CHARTS) |

<a id="decisions"></a>
## Unresolved decisions

These are not blockers to documenting the faithful baseline. They are explicit
choices an improved rebuild must record before changing behavior.

| ID | Question | Recommended bounded default |
| --- | --- | --- |
| DECISION-COMMIT | Keep commit at calculation or move it to summary confirmation? | Keep current point, clarify wording and guard repeats |
| DECISION-IDENTITY | Should same names across files still aggregate? How should duplicate names/aliases be resolved? | Keep exact-name aggregation for unambiguous history; report ambiguity; no alias registry |
| DECISION-SESSION-ID | How should renamed files/content duplicates/hash collisions be identified? | Use collision-safe internal joins with source provenance; do not silently merge or deduplicate content |
| DECISION-INVALID-HISTORY | Reject inconsistent saved formulas/ranks, or allow explicitly flagged analysis? | Reject inconsistent file with actionable report; never recalculate it invisibly |
| DECISION-NAIVE-TIME | What timezone applies to naive/native date values? | Reject for chronology unless operator explicitly supplies a policy; preserve raw value |
| DECISION-EQUAL-TIME | How should missing/equal session starts order? | Equal: filename tie-breaker; missing: report before chronological analysis |
| DECISION-PLAY-TIME | What event would represent real play start in a future correction? | Retain processing/confirmation semantics and label them honestly |
| DECISION-INPUT-LIMIT | Add text/exponent limits beyond the current calculated-score threshold? | Avoid new business limits; evaluate safely |
| DECISION-OFFLINE | Require generated dashboards to render without network? | State the current network requirement; embedding assets is a bounded optional reliability improvement |

Box statistics are defined in
[METRIC-DISTRIBUTION](analytics.md#METRIC-DISTRIBUTION) from inspected renderer
defaults. They are preserved semantics, not an unresolved choice of a new
percentile convention.

## Optional ideas (non-binding)

Separate dashboard detail pages/filters, editing/undo, autosave/resume, cloud
sync and a player registry are larger features outside this rebuild scope.
They must not appear in required acceptance gates or be inferred from old
plans. This document neither implements nor selects them.
