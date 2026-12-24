# Product and domain

[Documentation entry point](README.md)

<a id="PRODUCT-SCOPE"></a>
## PRODUCT-SCOPE

**Required preserved behavior; source-only evidence.**

MyJongg assists one local operator in recording scores for four human players.
It calculates settlements, tracks cumulative standings and the active wind,
finishes a session after the defined North-wind condition, saves Excel results,
and analyzes existing workbooks in a selected folder.

The players determine their Mahjong results outside the application. The
operator supplies gross scores, doubling counts and exactly one winner per
play. The application does not validate tile arrangements or derive a winner
from scores. A winner can have fewer calculated points than another player.
Do not import external or “standard Mahjong” rules.

The current UI uses German labels. The specification uses English explanations
and preserves significant German terminology and exact Excel literals.

### Included

- Folder selection/creation and switching between play and analysis.
- Four-player setup, score entry, results review, standings, wind progression,
  completion, named saving, folder opening and restarting.
- Historical workbook analysis, normalized records, eight dashboard charts,
  metric switching, and file-loading feedback.
- Existing timing and persistence semantics, including their limitations.

### Not current product behavior

No active tile simulation, authentication, cloud sync, autosave, resume/import
into live play, editing/undo of a submitted play, early-finish action, player
directory, multi-session selection filter, detailed dashboard page, rank
timeline or placement-points timeline was found. Installation, packaging,
CI/CD, deployment, dependency inventories and pixel-perfect styling are outside
this specification. Experimental notebooks are not active product features.

<a id="DOMAIN-TERMS"></a>
## DOMAIN-TERMS

**Required preserved behavior.** Use **session** and **play** consistently; the
source overloads “game,” “round,” “Spiel” and “Runde.”

| Specification term | Source / UI / Excel term | Meaning |
| --- | --- | --- |
| Session | `Game`; “Neue Runde”, “Rundenauswertung”, `runden_id` | One complete recording with four fixed player winds; normally one workbook |
| Play | `Round`; “Spiel N”, Excel `Runde`, `spiel_index` | One submitted set of four scores and one winner |
| Player wind | `Player.wind`, Excel `Wind`, `spieler_wind` | Fixed position: East, South, West or North |
| Active wind | `Game.round_wind`, `Round.round_wind`, `Wind der Runde`, `wind_des_spiels` | Position whose participation doubles a pairwise settlement |
| Leader | “Spielführer” | Player whose fixed wind equals the active wind for that play |
| Winner of a play | `Round.winner`, `Gewinner`, `gewinner_wind` | Explicitly selected wind, not a derived rank |
| Session winner | Final `Rang == 1` | Player(s) tied for the largest cumulative score |
| Gross/base points | `Score.points`, `Basispunkte`, `punkte_brutto` | Nonnegative integer supplied in normal UI use |
| Doublings | `doublings`, `Verdopplungen`, `verdopplungen` | Exponent applied to gross points |
| Calculated points | `calculated_points`, `Rundenpunkte`, analysis `punkte_netto`, “Nettopunkte” | Gross points multiplied by the doubling factor; not a settlement |
| Settlement delta | `Score.net_points`, `Punkteänderung`, `punkte_delta`, “Punkte Delta” | Signed net amount received from all other players |
| Session cumulative score | `Player.points`, `running_sum`, `Laufende Summe`, `punktestand` | Sum of a player's settlement deltas in this session, starting at zero |
| Placement points | `siegerpunkte`, “Siegerpunkte” | Analysis award from final rank: 2 for rank 1, 1 for rank 2, otherwise 0 |
| All-session total | “Gesamtpunktzahl” | Sum of settlement deltas by player name across analyzed files |

Exact wind values, in order, are **`Osten`, `Süden`, `Westen`, `Norden`**.
Short forms such as `Ost` or `Nord` are not workbook values.

<a id="DOMAIN-IDENTITY"></a>
## DOMAIN-IDENTITY

**Verified current behavior; source-only.**

- During play, player equality uses `(name, wind)`, not cumulative points.
  Winds stay assigned to the same players throughout a session; players do not
  rotate seats when the active wind changes.
- Setup trims leading/trailing whitespace. Empty names are filled from a
  configured pool of humorous German names, sampled without repetition among
  the automatically chosen names; fallback is `Spieler N`.
- Entered duplicate names are not rejected. Automatically chosen names are not
  checked against entered names. A collision can therefore occur.
- Export running totals/ranks use name-only dictionary keys. Two equal names at
  different winds collapse there even though live players are distinct.
- Analysis groups by exact name string across files, including across different
  winds. It does not resolve aliases or distinguish two people with the same
  name. Case and spelling matter; imported names are not normalized.
- Current session analysis IDs are eight hexadecimal characters from the MD5
  digest of the UTF-8 filename **stem**, not workbook content or a stored UUID.
  Renaming changes the ID; changing content under the same stem does not.
  Duplicate stems/hash collisions are not handled.

See [identity recommendations](target-behavior.md#TARGET-IDENTITY) before choosing
a replacement identity policy. Examples in this set use Player A through D,
assigned East through North; no real player records are reproduced.

<a id="DOMAIN-INVARIANTS"></a>
## DOMAIN-INVARIANTS

**Required preserved behavior** for normal, valid sessions:

1. Exactly four players, one at each wind in the stated order.
2. Four score rows and exactly one winning wind per play.
3. Gross points and doubling counts are integers; normal score-entry controls
   filter to digits and treat empty values as zero. The current upper threshold
   applies to calculated points, not settlement deltas.
4. All players start at zero; there is no initial bankroll.
5. Each pair is settled once. Total deltas for a play and total cumulative
   scores for a session are zero.
6. A submitted play retains its active wind even after the session advances.
7. Ranks are descending competition ranks, including skipped ranks after ties.
8. The active wind starts East, repeats when that wind wins, otherwise advances
   East -> South -> West -> North. A non-North winner at active North ends the
   session; a North winner at active North repeats North.
9. Calculated points, settlement deltas and placement points are different units
   and must never be substituted for one another.
10. Saved play order is one-based and session-local. Cross-file chronology is a
    separate analysis concern.

The backend itself does not enforce all structural invariants. Missing winds,
invalid inputs and duplicate names should not be treated as supported domain
variants. Current defects and recommended validation are listed separately.

<a id="DOMAIN-LIFECYCLE"></a>
## DOMAIN-LIFECYCLE

The current session exists in memory, beginning with no folder, no players,
no timestamps and no plays. Folder choice persists through reset. Session
timing begins when player setup is submitted and ends when the terminal
play's summary is confirmed. A successful save is a separate event; it does
not define the session end time. Restart clears the session and returns to
folder selection with the folder retained.

The [flows](application-flows.md) define the important distinction between
score submission (current commit point) and summary confirmation (timing,
progression or completion).
