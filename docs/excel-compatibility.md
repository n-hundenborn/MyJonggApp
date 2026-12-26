# Excel compatibility

[Documentation entry point](README.md) · [Logical model](data_structure.md)

The replacement **must analyze existing Excel recordings and export compatible
new recordings**. It must not modify historical files while importing them.
This requirement does not require reproducing the current importer defect.

<a id="COMP-SHEETS"></a>

## COMP-SHEETS: physical workbook contract

**Required preserved behavior; execution-verified historical and synthetic
export evidence.**

An `.xlsx` workbook has these sheets, in this order, with headers in row 1,
data beginning in row 2, and no extra dataframe index column:

| Sheet       | Granularity                            | Columns in order                                                           |
| ----------- | -------------------------------------- | -------------------------------------------------------------------------- |
| `Spielinfo` | One session metadata row               | `Spielstart`, `Spielende`, `Dauer (Sekunden)`, `Dauer (formatiert)`        |
| `Runden`    | Four rows per play                     | Historical: the first 11 columns in the next table; current export: all 13 |
| `Endstand`  | Four final player rows, sorted by rank | `Wind`, `Spieler`, `Laufende Summe`, `Rang`                                |

The current loader reads sheets **by position** 0/1/2, not by these names.
Valid compatible exports must retain names and order. A proposed robust
importer should read by exact sheet names rather than reinterpret unrelated
sheets by position.

### `Runden` mapping

| Position | Exact Excel header | Export field        | Analysis field                     | Meaning                                          |
| -------: | ------------------ | ------------------- | ---------------------------------- | ------------------------------------------------ |
|        1 | `Runde`            | `round`             | `spiel_index`                      | One-based play number, repeated for four players |
|        2 | `Wind der Runde`   | `round_wind`        | `wind_des_spiels`                  | Active wind at submission                        |
|        3 | `Gewinner`         | `winner`            | `gewinner_wind` in play metadata   | Winning wind, repeated for four players          |
|        4 | `Spieler`          | `player`            | `spieler`                          | Player name                                      |
|        5 | `Wind`             | `wind`              | `spieler_wind`                     | Fixed player wind                                |
|        6 | `Basispunkte`      | `base_points`       | `punkte_brutto`                    | Gross points                                     |
|        7 | `Verdopplungen`    | `doublings`         | `verdopplungen`                    | Doubling exponent                                |
|        8 | `Rundenpunkte`     | `calculated_points` | `punkte_netto`                     | Points after doublings, before settlement        |
|        9 | `Punkteänderung`   | `net_points`        | `punkte_delta`                     | Signed settlement delta                          |
|       10 | `Laufende Summe`   | `running_sum`       | `punktestand`                      | Session-local cumulative score                   |
|       11 | `Rang`             | `rank`              | `rang`                             | Competition rank after the play                  |
|       12 | `Spielstart`       | `spielstart`        | Proposed measured processing start | Current export only                              |
|       13 | `Spielende`        | `spielende`         | Proposed measured confirmation end | Current export only                              |

`Endstand` maps wind/name/total/rank to
`spieler_wind`/`spieler`/`punktestand`/`rang` for placement-award calculation.
`Spielinfo` maps its four positions to
`rundenstart`/`rundenende`/`rundendauer`/`rundendauer_text`.
IDs and placement points are derived on import, not extra physical columns.

### Values, ordering and encoding

- Preserve Unicode German sheet/header literals, including `ü` and `ä`.
  `.xlsx` is an OOXML workbook, not delimiter-separated text; there is no
  CSV encoding or decimal-separator setting.
- Wind values are exactly `Osten`, `Süden`, `Westen`, `Norden`.
- Index, doubling, calculated-score, delta, total, rank and duration cells are
  numeric integers for valid app exports. Do not write display values such as
  `1.000` into numeric cells. Negative deltas/totals are valid.
- Player values are text with original spelling. Do not copy private player
  data into examples or normalize names invisibly.
- App exports enumerate plays in ascending one-based order, with each play's
  score rows in input wind order. Metadata is repeated on all four play rows.
- Final standings come from the largest play index, not recomputed from
  aggregate standings across files. Rank-sorted ties remain ties.
- Column widths are presentation only; no formula, chart, macro, named range,
  style or worksheet-color contract is required.

<a id="COMP-TIME"></a>

## COMP-TIME: timestamp variants and provenance

**Verified current behavior; execution-verified historical values and export
shape; source-only play timing.**

| Variant                         | Stored form                                                           | Interpretation                                                       |
| ------------------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------- |
| Historical metadata             | ISO 8601 text with explicit UTC offset                                | Session endpoints, not play endpoints                                |
| Current metadata                | Local offset-aware `isoformat()` text, potentially fractional seconds | Same session semantics                                               |
| Current play columns            | Same timestamp text, repeated per player row                          | Processing time to confirmation time, not full Mahjong play duration |
| Missing live endpoints          | Blank cells                                                           | Unknown, not zero duration                                           |
| Historical missing play columns | No physical play timestamps                                           | Do not fabricate individual play times                               |

All 34 inspected historical files store metadata as text/text/integer/text.
Of their session-start offsets, 32 are `+01:00`, two are `+02:00`; start/end
offsets agree within each inspected file. All timestamps parse as ISO 8601 and
all stored duration seconds match the integer endpoint difference. These are
corpus observations, not a requirement that future recordings use those offsets.

Current import simply copies session endpoints onto every normalized play.
Those copies must be labeled as session bounds in a rebuild, or represented as
unknown play timing with separate provenance. They are not measurements.
Timezone-naive strings, native Excel date cells and inconsistent endpoint
offsets were not observed in the corpus. Supporting them needs an explicit
policy; see [decisions](target-behavior.md#decisions).

<a id="COMP-IMPORT"></a>

## COMP-IMPORT: current import and failure boundaries

**Verified current behavior.** Basic historical loading and the 13-column
mismatch are **execution-verified**; other error paths are **source-only**.

1. Discover direct children matching `*.xls*`. The match is wider than `.xlsx`
   and can include old `.xls`, `.xlsm` and temporary lock files. Matching is
   platform-sensitive and there is no explicit extension allowlist.
2. Use the OOXML reader for the three positional sheets. Reading exceptions
   are caught, logged with the cause, and the file returns no data.
3. Outside that catch, transform the tables by **replacing headers by position**:
   metadata must have four columns, standings four, player-play data eleven.
   Actual header text is not validated.
4. Derive the filename-stem hash ID, final placement awards and wind-to-name
   metadata. Split play and player-play tables as in the logical model.
5. Append nonempty session metadata and mark the filename loaded. A no-data
   read or empty metadata result is marked failed. An empty `Runden` table
   is not independently excluded by this loaded check.
6. Concatenate valid tables; return `loaded` and `failed` filename lists.
   Do not recurse, sort filenames explicitly or report individual errors
   through that return value.
7. If no sessions loaded, analysis raises a no-valid-files error.
   Otherwise generate the dashboard over the loaded tables.

Transformation errors (wrong column count, missing wind metadata, malformed
columns) propagate and stop the whole run rather than become failed-file
entries. A current 13-column export produced the reproduced error:

```text
Length mismatch: Expected axis has 13 elements, new values have 11 elements
```

This occurs in `prepare_round_data` after reading succeeds, before the file
can be appended to loading results. Historical 11-column success does not
prove that all current exports are analyzable.

There is no current explicit checking of duplicate player identities, repeated
play rows, consistent winner/active wind within a play, contiguous numbering,
valid wind vocabulary, numeric types, zero-sum scores, cumulative totals,
rank correctness, end-standings agreement or timestamp validity.

<a id="COMP-MATRIX"></a>

## COMP-MATRIX: compatibility matrix

| Input                                              | Current analyzer                                        | Required replacement / recommendation                                |
| -------------------------------------------------- | ------------------------------------------------------- | -------------------------------------------------------------------- |
| Observed 3-sheet, 11-column historical `.xlsx`     | All 34 loaded in local verification                     | Required support, preserving saved values and files                  |
| Current 3-sheet, 13-column export                  | Reproduced transformation failure                       | Required support; map the common 11 fields and the two timing fields |
| Same columns, wrong header labels                  | Current positional renaming can accept them             | Recommend explicit header validation with actionable errors          |
| Required named sheets reordered                    | Current positional reading can misinterpret/fail        | Recommend name-based import; export still preserves canonical order  |
| Missing sheet / unreadable file                    | Read failure recorded; other readable files can proceed | Recommend per-file causes and partial-success summary                |
| Wrong number of columns / malformed transformation | Can abort entire analysis                               | Recommend file-level validation and isolation                        |
| Old binary `.xls` / unrelated `*.xls*`             | Can be discovered, but OOXML reader can fail            | No required binary `.xls` support; report unsupported format         |
| Empty folder or no valid files                     | No-valid-files error, no loading popup                  | Recommend explicit report including rejected files                   |
| Duplicate names/IDs or conflicting rows            | No validation; collapse or join multiplication possible | Recommend rejection/reporting, never silent merging                  |
| Native dates / timezone-naive values               | Not established by corpus checks                        | Unresolved policy; do not guess an instant                           |

13-column support and historical preservation are approved scope requirements.
Other new recovery/acceptance policies in this table are recommendations, not
claims about the current app.

<a id="COMP-EXPORT"></a>

## COMP-EXPORT: compatible replacement export

**Required preserved behavior**, with the import correction specified above.

- Write all three canonical sheets, in order, with exact headers and no index.
- Write the 13-column current contract for newly played sessions, keeping the
  first 11 positions compatible with historical semantics.
- Export four player rows per play, session-local totals/ranks, and final
  standings from the last play. Preserve the defined scoring and tie rules.
- Write session timing and the actual processing/confirmation play endpoints
  if using the baseline timing semantics. Do not claim these are actual play
  start times. A different timing policy requires an accepted recommendation.
- Preserve integer numeric values and wind/name literals. Blank times mean
  unknown; do not use fake session-copy play timestamps in new exports.
- Require the replacement's own analyzer to import its export and reproduce
  saved score fields, final awards and metric inputs.
- Export must not overwrite historical recordings unintentionally. Filename
  defaults and current save behavior are in
  [FLOW-SAVE](application-flows.md#FLOW-SAVE); safe/atomic retry is recommended.

Compatibility here means interoperability of the recording contract with
historical files and the corrected replacement analyzer. It cannot promise
that the **unmodified current analyzer** accepts a 13-column replacement
workbook. No additional legacy-export mode is required by this specification.

### Recommended import validation/reporting

An accepted [TARGET-IMPORT](target-behavior.md#TARGET-IMPORT) implementation should
classify each discovered candidate as loaded, rejected or unsupported, with
filename, sheet, row/column where relevant, cause and next action. Check:

1. Required sheets, expected header sets and supported 11/13-column layouts.
2. One metadata row; valid session endpoints/duration or explicit unknowns.
3. Exactly one row per wind per play, one winner/active wind per play,
   positive contiguous play numbers and fixed session wind-to-player mapping.
4. Numeric integer fields, supported winds, rank range and identity ambiguity.
5. Derived-field consistency with the rules and agreement between last-play
   rows and `Endstand`. Reject or explicitly report contradictions rather
   than correcting saved scores in place.
6. Optional play timestamps agree across four rows and do not reverse time.

For a mixed folder, continue with valid files and report omissions. If all
files fail, provide the causes without generating a misleading empty dashboard.
The response policy for inconsistent-but-readable history remains a product
decision; strict rejection is the recommendation.

### Desktop migration adapter

The replacement adapter in
[`desktop/src/main/services/excel-workbooks.ts`](../desktop/src/main/services/excel-workbooks.ts)
implements strict whole-file validation for named sheets in any order and both
11- and 13-column `Runden` layouts. It reports each candidate as loaded,
rejected, or unsupported; rejected workbook records are never partially
returned. Issues include the file and, when available, the sheet, row, field,
reason, and corrective action. Lock files and non-`.xlsx` candidates are
reported as unsupported.

Saved score formulas, transfers, running totals, ranks, player identities,
standings, progression, and available timestamps are checked before a file is
accepted. Historical scores are checked without applying the current live-entry
limit of 999,999,999. Numeric cells must still be exactly representable by
JavaScript's integer cell reader; values outside that technical range are
rejected rather than silently rounded.

New exports use canonical sheet and header order with all 13 round fields.
Filename paths are rejected, `.xlsx` is added only when absent, and publication
uses a same-folder temporary file plus a no-overwrite hard link. A cleanup
failure after publication is returned as a warning alongside the successful
destination path, so callers do not mistake an already-written workbook for a
failed save. Import/export work runs through the Electron utility process; the
renderer is not given filesystem access.
