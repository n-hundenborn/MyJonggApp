# Scoring rules

[Documentation entry point](README.md) · [Terminology](product-and-domain.md#DOMAIN-TERMS)

All rules on this page are **required preserved behavior**. Formulas,
competition ranking and progression have **execution-verified** evidence;
score-control behavior is **source-only** unless stated otherwise.

<a id="SCORE-CALCULATED"></a>
## SCORE-CALCULATED

For player `i`, let `b[i]` be gross points and `d[i]` the doubling count:

```text
c[i] = b[i] * 2^d[i]
```

Normal UI inputs are digit-filtered single-line fields. Blank is zero. There
is no automatic winner bonus, floor, rounding, payout cap or rule-based
validation of the entered Mahjong score.

Current submission rejects a calculated value **greater than 999,999,999**,
accepting equality. This is a per-player calculated-points limit, not a limit
on `delta[i]` or cumulative points. There is no explicit upper bound on the
doubling count before exponentiation; even a zero gross value can lead to an
expensive intermediate calculation. Parsing/overflow errors produce an error
popup. The backend does not independently apply these UI checks.

The proposed safe-input handling must preserve this threshold; see
[TARGET-INPUT](target-behavior.md#TARGET-INPUT).

<a id="SCORE-TRANSFERS"></a>
## SCORE-TRANSFERS

For every unordered pair `(i, j)`, let `a` be the active wind and `w` the
selected winner. Define:

```text
factor(i, j) = 2 if wind[i] == a or wind[j] == a else 1
```

There are six pairs for four players. The factor is **2, never 4**, even for
a pair involving the winner and the active-wind player.

- If `i` is the winner, `j` pays `factor * c[i]` to `i`.
- If `j` is the winner, `i` pays `factor * c[j]` to `j`.
- Otherwise the pair settles `factor * (c[i] - c[j])` toward `i`.
  A negative amount means `i` pays `j`. Equal non-winner values settle zero.
- The winner's opponent's calculated score does not reduce payment to the
  winner. The other three players still settle amongst themselves.

### Normative pseudocode

```text
delta[all four players] = 0
for each unordered pair (i, j):
    m = factor(i, j)
    if wind[i] == winner:
        amount_to_i = m * c[i]
    else if wind[j] == winner:
        amount_to_i = -m * c[j]
    else:
        amount_to_i = m * (c[i] - c[j])
    delta[i] += amount_to_i
    delta[j] -= amount_to_i
```

Every adjustment is balanced. Verify `sum(delta) == 0`. A losing player can
have a positive delta; a selected winner with zero calculated points receives
zero from their winning pairs. Scores do not determine the selected winner.

<a id="SCORE-CUMULATIVE"></a>
## SCORE-CUMULATIVE

```text
total[i, 0] = 0
total[i, n] = total[i, n - 1] + delta[i, n]
```

Current submission sets score deltas and immediately adds them to live player
totals before adding the play to session history. Summary confirmation does
not add them again. Saved running sums are rebuilt from history starting at
zero, not copied from an initial bankroll. For unique names they must equal
live player totals. See the [duplicate-name limitation](product-and-domain.md#DOMAIN-IDENTITY).

<a id="SCORE-RANK"></a>
## SCORE-RANK

Sort descending cumulative score and assign:

```text
rank[i] = 1 + count(players whose cumulative score is strictly greater)
```

Examples: `100, 50, 50, -200` -> `1, 2, 2, 4`;
`100, 100, 0, -200` -> `1, 1, 3, 4`;
`0, 0, 0, 0` -> `1, 1, 1, 1`.

Live standings retain player order within equal ranks. Export final standings
sort by rank; a deterministic tied-row ordering is not guaranteed by that
sorting call. Final ranks are computed from all four totals after the play,
not midway through applying player rows.

The current completion headline chooses the first final rank-1 row rather
than naming every tied winner. This does not remove other players' rank 1.
See [TARGET-TIES](target-behavior.md#TARGET-TIES).

<a id="SCORE-PROGRESSION"></a>
## SCORE-PROGRESSION

Players keep their winds. The **active wind**, not seats, changes only after
summary confirmation:

| Active wind | Winner equals active wind | Other winner |
| --- | --- | --- |
| East | Repeat East | Advance South |
| South | Repeat South | Advance West |
| West | Repeat West | Advance North |
| North | Repeat North | End session; no next wind |

There is no fixed play-count limit; repeated active-wind wins can extend a
session indefinitely. Every valid completed session has at least four plays,
but there is no early-completion button. Trying to request a wind after North
directly raises an error; the terminal check must happen before advancement.

<a id="SCORE-PLACEMENT"></a>
## SCORE-PLACEMENT

Placement points exist in analysis, not as additional live score transfers:

```text
award(rank) = 2 if rank == 1 else 1 if rank == 2 else 0
```

Awards use the saved `Endstand` ranks. Ties are not shared or normalized:

| Final ranks | Awards in the same order | Sum |
| --- | --- | --- |
| 1, 2, 3, 4 | 2, 1, 0, 0 | 3 |
| 1, 2, 2, 4 | 2, 1, 1, 0 | 4 |
| 1, 1, 3, 4 | 2, 2, 0, 0 | 4 |
| 1, 1, 1, 1 | 2, 2, 2, 2 | 8 |

Do not force the session award total to three. Wind advantage uses final
rank-1 player rows from `Runden`, while placement awards use `Endstand`;
inconsistent sheets can therefore produce conflicting results.

<a id="SCORE-EXAMPLES"></a>
## SCORE-EXAMPLES

All values below are integer points. Player order is A/East, B/South,
C/West, D/North. Gross inputs `(40, 40, 20, 10)` and doubling inputs
`(1, 0, 0, 0)` produce calculated points `(80, 40, 20, 10)`.

### Fully worked play: active East, winner South

| Pair | Factor | Direction | Transfer |
| --- | --- | --- | --- |
| A-B | 2 | A pays winner B | 80 |
| A-C | 2 | C pays A: `(80 - 20) * 2` | 120 |
| A-D | 2 | D pays A: `(80 - 10) * 2` | 140 |
| B-C | 1 | C pays winner B | 40 |
| B-D | 1 | D pays winner B | 40 |
| C-D | 1 | D pays C: `20 - 10` | 10 |

```text
A: -80 + 120 + 140 = 180
B:  80 +  40 +  40 = 160
C: -120 - 40 +  10 = -150
D: -140 - 40 - 10 = -190
Sum = 0
```

This covers a winner-active pair (factor 2), a winner-other pair (factor 1),
an active-non-winner pair (factor 2) and a non-winner pair (factor 1).

### Every winner wind, active East

| Winner | A delta | B delta | C delta | D delta | Sum |
| --- | ---: | ---: | ---: | ---: | ---: |
| East | 480 | -110 | -170 | -200 | 0 |
| South | 180 | 160 | -150 | -190 | 0 |
| West | 180 | -70 | 80 | -190 | 0 |
| North | 180 | -70 | -150 | 40 | 0 |

When East wins, each opponent pays `2 * 80 = 160`, giving East 480.
The losing B-C, B-D and C-D pairs then transfer 20, 30 and 10 respectively,
producing the displayed loser deltas.

### Repetition, cumulative scores and progression

Play 1: active East, winner East, first table row above. Confirming repeats East.
Play 2: same inputs, active East, winner South, second table row. Confirming
advances South.

| Player | Total after play 1 | Play 2 delta | Total after play 2 | Rank after play 2 |
| --- | ---: | ---: | ---: | ---: |
| A | 480 | 180 | 660 | 1 |
| B | -110 | 160 | 50 | 2 |
| C | -170 | -150 | -320 | 3 |
| D | -200 | -190 | -390 | 4 |

### Equal non-winners and zero

With calculated points `(10, 20, 20, 20)`, active East and winner East,
each opponent pays 20; their mutual transfers are zero. Deltas:
`(60, -20, -20, -20)`, ranks `(1, 2, 2, 2)`.

With all gross points zero and doublings zero, any winning wind and any
active wind produce deltas `(0, 0, 0, 0)` and ranks `(1, 1, 1, 1)`.
Wind progression still uses the selected winner, not the tie.

### North termination

Confirming a North-wind play won by North repeats North. Confirming one won
by East, South or West ends the session after keeping that play's deltas;
it does not rotate to East or discard the terminal play.
