# MyJongg behavioral specification

This is the English, tooling-neutral specification for rebuilding MyJongg.
It covers the existing product, its scoring and analysis semantics, historical
Excel compatibility, and bounded recommendations for improving existing workflows.
No replacement application is implemented by these documents.

## Reading order

| Order | Document | Use |
| --- | --- | --- |
| 1 | [Product and domain](product-and-domain.md) | Scope, terminology, identity and invariants |
| 2 | [Logical data model](data_structure.md) | State, persisted records and analysis entities |
| 3 | [Scoring rules](scoring-rules.md) | Formulas, progression, ties and worked examples |
| 4 | [Application flows](application-flows.md) | Every active screen, action and transition |
| 5 | [Excel compatibility](excel-compatibility.md) | Exact workbook schemas and import/export requirements |
| 6 | [Analytics](analytics.md) | All eight active charts and their interactions |
| 7 | [Target behavior](target-behavior.md) | Proposed corrections and unresolved decisions |
| 8 | [Acceptance scenarios](acceptance-scenarios.md) | Tool-independent behavioral checks |
| 9 | [Source map](source-map.md) | Evidence, coverage, verification and limitations |

The set is self-contained: source links provide traceability, not missing
definitions that a rebuild agent must reverse-engineer.

## Status and precedence

Every rule/flow/metric has a stable ID. Acceptance IDs begin with `AC-`;
recommendations begin with `TARGET-`. Section anchors match these IDs.

| Status | Meaning |
| --- | --- |
| **Verified current behavior** | Observed in the current source; the evidence label distinguishes source-only from execution-verified |
| **Required preserved behavior** | A rebuild requirement, especially scoring, progression, tie awards, metric definitions and historical compatibility |
| **Recommended target change** | A proposed correction to an existing workflow; not implemented or implicitly approved |
| **Optional idea** | Non-binding and outside the required rebuild |
| **Unresolved decision** | Requires product input before choosing among materially different behaviors |

“Verified” does not imply GUI testing. **Source-only** means traced through
reachable application code and UI declarations. **Execution-verified** means a
focused local execution checked the specific claim. All proposed acceptance
scenarios are requirements, not a claim that the current app passes them.

For a faithful baseline, use required preserved rules and the documented current
flows. For an improved rebuild, explicitly record which recommendations are
accepted; only those recommendations override corresponding current defects.
Unresolved decisions must not silently become new scoring, identity or metric
rules. Formula definitions live in the scoring document; physical field order
lives in the Excel document; analytics definitions live in the analytics document.
Historical plans, old data-model prose and manual scripts are not authorities.

## Suggested rebuild sequence

1. Implement the four-wind domain, exact scoring, competition ranking and lifecycle.
2. Validate the numeric cases before connecting a UI or storage.
3. Implement the complete play flow with explicit commit/confirmation timing.
4. Implement Excel reading for both documented layouts, plus compatible export.
5. Implement normalized analysis entities and the eight metrics without changing
   denominators or grouping. Decide the chronology correction explicitly.
6. Connect folder selection, save/retry, analysis reports and external opening.
7. Apply accepted reliability recommendations and run their acceptance scenarios.

This order does not prescribe a language, UI framework, database, hosting
platform, API architecture or deployment model.

## Completion gates

- Cover every row of the [source map](source-map.md) and every preserved acceptance
  case; record accepted target cases separately.
- Reproduce the scoring tables, zero-sum transfers, cumulative totals,
  competition ties, placement awards and North-wind termination.
- Import historical 11-column and current-export 13-column workbooks without
  changing source files; export the exact sheet/header contracts.
- Reproduce every metric, including ties, per-play versus per-session
  denominators, name-based grouping and cumulative reset boundaries.
- Do not present inferred play times as measured play times.
- Report malformed files, empty folders, partial success and save/open failures
  truthfully; do not report failed work as successful.
- Resolve or explicitly retain every [unresolved decision](target-behavior.md#decisions).
- Keep optional features out of the required delivery.

## Verification snapshot

On 2026-12-24, read-only inspection and focused executions checked 34 local
historical workbooks (184 plays, 736 player rows), 48 scoring combinations, a
synthetic export/import mismatch, ranking/progression, and selected actual
dashboard calculations. Workbook SHA-256 fingerprints were unchanged before and
after the checks. No GUI or browser interaction was exercised. See the
[verification ledger](source-map.md#verification) for exact boundaries.
