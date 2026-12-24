# Logical data model

[Documentation entry point](README.md) · [Glossary](product-and-domain.md#DOMAIN-TERMS)

This is the canonical data-model document. Logical records do not require a
database. Physical Excel layouts are defined only in
[Excel compatibility](excel-compatibility.md).

<a id="MODEL-LIVE"></a>
## MODEL-LIVE

**Verified current behavior; source-only, with scoring/export execution checks.**

| Entity / field | Type and initial value | Meaning / lifecycle |
| --- | --- | --- |
| Session.players | Ordered list, initially empty | Four players after setup; East through North |
| Session.plays | Ordered list, initially empty | Submitted plays, including a play currently awaiting summary confirmation |
| Session.active_wind | Wind, East | Progresses only on confirmation |
| Session.folder | Path, absent | Recording and analysis folder; retained on reset |
| Session.start_time | Offset-aware timestamp, absent | Captured at setup submission |
| Session.end_time | Offset-aware timestamp, absent | Captured at terminal summary confirmation |
| Session.export_rows | Derived table, initially absent | Recreated from play history for end/save/final screens |
| Session.next_play_number | Integer, derived | `length(plays) + 1`; UI summary subtracts one |
| Player.name | String | Trimmed on setup, otherwise not normalized |
| Player.wind | Wind | Fixed per session |
| Player.total | Integer points, 0 | Accumulated settlement deltas |
| Play.active_wind | Wind | Snapshot of the active wind when submitted |
| Play.winner | Wind | Selected winner |
| Play.scores | List of four scores | Each references a session player |
| Play.start_time | Offset-aware timestamp | Captured during score processing, not when play/entry begins |
| Play.end_time | Offset-aware timestamp, absent until confirmation | Captured by summary confirmation |
| Score.player | Player reference | The player at the input wind |
| Score.gross | Integer points | Entered base points |
| Score.doublings | Integer, default 0 | Entered exponent |
| Score.calculated | Derived integer points | [SCORE-CALCULATED](scoring-rules.md#SCORE-CALCULATED) |
| Score.delta | Integer points, absent before calculation | Signed settlement; applied once on submission |

Player identity and its name-only export discrepancy are defined in
[DOMAIN-IDENTITY](product-and-domain.md#DOMAIN-IDENTITY). There is no persisted
live-state snapshot or reload path.

<a id="MODEL-PERSISTED"></a>
## MODEL-PERSISTED

**Required preserved behavior.** One normally completed saved session contains:

- One metadata row: session start/end, integer duration in seconds, readable
  duration text.
- Four rows per submitted play: one-based play number, active wind, winner,
  player name, player wind, gross points, doubling count, calculated points,
  settlement delta, session-local running total and competition rank.
- Current export additionally repeats play start/end strings on each of the
  four rows of a play. Historical files lack these columns.
- Four final-standings rows from the last play: player wind, name, cumulative
  score and rank, sorted by rank.

Names and winds are text; score/rank/index/duration fields are numeric values,
not locale-formatted strings. Negative deltas and cumulative scores are valid.
Rank, calculated points and running totals are persisted derived values,
not independent inputs. Placement points and analysis session IDs are not
persisted workbook columns.

<a id="MODEL-ANALYSIS"></a>
## MODEL-ANALYSIS

**Verified current behavior; execution-verified historical transformation.**

The analyzer creates three tables, at different granularities. The field names
below are the normalized contract and must not be confused with the UI's
“round” terminology.

### Session metadata (`df_rounds`)

One row per valid input workbook's metadata row; valid exports have one row.

| Field | Type / units | Meaning |
| --- | --- | --- |
| `runden_id` | String, 8 hex characters currently | Filename-stem hash; intended session join key |
| `dateiname` | String | Filename stem, without extension |
| `rundenstart` | Source timestamp value | Session start, copied without current importer date parsing |
| `rundenende` | Source timestamp value | Session end |
| `rundendauer` | Integer seconds in valid files | Persisted elapsed session time |
| `rundendauer_text` | String | Persisted readable duration |
| `spieler_osten`, `spieler_sueden`, `spieler_westen`, `spieler_norden` | Strings | Names from final standings at each fixed wind |
| `siegerpunkte_osten`, `siegerpunkte_sueden`, `siegerpunkte_westen`, `siegerpunkte_norden` | Integers, placement points | Award from each final standings rank |

The importer assigns player and award columns while iterating final standings.
Repeated rows for a wind overwrite earlier values. Missing winds can leave
required columns absent and fail selection. It does not validate one metadata
row, valid durations or unique IDs.

### Play metadata (`df_games`)

Intended key `(runden_id, spiel_index)` and one row per play.

| Field | Type / units | Meaning |
| --- | --- | --- |
| `runden_id` | String | Parent session |
| `spiel_index` | Integer, one-based | Session-local play number |
| `wind_des_spiels` | Wind string | Active wind for that play |
| `gewinner_wind` | Wind string | Selected winner |
| `spielstart` | Source timestamp value | Current historical importer copies session start to every play |
| `spielende` | Source timestamp value | Current historical importer copies session end to every play |

Rows are deduplicated by the complete triple `(spiel_index, wind_des_spiels,
gewinner_wind)` before attaching the session ID. Conflicting values for one
play index create multiple rows rather than a validation error. Joining those
rows to scores can multiply metric observations.

Historical `spielstart`/`spielende` are **session-bound copies**, not measured
play times. Current 13-column exports contain processing-to-confirmation
times, but the current importer cannot normalize that layout.

### Player-play distribution (`df_points`)

Intended key `(runden_id, spiel_index, player identity)`. Existing prose used
name as the last key; for valid unique names it is equivalent to player wind.
Do not claim uniqueness when duplicate names are accepted.

| Field | Type / units | Meaning |
| --- | --- | --- |
| `runden_id` | String | Parent session |
| `spiel_index` | Integer, one-based | Parent play |
| `spieler` | String | Name used for cross-session grouping |
| `spieler_wind` | Wind string | Fixed player wind in that session |
| `punkte_brutto` | Integer points | Gross points |
| `verdopplungen` | Integer | Doubling exponent |
| `punkte_netto` | Integer points | Calculated points before settlements |
| `punkte_delta` | Signed integer points | Settlement delta |
| `punktestand` | Signed integer points | Session-local cumulative score after the play |
| `rang` | Integer 1 through 4 | Competition rank after the play |

Rows retain input order; they are not deduplicated or recalculated on import.
All active aggregate metrics use these saved values, not regenerated scoring.
Proposed validation should report contradictions, not silently rewrite history.

<a id="MODEL-RELATIONSHIPS"></a>
## MODEL-RELATIONSHIPS

```mermaid
erDiagram
    SESSION ||--|{ PLAYER : assigns_fixed_winds
    SESSION ||--o{ PLAY : contains_in_order
    PLAY ||--|{ PLAYER_PLAY : records_four_scores
    PLAYER ||--o{ PLAYER_PLAY : receives_settlements
    SESSION ||--o| WORKBOOK : exports_on_save
```

A live session can have zero plays; a normally completed workbook has at least
four. Each play has four player-play records, sharing play metadata. Analysis
session IDs join metadata to plays and player-play records; no persisted global
player identity exists. The session-wide wind-to-player mapping is fixed.

<a id="MODEL-TIME-AND-NULLS"></a>
## MODEL-TIME-AND-NULLS

**Verified current behavior; source-only except historical value types.**

- Current live times are captured with the system's local UTC offset and
  serialized as ISO 8601 strings, including the offset and available fractional
  seconds. Workbook cells are text, not Excel timezone-aware date cells.
- Duration is `int((session_end - session_start).total_seconds())`.
  The exporter writes `Hh Mm Ss` text, e.g. `1h 1m 1s` for 3,661 seconds.
  This includes entry, review and pauses, but excludes folder/setup time
  before submitting names and time spent saving after completion.
- If either session endpoint is missing, all four metadata values are blank.
  If a play endpoint is missing, that play's corresponding export field is
  blank. Completed normal flows set the endpoints.
- Valid completed files require numeric score fields and valid winds.
  Current import does not explicitly enforce non-nullness, integer types,
  chronology, rank consistency or zero-sum totals. Blank spreadsheet cells
  typically become missing values on loading.
- Recommended target handling distinguishes unknown historical play times from
  genuine endpoints, parses instants with offsets for ordering, and reports
  invalid values. This is not current importer behavior.

Additional transient analysis fields include `continuous_game_index`,
`cumulative_points`, `final_spiel_index`, and per-session leader sums.
They are defined by their [metrics](analytics.md) and are not workbook fields.
