# Source map and verification

[Documentation entry point](README.md)

This is the coverage/traceability index, not an API reference. Source links are
optional evidence for a rebuild agent: the behavioral definitions and numeric
cases are contained in the linked specification documents.

Evidence labels:

- **S**: source-only, traced through active source/UI declarations.
- **E**: focused local execution verified the specific calculation/contract.
- **P**: proposed target; not implemented or passed by the current app.

Line references describe the source snapshot inspected on 2026-12-24.
They are navigation aids and may drift after future source changes.

## Active user journeys

The [screen registration](../src/main.py) (`GameApp.build`, lines 23-60) defines
nine screens and one shared session. The
[UI declarations](../src/game.kv) connect the actions listed below. There is no
active tenth evaluation screen.

| Flow ID / specification | Active evidence | Acceptance | Status |
| --- | --- | --- | --- |
| [FLOW-FOLDER](application-flows.md#FLOW-FOLDER) | [welcome screen](../src/frontend/screens/welcome_screen.py), `on_enter`, `select_folder`, `use_default_folder`, `proceed_to_next_screen` (lines 21-110); UI welcome actions | [AC-FOLDER](acceptance-scenarios.md#AC-FOLDER), [AC-FOLDER-FAILURE](acceptance-scenarios.md#AC-FOLDER-FAILURE) | S; recovery P |
| [FLOW-MODE](application-flows.md#FLOW-MODE) | [mode screen](../src/frontend/screens/game_mode_screen.py), folder/status refresh, new/back/open actions (lines 21-36, 72-85); UI mode actions | [AC-FOLDER](acceptance-scenarios.md#AC-FOLDER), [AC-OPEN](acceptance-scenarios.md#AC-OPEN) | S; portable recovery P |
| [FLOW-SETUP](application-flows.md#FLOW-SETUP) | [setup screen](../src/frontend/screens/start_screen.py), `on_enter`, `on_text_validate`, `start_game` (lines 50-84); [name pool](../src/frontend/shared/config.py); UI setup | [AC-SETUP](acceptance-scenarios.md#AC-SETUP), [AC-IDENTITY](acceptance-scenarios.md#AC-IDENTITY) | S; uniqueness P |
| [FLOW-ENTRY](application-flows.md#FLOW-ENTRY) | [score entry](../src/frontend/screens/add_points_screen.py), row rebuilding, focus/Enter, winner, `submit_points` (lines 35-208); UI entry Back/Calculate | [AC-INPUT](acceptance-scenarios.md#AC-INPUT), [AC-REVIEW](acceptance-scenarios.md#AC-REVIEW) | S; backend scoring E |
| [FLOW-SUMMARY](application-flows.md#FLOW-SUMMARY) | [summary screen](../src/frontend/screens/round_summary_screen.py), display, `confirm_points`, keyboard lifecycle (lines 21-118); UI Apply | [AC-REVIEW](acceptance-scenarios.md#AC-REVIEW), [AC-PROGRESSION](acceptance-scenarios.md#AC-PROGRESSION), [AC-ONE-SHOT](acceptance-scenarios.md#AC-ONE-SHOT) | S; repeated-dispatch guard P |
| [FLOW-STANDINGS](application-flows.md#FLOW-STANDINGS) | [standings screen](../src/frontend/screens/scoreboard_screen.py), ranking/highlight/format/keyboard (lines 23-99); UI Points Entry | [AC-REVIEW](acceptance-scenarios.md#AC-REVIEW) | S; ranking helper E |
| [FLOW-COMPLETE](application-flows.md#FLOW-COMPLETE) | [completion screen](../src/frontend/screens/game_over_screen.py), last-play ranks and first winner (lines 14-59); UI evaluation action | [AC-COMPLETE](acceptance-scenarios.md#AC-COMPLETE), [AC-TIE-DISPLAY](acceptance-scenarios.md#AC-TIE-DISPLAY) | S; all-winners headline P |
| [FLOW-SAVE](application-flows.md#FLOW-SAVE) | [save screen](../src/frontend/screens/save_game_screen.py), defaults, path check, delayed save, success/error (lines 25-129); UI Save | [AC-SAVE](acceptance-scenarios.md#AC-SAVE), [AC-SAVE-FAILURE](acceptance-scenarios.md#AC-SAVE-FAILURE) | S; writer format E; safe retry P |
| [FLOW-FINAL](application-flows.md#FLOW-FINAL) | [final screen](../src/frontend/screens/final_screen.py), standings, distinct-play wins, open/reset (lines 22-94); UI open/new actions | [AC-COMPLETE](acceptance-scenarios.md#AC-COMPLETE), [AC-RESET](acceptance-scenarios.md#AC-RESET), [AC-OPEN](acceptance-scenarios.md#AC-OPEN) | S |
| [FLOW-ANALYZE](application-flows.md#FLOW-ANALYZE) | [mode screen](../src/frontend/screens/game_mode_screen.py), loading/run/finally (lines 38-70); [orchestrator](../src/backend/evaluation/orchestrator.py), `start_evaluation` | [AC-ANALYSIS](acceptance-scenarios.md#AC-ANALYSIS), [AC-IMPORT-ERRORS](acceptance-scenarios.md#AC-IMPORT-ERRORS), [AC-ANALYSIS-STATE](acceptance-scenarios.md#AC-ANALYSIS-STATE) | S; loaders/figures E; recovery P |
| [FLOW-FEEDBACK](application-flows.md#FLOW-FEEDBACK) | [popups](../src/frontend/components/popups.py), `ErrorPopup`, `LoadingResultsPopup`; [styles](../src/frontend/shared/styles.py), responsive fonts; [buttons](../src/frontend/components/buttons.py), [cards](../src/frontend/components/cards.py) used by popups | [AC-INPUT](acceptance-scenarios.md#AC-INPUT), [AC-ANALYSIS](acceptance-scenarios.md#AC-ANALYSIS), [AC-ANALYSIS-STATE](acceptance-scenarios.md#AC-ANALYSIS-STATE) | S; accessible long reports P |

The flow document covers every declared primary/secondary action, text
validation action, grouped winner input and registered Enter path. No
application-wide shortcut, early finish, summary edit or resume action was found.

## Domain, state and business rules

| ID / specification | Evidence | Acceptance | Status |
| --- | --- | --- | --- |
| [PRODUCT-SCOPE](product-and-domain.md#PRODUCT-SCOPE), [DOMAIN-TERMS](product-and-domain.md#DOMAIN-TERMS) | [main](../src/main.py), [UI](../src/game.kv), [game model](../src/backend/game.py), [transformations](../src/backend/evaluation/transformations.py) | [AC-SETUP](acceptance-scenarios.md#AC-SETUP), [AC-REVIEW](acceptance-scenarios.md#AC-REVIEW), [AC-ANALYSIS](acceptance-scenarios.md#AC-ANALYSIS) | S |
| [DOMAIN-IDENTITY](product-and-domain.md#DOMAIN-IDENTITY) | [game model](../src/backend/game.py), `Player.__hash__/__eq__`, `set_players`, name-keyed running sums (lines 42-57, 171-177, 264-304); [setup](../src/frontend/screens/start_screen.py); hash generation in [transformations](../src/backend/evaluation/transformations.py) | [AC-SETUP](acceptance-scenarios.md#AC-SETUP), [AC-IDENTITY](acceptance-scenarios.md#AC-IDENTITY) | S; ambiguity rejection P |
| [DOMAIN-INVARIANTS](product-and-domain.md#DOMAIN-INVARIANTS), [DOMAIN-LIFECYCLE](product-and-domain.md#DOMAIN-LIFECYCLE) | [game model](../src/backend/game.py), fields, processing, termination/reset; screen flow above | [AC-CUMULATIVE](acceptance-scenarios.md#AC-CUMULATIVE), [AC-PROGRESSION](acceptance-scenarios.md#AC-PROGRESSION), [AC-RESET](acceptance-scenarios.md#AC-RESET) | S/E |
| [SCORE-CALCULATED](scoring-rules.md#SCORE-CALCULATED) | [game model](../src/backend/game.py), `Score.calculated_points` (lines 86-88); [entry validation](../src/frontend/screens/add_points_screen.py), lines 163-202 | [AC-INPUT](acceptance-scenarios.md#AC-INPUT), [AC-SAFE-INPUT](acceptance-scenarios.md#AC-SAFE-INPUT) | Formula E; UI limit S; safe evaluation P |
| [SCORE-TRANSFERS](scoring-rules.md#SCORE-TRANSFERS) | [game model](../src/backend/game.py), `Round.calculate_point_transfers` (lines 104-139) | [AC-TRANSFER](acceptance-scenarios.md#AC-TRANSFER), [AC-ZERO-EQUAL](acceptance-scenarios.md#AC-ZERO-EQUAL) | E |
| [SCORE-CUMULATIVE](scoring-rules.md#SCORE-CUMULATIVE) | [game model](../src/backend/game.py), `apply_net_points`, `process_points_input`, `create_game_dataframe` | [AC-CUMULATIVE](acceptance-scenarios.md#AC-CUMULATIVE), [AC-REVIEW](acceptance-scenarios.md#AC-REVIEW) | E; screen timing S |
| [SCORE-RANK](scoring-rules.md#SCORE-RANK) | [game model](../src/backend/game.py), `get_standings_from_points` (lines 242-262); [ranking helper](../src/backend/helper_functions.py), `calculate_ranks` (line 42 onward) | [AC-RANK-AWARDS](acceptance-scenarios.md#AC-RANK-AWARDS), [AC-TIE-DISPLAY](acceptance-scenarios.md#AC-TIE-DISPLAY) | E; headline S/P |
| [SCORE-PROGRESSION](scoring-rules.md#SCORE-PROGRESSION) | [game model](../src/backend/game.py), `next_wind`, `get_next_round_wind`, `is_game_over`; [summary](../src/frontend/screens/round_summary_screen.py), terminal check before advancement | [AC-PROGRESSION](acceptance-scenarios.md#AC-PROGRESSION) | E; UI sequencing S |
| [SCORE-PLACEMENT](scoring-rules.md#SCORE-PLACEMENT) | [transformations](../src/backend/evaluation/transformations.py), `calculate_winning_points` (lines 103-110) | [AC-RANK-AWARDS](acceptance-scenarios.md#AC-RANK-AWARDS), [AC-METRICS](acceptance-scenarios.md#AC-METRICS) | E |
| [SCORE-EXAMPLES](scoring-rules.md#SCORE-EXAMPLES) | Independent pairwise arithmetic checked against actual `Round` calculations | [AC-TRANSFER](acceptance-scenarios.md#AC-TRANSFER), [AC-ZERO-EQUAL](acceptance-scenarios.md#AC-ZERO-EQUAL), [AC-CUMULATIVE](acceptance-scenarios.md#AC-CUMULATIVE) | E |

## Fields and persistence contracts

| ID / specification | Evidence | Acceptance | Status |
| --- | --- | --- | --- |
| [MODEL-LIVE](data_structure.md#MODEL-LIVE) | [game model](../src/backend/game.py), `Player`, `Score`, `Round`, `Game` fields and lifecycle | [AC-SETUP](acceptance-scenarios.md#AC-SETUP), [AC-REVIEW](acceptance-scenarios.md#AC-REVIEW), [AC-RESET](acceptance-scenarios.md#AC-RESET) | S/E |
| [MODEL-PERSISTED](data_structure.md#MODEL-PERSISTED) | [game model](../src/backend/game.py), `create_game_dataframe`; [exporter](../src/backend/data_export.py), all three functions | [AC-CUMULATIVE](acceptance-scenarios.md#AC-CUMULATIVE), [AC-SAVE](acceptance-scenarios.md#AC-SAVE), [AC-ROUNDTRIP](acceptance-scenarios.md#AC-ROUNDTRIP) | E; corrected roundtrip P |
| [MODEL-ANALYSIS](data_structure.md#MODEL-ANALYSIS), [MODEL-RELATIONSHIPS](data_structure.md#MODEL-RELATIONSHIPS) | [transformations](../src/backend/evaluation/transformations.py), `prepare_round_data` (lines 5-101) | [AC-IMPORT](acceptance-scenarios.md#AC-IMPORT), [AC-METRICS](acceptance-scenarios.md#AC-METRICS), [AC-IDENTITY](acceptance-scenarios.md#AC-IDENTITY) | E for historical split; invalid-input consequences S |
| [MODEL-TIME-AND-NULLS](data_structure.md#MODEL-TIME-AND-NULLS), [COMP-TIME](excel-compatibility.md#COMP-TIME) | [game model](../src/backend/game.py), timing methods; [summary](../src/frontend/screens/round_summary_screen.py); [exporter](../src/backend/data_export.py), metadata; [transformations](../src/backend/evaluation/transformations.py), copied endpoints | [AC-TIME](acceptance-scenarios.md#AC-TIME) | Corpus/metadata E; screen timing/null paths S |
| [COMP-SHEETS](excel-compatibility.md#COMP-SHEETS), [COMP-EXPORT](excel-compatibility.md#COMP-EXPORT) | [exporter](../src/backend/data_export.py), mappings/writer (lines 46-138); read-only corpus in [spiele](../spiele) | [AC-SAVE](acceptance-scenarios.md#AC-SAVE), [AC-IMPORT](acceptance-scenarios.md#AC-IMPORT), [AC-ROUNDTRIP](acceptance-scenarios.md#AC-ROUNDTRIP) | Historical/current shape E; replacement roundtrip P |
| [COMP-IMPORT](excel-compatibility.md#COMP-IMPORT), [COMP-MATRIX](excel-compatibility.md#COMP-MATRIX) | [loader](../src/backend/evaluation/excel_loader.py), positional reads and catch boundary; [transformations](../src/backend/evaluation/transformations.py), fixed column counts; [orchestrator](../src/backend/evaluation/orchestrator.py) | [AC-IMPORT](acceptance-scenarios.md#AC-IMPORT), [AC-ANALYSIS](acceptance-scenarios.md#AC-ANALYSIS), [AC-IMPORT-ERRORS](acceptance-scenarios.md#AC-IMPORT-ERRORS) | Historical success/13-column failure E; other failures S/P |

Every exported field and every normalized field is enumerated in the model/
compatibility tables. Derived chart-only fields are covered below. No persisted
placement score, global player identifier, database or live-game reload contract
was found.

## Active analysis calculations

All rows below trace to [_create_overview_figure](../src/backend/evaluation/visualization.py).

| Metric / specification | Calculation evidence | Acceptance | Status |
| --- | --- | --- | --- |
| [METRIC-PLACEMENT](analytics.md#METRIC-PLACEMENT) | [Figure](../src/backend/evaluation/visualization.py): wind-name/award accumulation, sorted player/color map (lines 199-233) | [AC-RANK-AWARDS](acceptance-scenarios.md#AC-RANK-AWARDS), [AC-METRICS](acceptance-scenarios.md#AC-METRICS) | E |
| [METRIC-TOTAL](analytics.md#METRIC-TOTAL) | [Figure](../src/backend/evaluation/visualization.py): name-grouped delta sum, sorting and integer labels (lines 235-266) | [AC-METRICS](acceptance-scenarios.md#AC-METRICS) | E |
| [METRIC-TIMELINE](analytics.md#METRIC-TIMELINE) | [Figure](../src/backend/evaluation/visualization.py): session join, sorted `ngroup`, name-grouped `cumsum` (lines 268-290); tick threshold near end | [AC-METRICS](acceptance-scenarios.md#AC-METRICS), [AC-CHRONOLOGY](acceptance-scenarios.md#AC-CHRONOLOGY) | Hash-order defect E; chronology correction P |
| [METRIC-DISTRIBUTION](analytics.md#METRIC-DISTRIBUTION) | [Figure](../src/backend/evaluation/visualization.py): alternating calculated/delta per-play boxes (lines 292-329); installed renderer defaults inspected separately | [AC-METRICS](acceptance-scenarios.md#AC-METRICS), [AC-CHARTS](acceptance-scenarios.md#AC-CHARTS) | Samples E; statistics renderer-source-verified, rendering unverified |
| [METRIC-AVERAGE](analytics.md#METRIC-AVERAGE) | [Figure](../src/backend/evaluation/visualization.py): name-grouped means, categorical order, integer labels (lines 331-406) | [AC-METRICS](acceptance-scenarios.md#AC-METRICS), [AC-CHARTS](acceptance-scenarios.md#AC-CHARTS) | E; browser switching S |
| [METRIC-WIND](analytics.md#METRIC-WIND) | [Figure](../src/backend/evaluation/visualization.py): `final_spiel_index`, rank-1 filter, wind counts/session denominator, 25% line (lines 413-468) | [AC-METRICS](acceptance-scenarios.md#AC-METRICS), [AC-WIND-TIES](acceptance-scenarios.md#AC-WIND-TIES) | E for regular/tied fixtures |
| [METRIC-LEADER-DISTRIBUTION](analytics.md#METRIC-LEADER-DISTRIBUTION) | [Figure](../src/backend/evaluation/visualization.py): join on session/play, leader filter, per-session sums/outer fill, boxes (lines 470-533) | [AC-METRICS](acceptance-scenarios.md#AC-METRICS) | Samples E; statistics renderer-source-verified, rendering unverified |
| [METRIC-LEADER-AVERAGE](analytics.md#METRIC-LEADER-AVERAGE) | [Figure](../src/backend/evaluation/visualization.py): individual leader-row means, categorical order/text, shared mean ranges (lines 535-645) | [AC-METRICS](acceptance-scenarios.md#AC-METRICS), [AC-CHARTS](acceptance-scenarios.md#AC-CHARTS) | E; range formulas S |
| [METRIC-INTERACTION](analytics.md#METRIC-INTERACTION) | [HTML/dashboard function](../src/backend/evaluation/visualization.py), one page, CDN, filename (lines 11-148); trace masks/buttons (lines 647-741) | [AC-ANALYSIS](acceptance-scenarios.md#AC-ANALYSIS), [AC-CHARTS](acceptance-scenarios.md#AC-CHARTS), [AC-ANALYSIS-STATE](acceptance-scenarios.md#AC-ANALYSIS-STATE) | Mask construction E; actual browser behavior S |

The extra scatter traces are numeric text labels, not additional metrics.
No active rank timeline or session filter appears in this figure.

## Target traceability

All rows are **P** except required 11/13-column replacement compatibility.
Their linked target sections record evidence, current/proposed behavior,
rationale, compatibility impact and decision status.

| Recommendation | Evidence/rule index | Target acceptance |
| --- | --- | --- |
| [TARGET-IMPORT](target-behavior.md#TARGET-IMPORT) | COMP-IMPORT / COMP-MATRIX | [AC-IMPORT-ERRORS](acceptance-scenarios.md#AC-IMPORT-ERRORS), [AC-ROUNDTRIP](acceptance-scenarios.md#AC-ROUNDTRIP) |
| [TARGET-CHRONOLOGY](target-behavior.md#TARGET-CHRONOLOGY) | METRIC-TIMELINE | [AC-CHRONOLOGY](acceptance-scenarios.md#AC-CHRONOLOGY) |
| [TARGET-IDENTITY](target-behavior.md#TARGET-IDENTITY) | DOMAIN-IDENTITY | [AC-IDENTITY](acceptance-scenarios.md#AC-IDENTITY) |
| [TARGET-CONFIRM](target-behavior.md#TARGET-CONFIRM) | FLOW-ENTRY / FLOW-SUMMARY | [AC-ONE-SHOT](acceptance-scenarios.md#AC-ONE-SHOT) |
| [TARGET-SAVE](target-behavior.md#TARGET-SAVE) | FLOW-SAVE | [AC-SAVE-FAILURE](acceptance-scenarios.md#AC-SAVE-FAILURE) |
| [TARGET-INPUT](target-behavior.md#TARGET-INPUT) | SCORE-CALCULATED / FLOW-ENTRY | [AC-SAFE-INPUT](acceptance-scenarios.md#AC-SAFE-INPUT) |
| [TARGET-TIME](target-behavior.md#TARGET-TIME) | COMP-TIME / MODEL-TIME-AND-NULLS | [AC-TIME](acceptance-scenarios.md#AC-TIME) |
| [TARGET-TIES](target-behavior.md#TARGET-TIES) | SCORE-RANK / FLOW-COMPLETE | [AC-TIE-DISPLAY](acceptance-scenarios.md#AC-TIE-DISPLAY) |
| [TARGET-FOLDER](target-behavior.md#TARGET-FOLDER) | FLOW-FOLDER | [AC-FOLDER-FAILURE](acceptance-scenarios.md#AC-FOLDER-FAILURE) |
| [TARGET-OPEN](target-behavior.md#TARGET-OPEN) | FLOW-MODE / FLOW-FINAL / FLOW-ANALYZE | [AC-OPEN](acceptance-scenarios.md#AC-OPEN) |
| [TARGET-ANALYSIS-UX](target-behavior.md#TARGET-ANALYSIS-UX) | FLOW-ANALYZE / METRIC-INTERACTION / FLOW-FEEDBACK | [AC-ANALYSIS-STATE](acceptance-scenarios.md#AC-ANALYSIS-STATE), [AC-CHARTS](acceptance-scenarios.md#AC-CHARTS) |

## Contradictions and limitations

| Finding | Evidence boundary | Where resolved/documented |
| --- | --- | --- |
| Export writes 13 player-play columns; transformation expects 11 | Reproduced locally on a synthetic current export | COMP-IMPORT / TARGET-IMPORT |
| Summary says apply, but score submission already mutates totals | Traced active backend and both screens; GUI not executed | FLOW-SUMMARY / TARGET-CONFIRM |
| Timeline's chronological pre-sort is overridden by hash grouping | Reproduced actual figure with synthetic IDs/dates | METRIC-TIMELINE / TARGET-CHRONOLOGY |
| Live player equality includes wind; export and aggregate identities use names | Source-observed; no private identity inference | DOMAIN-IDENTITY / TARGET-IDENTITY |
| Historical play timestamps are copies of session bounds | Verified historical transformation | COMP-TIME / TARGET-TIME |
| Final headline lists one tied first; awards/rates count every tied first | Headline source-only; award/rate formulas execution-verified | SCORE-RANK / TARGET-TIES |
| Failed saves disable filename editing; writer can leave partial output | Source-only; no destructive failure simulation against historical data | FLOW-SAVE / TARGET-SAVE |
| Mode opening is Windows-specific despite portable final-screen opening | Source-only; no external app launched | FLOW-MODE / TARGET-OPEN |
| Old dashboard plan/manual scripts promise non-current pages/timelines | Compared with active registration, orchestration and figure code | PRODUCT-SCOPE / METRIC-INTERACTION |
| Generated markup reuses page/chart ID; chart assets require CDN | Source-only; no browser failure reproduced | METRIC-INTERACTION / TARGET-ANALYSIS-UX |

## Excluded or non-authoritative evidence

- [Root dashboard plan](../plotly_dashboard_plan.md) is a historical proposal,
  not proof of active filters/pages/rank timelines. It is not rewritten here.
- [Dashboard manual script](../test_dashboard_creation.py) and
  [rank-timeline manual script](../test_rank_timeline.py) use environment-specific
  paths and stale output assumptions. They are not an automated regression suite
  and were not run.
- [Frontend README](../src/frontend/README.md) describes implementation folders,
  not the behavioral authority. It remains unchanged.
- The root [data-model pointer](../data_structure.md) replaces competing German
  model prose; [the canonical English model](data_structure.md) is authoritative.
- [Experimental notebooks](../experiment) have no imports of the active
  application modules in their inspected cells. They are exploratory analysis,
  not registered screens, live-game rules or dashboard features. Saved notebook
  outputs and bundled environment packages were not treated as product evidence.
- Bytecode caches (including an evaluation-screen cache), logs, assets and
  packaging files do not establish reachable product behavior. No private logs
  or real player names are reproduced.
- Unused [styled input](../src/frontend/components/inputs.py) and
  [screen-name utility](../src/frontend/shared/utils.py) do not define active
  input semantics. Used popup/card/button/font behavior is covered in FLOW-FEEDBACK.
- Duplicate backend start/end method declarations have identical behavior; the
  effective definitions are documented once. Implementation cleanup is excluded.

<a id="verification"></a>
## Verification ledger

Focused local checks ran in a temporary session-workspace directory, never in
historical data folders. Existing application modules were used for calculation,
transformation and synthetic writing, without launching the GUI. Temporary
workbooks/logs were removed.

| Check | Executed result | Limit |
| --- | --- | --- |
| Corpus structure | 34 `.xlsx` files, all exact three-sheet/11-column schema; one metadata row each | Local corpus snapshot, not a guarantee for arbitrary external history |
| Historical transformation | All 34 load; 184 play records and 736 player-play rows | Does not validate every arbitrary malformed input |
| Historical numeric invariants | Four rows per play, unique wind key, zero-sum play deltas, doubling formula, name-based cumulative totals and final competition ranks checked | Import currently trusts these values instead of enforcing checks |
| Historical timestamps | All text/text/integer/text; ISO endpoints parse; durations match; 32 starts +01:00, two +02:00 | No native/naive timestamp corpus evidence |
| Scoring reference | 48 combinations: four active winds × four winners × ordinary, zero, equal-loser fixtures; actual deltas equal independent pairwise calculation and sum to zero | GUI input dispatch not exercised |
| Cumulative/ranks/progression | Two-play totals/ranks, competition tie helper/award cases, all 16 active/winner progression/terminal combinations | Screen timing source-only |
| Current export | Synthetic write has exact 13-column layout, metadata and final sheets | Successful file writing is not GUI save/retry testing |
| Export/import discrepancy | Actual loader raises the documented 13-to-11 length mismatch | Required replacement fix is not implemented |
| Analysis calculations | Historical figure builds; deterministic synthetic fixture checks totals, means, leader sums, current timeline order and regular/tied wind rates | No browser, quartile rendering or default modebar validation |
| Metric button masks | Both masks cover all constructed traces and retain metric populations | Does not prove actual click/legend behavior |
| Box defaults | Installed renderer uses linear percentile index `n*p - 0.5` and 1.5-IQR whiskers with quartile clamping; numeric examples independently checked | Renderer-source evidence only; browser rendering not exercised |
| Historical integrity | All 34 SHA-256 fingerprints equal before/after checks | Content was not copied into documentation |
| Documentation conformance | Local links/anchors, stable IDs/coverage, balanced Markdown/Mermaid fences and whitespace checked | Diagrams not rendered in a browser |
| Change boundary | Only requested documentation files/root pointers changed | No application build required for documentation-only work |

Source-only limitations and all unresolved product choices remain explicit.
A future rebuild must execute its acceptance scenarios, including accepted
target cases, rather than treat this ledger as proof of a replacement.
