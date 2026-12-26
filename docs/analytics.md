# Analytics

[Documentation entry point](README.md) · [Normalized input model](data_structure.md#MODEL-ANALYSIS)

The current dashboard has **one overview page and eight charts**, not the
multiple pages or rank timeline described in older planning documents.
Definitions below are **required preserved behavior**, except explicitly
identified defects/recommendations. Source-only and execution evidence are
distinguished in the [source map](source-map.md).

## Shared input semantics

- Analyze all successfully loaded files from the selected folder together.
  There is no current session/player/date filter.
- Use saved values; do not recalculate scoring on import.
- Group player metrics by exact `spieler` name across files, irrespective of
  changing player wind. There is no alias resolution or participant-count
  normalization.
- Use `punkte_netto` for calculated points and `punkte_delta` for settlement.
  `punktestand` resets per session; the all-session timeline does not.
- Final placement awards come from `Endstand`; final wind-win counts come
  from the last play's `Runden` ranks. Agreement is assumed, not validated.
- Placement ranking determines the shared player/color order for player
  boxes and average charts. The total-points podium sorts independently.
  Players missing from standings metadata can appear in total/timeline
  aggregates but be absent from the metadata-driven box order or categorical
  averages. Valid complete data should use the same player population.
- Ties in chart totals do not share podium colors: colors follow sorted
  position, not competition rank. Placement ties retain accumulation order;
  total-points sorting does not establish a business tie-order rule.

<a id="METRIC-PLACEMENT"></a>
## METRIC-PLACEMENT: Podium - Siegerpunkte

| Aspect | Definition |
| --- | --- |
| Input | Session metadata's four wind-name and wind-award pairs |
| Grouping | Sum awards across all rows/winds with the same player name |
| Formula | `placement_total[name] = sum(saved final-rank awards for name)` |
| Output | Descending player bars, integer placement points |
| Denominator / filter | None; every loaded session contributes |
| Ties | Full awards per [SCORE-PLACEMENT](scoring-rules.md#SCORE-PLACEMENT); no splitting |
| Presentation | First four positions use podium colors; later positions use gray; labels inside bars |

This is not the count of plays won and not a sum of settlement points.
Player colors used elsewhere are assigned from this descending player order
with a repeating distinguishable palette.

<a id="METRIC-TOTAL"></a>
## METRIC-TOTAL: Podium - Gesamtpunktzahl

```text
total[name] = sum(punkte_delta for every player-play row with that name)
```

Display descending bars. Units are signed settlement points; negative totals
remain negative. There is no division by sessions or plays, and this is not
the sum of every persisted running total (which would repeatedly count
earlier plays). All names in player-play data participate.

Text labels at the zero baseline use integer conversion and German thousands
separators. Bar values retain the actual numeric total. With valid zero-sum
files and no missing/duplicate rows, the sum over all players is zero.

<a id="METRIC-TIMELINE"></a>
## METRIC-TIMELINE: all-session cumulative points

**Verified current behavior; chronology defect execution-verified.**

1. Left-join player-play rows to session `rundenstart` using `runden_id`.
2. Initially sort by `rundenstart`, then `spiel_index`.
3. Group by `(runden_id, spiel_index)` with the default sorted grouping and
   assign a zero-based group number.
4. Sort by that group number. It orders sessions lexicographically by ID
   (the filename-stem hash), then by play index, **overriding chronological
   session order** from step 2.
5. Within each player name, cumulatively sum `punkte_delta` in this final
   order. Plot x = group number + 1, y = cumulative sum, one line with
   markers per player. Trace order is alphabetical by name.

There is no reset at a new session and no initial zero point. If a player
did not participate in a session, there are no inserted points for them;
their next observed cumulative value retains earlier totals. The numeric
global index represents observed `(session, play)` groups, not real elapsed
time. Repeated wind plays each get a new index.

The x-axis starts at play 1. Tick interval is 1 if the maximum **zero-based**
index is at most 25, otherwise 2: up to 26 observed plays get interval 1.
This is presentation, not a change in observations.

Recommended [TARGET-CHRONOLOGY](target-behavior.md#TARGET-CHRONOLOGY) orders sessions
by parsed session-start instants then play number, using a documented
deterministic tie-breaker. It changes intermediate points and x order, not
final sums or other metric definitions. Do not silently claim the current
timeline is chronological.

<a id="METRIC-DISTRIBUTION"></a>
## METRIC-DISTRIBUTION: Punkteverteilung je Spieler (Boxplot)

- One box per player, with one observation per imported player-play row.
- Default observations are `punkte_netto`; the metric switch selects
  `punkte_delta`.
- Pool all plays and sessions for that player; do not sum per session first,
  divide by participation or restrict to wins.
- Units are points. The box communicates median, quartiles, spread and
  outliers rather than totals. Zero scores are real observations.
- Player order follows the placement podium. No custom quartile, whisker,
  mean or point-display override is set by the application.

The source delegates statistics to the chart renderer's default **linear**
method. Inspection of the locally installed renderer established this exact
definition for sorted observations `v[0..n-1]`:

```text
percentile(p):
    h = n * p - 0.5
    if h < 0: return v[0]
    if h > n - 1: return v[n - 1]
    interpolate linearly between v[floor(h)] and v[ceil(h)]
Q1 = percentile(0.25)
median = percentile(0.5)
Q3 = percentile(0.75)
IQR = Q3 - Q1
lower_whisker = min(Q1, smallest observation >= Q1 - 1.5 * IQR)
upper_whisker = max(Q3, largest observation <= Q3 + 1.5 * IQR)
```

Empty samples have no box; one observation has identical quartiles/whiskers.
Observations outside the whiskers are outliers. Do not substitute the common
`(n - 1) * p` percentile convention: it gives different quartiles.
These defaults are **renderer-source-verified**, not browser-render-verified.
Preserve both the population and these statistical definitions with different
tooling. Exact rendered outlier/hover presentation was not exercised locally.

<a id="METRIC-AVERAGE"></a>
## METRIC-AVERAGE: Ø Punkte

For each exact player name:

```text
mean_calculated = sum(nonmissing punkte_netto) / count(nonmissing punkte_netto)
mean_delta      = sum(nonmissing punkte_delta) / count(nonmissing punkte_delta)
```

Default is calculated points; the switch selects delta. Both are per **play
observation**, not averages of session means, and a player's number of
participating plays is the denominator. Repeated winds contribute extra
observations normally.

Bars retain fractional means. Text labels convert to integers by truncating
toward zero, not rounding; e.g. `176.666...` displays `176`, `-193.333...`
displays `-193`. Shared player order/colors come from placement totals.

<a id="METRIC-LEADER-DISTRIBUTION"></a>
## METRIC-LEADER-DISTRIBUTION: Punkte als Spielführer

1. Left-join player-play rows to play metadata on `(runden_id, spiel_index)`.
2. Keep only rows with `spieler_wind == wind_des_spiels`.
3. Group by `(runden_id, spieler)` and sum `punkte_netto` or `punkte_delta`.
4. Draw one box per player from these **per-session leader totals**.

A long session or repeated active-wind wins can produce a larger session
total. This is not a per-play box and not an average. A player with no leader
play in a session has no observation for that session, not an inserted zero.
Players with no leader observations overall can have empty boxes in the
metadata-driven player order.

The calculated and delta group tables are outer-joined and missing resulting
values are filled with zero. This is a local operation on these aggregate
tables, not a general missing-player imputation policy. The metric switch
selects the input unit; renderer-statistics limitations are the same as for
the general distribution.

<a id="METRIC-LEADER-AVERAGE"></a>
## METRIC-LEADER-AVERAGE: Ø Punkte als Spielführer

Use the same joined/filter-selected **individual player-play rows** as the
leader distribution, but calculate the mean directly:

```text
leader_mean_calculated[name] =
    sum(nonmissing calculated points on leader plays for name)
    / count(nonmissing calculated points on leader plays for name)
```

The delta variant substitutes `punkte_delta`. The denominator is leader
**plays**, not sessions and not the number of box observations. A player
with no leader plays is omitted from this bar table, not displayed as zero.
Bar values retain fractions; labels truncate to integers. Ordering/colors
follow placement totals.

Both average charts share the y-axis range for the selected unit. Compute
min/max over both sets of means; add 10% of their range above/below (100
points if the range is zero); ensure the lower bound is at most zero.
Switching units updates both ranges together.

<a id="METRIC-WIND"></a>
## METRIC-WIND: Wind-Vorteil Analyse

1. For each `runden_id`, find maximum `spiel_index` in player-play data.
2. Keep rows at that index whose saved `rang` is 1.
3. Count those rows by `spieler_wind`.
4. For each fixed wind in East/South/West/North order:

```text
win_rate[wind] = rank1_final_row_count[wind] / number_of_session_metadata_rows * 100
```

Display a percentage bar, its absolute win count, and a dashed 25% reference
line. No significance test or causal claim is calculated. This measures
**session victory at a fixed player wind**, not play wins or active-wind wins.

Each tied rank-1 player counts fully. Four tied firsts in one session yield
`100%, 100%, 100%, 100%`; rates need not sum to 100%. Missing wins for a wind
are zero. If session count is zero, the formula uses zero rates (normal
orchestration rejects no-loaded-session input earlier). Duplicated metadata
or score rows distort the denominator/numerator rather than being deduplicated.

<a id="METRIC-INTERACTION"></a>
## METRIC-INTERACTION: dashboard actions and output

**Verified current behavior; source-only except trace-mask construction.**

- The only navigation button is `Gesamtansicht - alle Runden`, which selects
  the overview and scrolls to the top. No detail page or per-session filter
  is active.
- `Nettopunkte` is the default metric button; `Punkte Delta` switches the
  general boxes/averages and leader boxes/averages together, including units
  and average-axis ranges. Podiums, cumulative timeline and wind rates stay
  unchanged. It does not filter underlying records or change saved files.
- Only player cumulative lines contribute legend entries. Default chart
  interactions allow hover, legend visibility selection and chart controls
  such as zoom/pan/reset/image export. They do not write application data.
  Exact browser behavior and modebar affordances were not runtime-tested.
- The navigation explanation distinguishes points after doublings from
  settlement including other players' debts. This distinction is essential.
- The HTML is written in UTF-8 to
  `selected_folder / ("Auswertung_" + selected_folder.parent.name + ".html")`.
  It uses the **parent folder's name**, not the selected folder's own name.
  Re-running replaces this dashboard file.
- Chart JavaScript is referenced from an external CDN. A generated HTML file
  is not guaranteed to render offline.
- The Electron replacement keeps the parent-folder-derived filename and
  replacement behavior, but embeds its chart runtime in generated HTML. The
  standalone report renders offline. Report generation and opening it in the
  operating system are separate actions; an opening error does not remove the
  generated report.
- Source generates the same `overview-page` ID for the outer page and the
  embedded chart div. This is a source-observed markup ambiguity, not a
  reproduced browser failure. A rebuild should use distinct identifiers.

The current overview has eight axes/charts; duration is loaded metadata, not
an active duration chart. No rank/placement timeline, player-detail page,
editable table, or session dropdown should be claimed as current.

## Missing or malformed data

These are current aggregate behavior/limitations, not a recommended recovery
policy:

| Condition | Consequence |
| --- | --- |
| Missing grouping name | Default grouping excludes null names; other loops may still encounter them |
| Missing numeric values | Sum/mean generally skip missing values; all-missing sums can appear as zero, means as missing |
| Missing mean used for text | Integer conversion can fail the whole chart generation |
| Missing session/play join | Leader equality fails, excluding the observation; timeline ordering can lose usable grouping |
| Conflicting play metadata | Nonunique joins can duplicate observations and distort leader metrics |
| Missing player in a session | No general zero-padding or “did not play” observation |
| Duplicate filename IDs | Sessions can merge at joins/grouping, making metrics unreliable |

There is no common missing-data validation/reporting layer. Valid inputs should
not exercise these ambiguities. Recommended importer validation must not
silently change metric denominators, normalize ties or merge identities.

## Deterministic analysis fixture

This short fixture checks aggregation, not live-session termination. Session
`z` begins before session `a`; current lexical ID ordering nonetheless puts
`a` first. Each row below is a play; vector order is A/East through D/North.
All player names are identical across sessions.

| Session, play | Active / winner | Calculated points | Settlement deltas |
| --- | --- | --- | --- |
| z, 1 | East / East | 80, 40, 20, 10 | 480, -110, -170, -200 |
| z, 2 | East / South | 80, 40, 20, 10 | 180, 160, -150, -190 |
| a, 1 | South / South | 20, 80, 10, 0 | -130, 480, -160, -190 |

Final ranks: `z = (1, 2, 3, 4)`, `a = (2, 1, 3, 4)`, so awards from consistent
standings are `(2, 1, 0, 0)` and `(1, 2, 0, 0)`.

| Metric | Expected A, B, C, D values |
| --- | --- |
| Placement totals | 3, 3, 0, 0 |
| Settlement totals | 530, 530, -480, -580 |
| Mean calculated points | 60, 160/3, 50/3, 20/3 |
| Mean deltas | 530/3, 530/3, -160, -580/3 |
| General box samples for A | Calculated: 80, 80, 20; delta: 480, 180, -130 |
| Leader session-sum samples | A: calculated 160, delta 660; B: calculated 80, delta 480; C/D: no samples |
| Leader per-play means | A: calculated 80, delta 330; B: calculated 80, delta 480; C/D: absent |
| Final wind-win rates | East 50%, South 50%, West 0%, North 0% |

Current timeline order is `(a,1), (z,1), (z,2)`:
A `(-130, 350, 530)`, B `(480, 370, 530)`,
C `(-160, -330, -480)`, D `(-190, -390, -580)`.
Recommended chronological order is `(z,1), (z,2), (a,1)`:
A `(480, 660, 530)`, B `(-110, 50, 530)`,
C `(-170, -320, -480)`, D `(-200, -390, -580)`.
