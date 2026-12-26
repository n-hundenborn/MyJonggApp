# Acceptance scenarios

[Documentation entry point](README.md) · [Rules](scoring-rules.md) · [Source map](source-map.md)

These are tooling-independent Given/When/Then cases, not an automated test
suite or a claim that the current app passes all of them. **Preserved** cases
define the baseline. **Proposed target** cases apply only when their linked
recommendation is accepted. Mathematical fixtures and verified source behavior
are distinguished in the [verification ledger](source-map.md#verification).

Player order throughout is Player A/East, B/South, C/West, D/North. Points are
integers unless explicitly a mean or percentage.

## Preserved behavior

<a id="AC-FOLDER"></a>
### AC-FOLDER: storage selection and mode navigation

**Given** no selected folder, **when** welcome opens, **then** Continue is
disabled and no directory is created.

**Given** a selected folder, **when** the picker is canceled, **then** keep the
old folder and stay on welcome. **When** today's default is selected,
**then** set `mahjongg-YYYY-MM-DD` under the program directory without creating
it yet. **When** Continue is invoked, **then** create it if absent and enter
mode selection. **When** Back is selected there, **then** return to welcome.

Source: [FLOW-FOLDER](application-flows.md#FLOW-FOLDER),
[FLOW-MODE](application-flows.md#FLOW-MODE).

<a id="AC-SETUP"></a>
### AC-SETUP: names, order and initial state

**Given** four setup fields, **when** names ` Player A `, `Player B`, `Player C`,
`Player D` are submitted, **then** trim the names, assign winds in order,
initialize all totals to zero, record session start, keep active East and open
play 1 score entry directly.

**Given** blank fields, **when** submitted, **then** fill them from the configured
name pool/fallback; do not block blank-name setup. Enter moves through fields
and submits from the fourth. Re-entering setup clears prior name text.

Source: [FLOW-SETUP](application-flows.md#FLOW-SETUP),
[DOMAIN-IDENTITY](product-and-domain.md#DOMAIN-IDENTITY).

<a id="AC-INPUT"></a>
### AC-INPUT: validation, defaults and keyboard entry

**Given** fresh score entry, **then** winner is unselected, previous draft is
absent and the first gross field is focused.

**When** submitting without a winner, **then** show winner feedback and leave
totals/history unchanged. **Given** a winner, **when** a numeric field is blank,
**then** treat it as zero.

| Gross | Doublings | Calculated | Expected validation |
| ---: | ---: | ---: | --- |
| 40 | 1 | 80 | Accept |
| 0 | 0 | 0 | Accept |
| 999999999 | 0 | 999999999 | Accept equality |
| 500000000 | 1 | 1000000000 | Reject, no score/history mutation |
| Invalid integer text reaching parsing | 0 | Not calculated | Error, no score/history mutation |

Enter advances gross -> same player's doublings -> next player's gross;
the fourth player's doubling Enter submits. Focusing a displayed zero clears
it; leaving an empty field displays zero.

Source: [FLOW-ENTRY](application-flows.md#FLOW-ENTRY),
[SCORE-CALCULATED](scoring-rules.md#SCORE-CALCULATED).

<a id="AC-TRANSFER"></a>
### AC-TRANSFER: every winner and pair factor

**Given** active East and gross `(40,40,20,10)` with doublings `(1,0,0,0)`,
**when** each winning wind is selected independently, **then** calculated
points are `(80,40,20,10)` and deltas are:

| Winner | A | B | C | D |
| --- | ---: | ---: | ---: | ---: |
| East | 480 | -110 | -170 | -200 |
| South | 180 | 160 | -150 | -190 |
| West | 180 | -70 | 80 | -190 |
| North | 180 | -70 | -150 | 40 |

**Then** each row sums to zero. For South winner, A pays B 80 while C and D
each pay B 40. The other three pairs settle independently. Factor is two if
either participant is active, otherwise one; it is never four.

Also repeat the independent pairwise calculation for all four active winds
and all four winner winds; compare to the
[normative pseudocode](scoring-rules.md#SCORE-TRANSFERS), not chart titles.

<a id="AC-ZERO-EQUAL"></a>
### AC-ZERO-EQUAL: zero values and equal non-winners

**Given** calculated `(10,20,20,20)`, active East and winner East,
**when** processed, **then** deltas are `(60,-20,-20,-20)` and losing-player
pair transfers are zero.

**Given** all gross/doubling inputs zero, **when** any valid active/winner
combination is processed, **then** all deltas/totals are zero and all ranks
are 1; progression still depends on the chosen winning wind.

Source: [SCORE-TRANSFERS](scoring-rules.md#SCORE-TRANSFERS),
[SCORE-EXAMPLES](scoring-rules.md#SCORE-EXAMPLES).

<a id="AC-CUMULATIVE"></a>
### AC-CUMULATIVE: history and session-local totals

**Given** the scoring fixture, **when** play 1 is won by East and confirmed,
then play 2 with the same inputs is won by South and confirmed, **then**:

| Player | Play 1 delta / total | Play 2 delta | Play 2 total | Final rank |
| --- | ---: | ---: | ---: | ---: |
| A | 480 | 180 | 660 | 1 |
| B | -110 | 160 | 50 | 2 |
| C | -170 | -150 | -320 | 3 |
| D | -200 | -190 | -390 | 4 |

The export history has eight rows, ranks computed after each complete play,
and running totals agree with live totals for unique names. There is no
25,000-point initial score.

Source: [SCORE-CUMULATIVE](scoring-rules.md#SCORE-CUMULATIVE),
[MODEL-PERSISTED](data_structure.md#MODEL-PERSISTED).

<a id="AC-RANK-AWARDS"></a>
### AC-RANK-AWARDS: competition ties and full awards

**Given** descending final totals, **when** ranked and converted to awards,
**then**:

| Totals | Ranks | Placement awards |
| --- | --- | --- |
| 100, 50, 50, -200 | 1, 2, 2, 4 | 2, 1, 1, 0 |
| 100, 100, 0, -200 | 1, 1, 3, 4 | 2, 2, 0, 0 |
| 0, 0, 0, 0 | 1, 1, 1, 1 | 2, 2, 2, 2 |

Awards are neither zero-sum nor constrained to three in total. They are not
added to live cumulative scores.

Source: [SCORE-RANK](scoring-rules.md#SCORE-RANK),
[SCORE-PLACEMENT](scoring-rules.md#SCORE-PLACEMENT).

<a id="AC-PROGRESSION"></a>
### AC-PROGRESSION: repetition and North termination

**Given** each active wind, **when** its own wind wins and summary is confirmed,
**then** repeat that active wind. **When** a different wind wins, **then**
advance East -> South, South -> West, West -> North; from North complete the
session without requesting another wind. Fixed player winds do not change.

In particular, North/North repeats and North/East, North/South, North/West
finish. Keep terminal deltas/history and record session end on confirmation.
No play-count cap or early-finish button is introduced.

Source: [SCORE-PROGRESSION](scoring-rules.md#SCORE-PROGRESSION).

<a id="AC-REVIEW"></a>
### AC-REVIEW: current commit point and standings

**Given** a valid play, **when** Calculate is pressed, **then** append it and
update totals before entering summary. Show calculated points and delta,
highlighting that play's active wind.

**When** confirmation/button/main Enter/numpad Enter occurs once, **then** set
play end, progress/finish as defined, and do not add deltas again. In the
nonterminal case, standings show the completed play number, ranked cumulative
totals and the new active-wind highlight. Enter in standings opens score entry.

**Given** play 1 entry, **then** Back is disabled. **Given** later entry,
**when** Back then re-entry occurs, **then** discard the unsent draft without
changing totals/history. No summary edit/cancel exists.

Source: [FLOW-ENTRY](application-flows.md#FLOW-ENTRY),
[FLOW-SUMMARY](application-flows.md#FLOW-SUMMARY),
[FLOW-STANDINGS](application-flows.md#FLOW-STANDINGS).

<a id="AC-COMPLETE"></a>
### AC-COMPLETE: final results and play-win counts

**Given** a terminal play has been confirmed, **when** results open, **then**
show final play totals/ranks; the current headline selects one first rank-1
name. `Rundenauswertung` opens saving, not dashboard analysis.

**Given** winning winds East, East, South, West, **when** final statistics are
displayed, **then** play-win counts are East 2, South 1, West 1, with no North
entry. Count each play once despite its four player rows.

Source: [FLOW-COMPLETE](application-flows.md#FLOW-COMPLETE),
[FLOW-FINAL](application-flows.md#FLOW-FINAL).

<a id="AC-SAVE"></a>
### AC-SAVE: defaults, no overwrite and explicit continuation

**Given** completed data and a writable folder, **when** saving opens,
**then** suggest `mahjongg_game_YYYYMMDD_HHMM`. If the field is empty at save,
use `mahjongg_round_YYYYMMDD_HHMM`.

**Given** input `example`, **when** save succeeds, **then** create
`example.xlsx` in the selected folder with the
[canonical sheets](excel-compatibility.md#COMP-SHEETS), show its path and
change the button to Continue. **When** pressed again, **then** enter final
statistics without another write.

**Given** the destination exists, **when** save is attempted, **then** show an
error requesting another name without overwriting and leave the name editable.
Absent game data produces an error, not a workbook.

Source: [FLOW-SAVE](application-flows.md#FLOW-SAVE),
[COMP-EXPORT](excel-compatibility.md#COMP-EXPORT).

<a id="AC-RESET"></a>
### AC-RESET: restart without losing the selected folder

**Given** saved final statistics, **when** New Session is selected, **then**
clear players, plays, export rows, start/end times and restore active East;
retain the folder and return to welcome. A new session's first play index
is 1 and all player totals begin at zero.

Source: [DOMAIN-LIFECYCLE](product-and-domain.md#DOMAIN-LIFECYCLE),
[FLOW-FINAL](application-flows.md#FLOW-FINAL).

<a id="AC-TIME"></a>
### AC-TIME: session duration and play-time provenance

**Given** session endpoints `2026-01-01T12:00:00+01:00` and
`2026-01-01T13:01:01+01:00`, **when** exported, **then** duration is 3,661
seconds and `1h 1m 1s`.

**Given** score submission then confirmation, **then** current play start/end
describe those processing/review events, not the actual Mahjong start/end.
Missing endpoints export blank. Historical 11-column analysis copies session
bounds to play rows; those values must not be presented as measured play times.
For accepted TARGET-TIME, represent them as unknown or explicitly session-bound.

Source: [MODEL-TIME-AND-NULLS](data_structure.md#MODEL-TIME-AND-NULLS),
[COMP-TIME](excel-compatibility.md#COMP-TIME).

<a id="AC-IMPORT"></a>
### AC-IMPORT: physical layouts and normalized data

**Given** the exact three-sheet historical layout, **when** imported,
**then** preserve names/winds, four player rows per play, all 11 score fields,
and derive one session record, one play record per play and final placement
awards. Do not mutate the input workbook.

**Given** the current export with 13 columns, **when** the replacement imports
it, **then** preserve the same common score fields and its two play endpoint
fields. The current app is known to fail this case; supporting it is a required
compatibility correction, not a preserved defect.

Source: [COMP-MATRIX](excel-compatibility.md#COMP-MATRIX),
[MODEL-ANALYSIS](data_structure.md#MODEL-ANALYSIS).

<a id="AC-ANALYSIS"></a>
### AC-ANALYSIS: discovery, reporting and output

**Given** selected folder with one valid workbook and one unreadable candidate,
**when** current analysis runs, **then** the readable file can contribute,
the popup lists loaded/failed filenames, and an HTML dashboard is generated.
A transformation error is different: current analysis aborts and shows an error.

**Given** an empty folder/no valid workbooks, **when** evaluated,
**then** show no-valid-files failure, not successful empty output.
Do not recurse into subfolders. Running analysis must not alter live scores.

The output filename uses the selected folder's **parent name**:
for `/recordings/season/day`, write `/recordings/season/day/Auswertung_season.html`.
Re-running replaces that HTML output. The legacy viewer uses CDN JavaScript;
the Electron replacement embeds its chart runtime for offline rendering and
separates report generation from opening the report in an external viewer.

Source: [FLOW-ANALYZE](application-flows.md#FLOW-ANALYZE),
[METRIC-INTERACTION](analytics.md#METRIC-INTERACTION).

<a id="AC-METRICS"></a>
### AC-METRICS: all eight chart populations and values

**Given** the [deterministic analysis fixture](analytics.md#deterministic-analysis-fixture)
with consistent final standings, **when** aggregated, **then** check:

- Placement totals `(3,3,0,0)` and delta totals `(530,530,-480,-580)`.
- All-play calculated means `(60,160/3,50/3,20/3)` and delta means
  `(530/3,530/3,-160,-580/3)`.
- A's general box samples: calculated `(80,80,20)`, delta `(480,180,-130)`.
- A's calculated box has Q1 35, median 80, Q3 80 and whiskers 20/80;
  its delta box has Q1 -52.5, median 180, Q3 405 and whiskers -130/480,
  using the specified `n*p - 0.5` interpolation.
- Leader session boxes: A gets one session observation 160 calculated / 660
  delta, B one observation 80 / 480; do not turn A's box into two play samples.
- Leader per-play means: A 80 / 330, B 80 / 480; C/D absent, not zero.
- Wind rates `(50,50,0,0)%`, with counts `(1,1,0,0)`.
- Current versus recommended timeline intermediates as specified in the fixture.

Fractional means remain fractional in bars; displayed integer text truncates,
including negative values. No absent-player zero observations are inserted.
These checks cover all eight metric definitions, not just their titles.

<a id="AC-WIND-TIES"></a>
### AC-WIND-TIES: tied session wins and the denominator

**Given** one session's last play ranks `(1,1,1,1)`, **when** wind rates are
calculated, **then** all four winds have one win and 100%, not 25%.
Given two sessions where East has a sole first in one and East/South tie first
in the other, expect East 100%, South 50%, West/North 0%.

Keep the denominator as session metadata count and the numerator as final
rank-1 player rows. Do not normalize the total percentage.

Source: [METRIC-WIND](analytics.md#METRIC-WIND).

<a id="AC-CHARTS"></a>
### AC-CHARTS: metric switching and chart interactions

**Given** an overview, **then** calculated points are the default for both box
and both average charts. **When** Delta is selected, **then** switch those four
charts and their units/ranges together; keep placement, totals, cumulative
lines and wind rates unchanged. Switching back restores calculated observations.

Hover and legend selection must be read-only. The current UI has one overview
navigation action and no session/detail filter. For accepted target markup,
page/chart identifiers are unique; changing metric selection leaves the page
usable and does not affect recording files.

Source: [METRIC-INTERACTION](analytics.md#METRIC-INTERACTION).

## Proposed target behavior

<a id="AC-IMPORT-ERRORS"></a>
### AC-IMPORT-ERRORS: file isolation and actionable reports

**Given** a valid workbook alongside each bad candidate below, **when** evaluated
with accepted [TARGET-IMPORT](target-behavior.md#TARGET-IMPORT), **then** keep the
valid file, exclude the whole invalid file and report its filename/cause/remedy:

| Bad candidate | Required report detail |
| --- | --- |
| Unreadable/malformed OOXML | Read/format cause |
| Missing required sheet | Exact missing sheet |
| Missing/mislabeled column or unsupported width | Sheet and expected field/layout |
| Binary `.xls` or unrelated matched extension | Unsupported format, not silent omission |
| Conflicting winner/active wind in one play | Play index and conflicting field |
| Missing/duplicate player-wind row | Play index and structural mismatch |
| Duplicate/ambiguous names or session IDs | Identity conflict; no silent merge |
| Noninteger/blank numeric field, invalid wind | Row/column and invalid value category |
| Inconsistent score formula/total/rank/Endstand | Contradiction; no invisible recalculation |
| Empty metadata or no player rows | Empty/incomplete recording |
| Invalid/reversed timestamps | Timestamp field and reason |

Named sheets may be reordered without being misinterpreted. If all candidates
fail, show the complete rejection report and no success-shaped dashboard.
If none exist, distinguish “no candidates” from “all candidates rejected.”

<a id="AC-ROUNDTRIP"></a>
### AC-ROUNDTRIP: export analyzed without data loss

**Given** a newly completed valid session, **when** the replacement exports and
re-imports it, **then** retain all 13 fields, all four rows per play, final
standings, timestamps and derived placement awards; reproduce its analysis
inputs/metrics. Validate exact sheet/header order, not just file existence.
Import both historical and exported recordings read-only.

Source: [COMP-EXPORT](excel-compatibility.md#COMP-EXPORT),
[TARGET-IMPORT](target-behavior.md#TARGET-IMPORT).

<a id="AC-CHRONOLOGY"></a>
### AC-CHRONOLOGY: temporal order independent of IDs

**Given** older session `z` and newer session `a` in the analysis fixture,
**when** accepted [TARGET-CHRONOLOGY](target-behavior.md#TARGET-CHRONOLOGY) runs,
**then** order `(z,1),(z,2),(a,1)`, yielding A `(480,660,530)` and
B `(-110,50,530)`, not their current hash-order intermediates.

**Given** differently offset strings representing instants, **then** compare
instants, not raw timestamp strings. Equal starts use the selected deterministic
tie-breaker; missing/naive starts must follow an explicit decision and be reported.
Final totals remain `(530,530,-480,-580)`, with no cross-session reset.

<a id="AC-IDENTITY"></a>
### AC-IDENTITY: prevent ambiguous four-player totals

**Given** duplicate effective setup names (including a generated default that
matches an entered name), **when** accepted
[TARGET-IDENTITY](target-behavior.md#TARGET-IDENTITY) validates them,
**then** require distinct names before play without losing wind assignment.

**Given** conflicting imported identities/IDs, **then** report them rather than
collapse player totals or multiply joins. Unambiguous exact names across
different sessions continue to aggregate as before. Do not introduce alias
resolution without the product decision.

<a id="AC-ONE-SHOT"></a>
### AC-ONE-SHOT: duplicate dispatch does not duplicate scoring

**Given** a valid play submission or its summary confirmation,
**when** repeated button/keyboard dispatch arrives before navigation completes
with accepted [TARGET-CONFIRM](target-behavior.md#TARGET-CONFIRM),
**then** there is one appended play, one application of deltas and one
progression/terminal event. Retain the baseline calculation commit point unless
the explicit alternative decision was accepted.

<a id="AC-SAVE-FAILURE"></a>
### AC-SAVE-FAILURE: recover without losing the completed session

**Given** a permission-denied/unavailable folder or writer failure,
**when** accepted [TARGET-SAVE](target-behavior.md#TARGET-SAVE) saves,
**then** show the cause/path, retain all completed data, restore editable retry
controls, clear in-progress status and do not set saved or enter final.
Retry with a valid name/folder can succeed once; duplicate clicks cannot overlap.

Existing files remain unchanged. Absolute/path-separator filenames are rejected,
and a supplied `.xlsx` suffix is not doubled. No apparently complete destination
file is left by a failed atomic publication.

<a id="AC-SAFE-INPUT"></a>
### AC-SAFE-INPUT: equivalent validation without enormous powers

**Given** accepted [TARGET-INPUT](target-behavior.md#TARGET-INPUT),
**when** gross zero is paired with a huge valid nonnegative exponent,
**then** calculate zero without materializing the power. Nonzero inputs that
exceed 999,999,999 calculated points are rejected safely with field-specific
feedback. Threshold equality still passes, and delta/cumulative values are
not capped to that threshold.

Any new text-length/exponent bound must be an explicit accepted decision,
not a hidden score-rule change.

<a id="AC-TIE-DISPLAY"></a>
### AC-TIE-DISPLAY: honest tied completion headline

**Given** two final rank-1 players, **when** accepted
[TARGET-TIES](target-behavior.md#TARGET-TIES) renders completion,
**then** name both; preserve ranks `(1,1,3,4)`, awards `(2,2,0,0)` and full
rank-1 wind counts.

<a id="AC-OPEN"></a>
### AC-OPEN: viewer failure is separate from recording generation

**Given** an existing saved/generated file, **when** its external opening fails
with accepted [TARGET-OPEN](target-behavior.md#TARGET-OPEN), **then** retain/show
its usable path, report an opening failure and permit retry/manual opening
without regenerating the recording. Missing folders also produce actionable
feedback rather than a silent no-op. Use the appropriate host opening action.

<a id="AC-ANALYSIS-STATE"></a>
### AC-ANALYSIS-STATE: responsive, non-conflicting evaluation

**Given** accepted [TARGET-ANALYSIS-UX](target-behavior.md#TARGET-ANALYSIS-UX),
**when** analysis is running, **then** show progress, reject duplicate starts
and prevent conflicting folder/navigation changes. On success, partial success
or failure, restore actionable controls and show the complete file report.
Long results remain accessible. The Electron dashboard and standalone report
render offline; external opening is an explicit, retryable action.

<a id="AC-FOLDER-FAILURE"></a>
### AC-FOLDER-FAILURE: folder creation/selection recovery

**Given** a folder picker or creation failure, **when** accepted
[TARGET-FOLDER](target-behavior.md#TARGET-FOLDER) handles it, **then** show the
failed path/operation, stay on welcome, retain any prior valid selection and
allow a different folder/retry. A non-directory or unwritable path must not
produce a false ready/saved state.
