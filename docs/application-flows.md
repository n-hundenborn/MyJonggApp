# Application flows

[Documentation entry point](README.md) · [Domain](product-and-domain.md)

Unless a recommendation is explicitly linked, these are **verified current
behavior, source-only**, and define the faithful baseline. No GUI session was
launched to verify widget event ordering, keyboard dispatch or platform dialogs.
Preserve successful user journeys; do not silently reproduce identified failures
as desired behavior.

## Navigation

```mermaid
flowchart TD
    W[Welcome: storage folder] --> M[Mode selection]
    M -->|Back| W
    M -->|New session| S[Four-player setup]
    M -->|Analyze folder| A[Loading, report and external dashboard]
    A --> M
    S --> E[Score entry]
    E -->|Calculate: commits scores| R[Play summary]
    E -->|Back, after first play only| B[Standings]
    R -->|Confirm, nonterminal| B
    B --> E
    R -->|Confirm, terminal| G[Session results]
    G --> V[Save session]
    V -->|Successful save, then Continue| F[Final statistics]
    F -->|New session: reset, keep folder| W
```

Analysis stays on the mode screen while producing an external HTML file. It is
not a registered evaluation screen. Folder-opening actions do not navigate.

```mermaid
stateDiagram-v2
    [*] --> NoFolder
    NoFolder --> FolderChosen: select or use default
    FolderChosen --> Ready: continue, create folder if absent
    Ready --> Playing: submit player setup, record session start
    Playing --> AwaitingConfirmation: submit scores, append play, change totals
    AwaitingConfirmation --> Playing: confirm, repeat or advance active wind
    AwaitingConfirmation --> Completed: confirm terminal play, record session end
    Completed --> Saved: successful explicit Excel save
    Saved --> Ready: restart, clear session but retain folder
```

These lifecycle states explain observable behavior; they are not new persisted
fields. Failed validation remains in score entry. A failed save remains in the
save screen. There is no current resume state.

<a id="FLOW-FOLDER"></a>
## FLOW-FOLDER: select storage

| Action | Preconditions | Mutation / outcome | Failure or cancellation |
| --- | --- | --- | --- |
| Enter welcome | Initial launch or restart | Display selected folder or `Kein Ordner ausgewählt`; Continue enabled only if a folder is set | No folder means disabled Continue |
| `Rundenordner auswählen/erstellen` | Welcome | Open directory picker, starting in the previous folder if it exists, otherwise program directory; selected path becomes session folder | Cancel retains prior selection and stays; dialog errors are only printed |
| `Verwende mahjongg-YYYY-MM-DD` | Welcome | Set today's default folder path; do not create it yet | No explicit writability validation |
| `Weiter` | Folder selected | Create directory if absent, then enter mode selection | Directory-creation exceptions are not caught in this action |

“Program directory” is the current working directory in script execution and
the executable's containing directory in a bundled run. Selecting a path does
not verify that it is a writable directory. A missing selection is printed
rather than robustly guarded if the disabled action is invoked programmatically.
No special keyboard action is registered here.

<a id="FLOW-MODE"></a>
## FLOW-MODE: choose play or analysis

Entering mode selection refreshes the folder label and clears the old status
message. `Neue Runde` enters player setup; it does not itself reset session
state. The normal restart path already reset it. `Zurück` returns to welcome
to change folders. `Ordner öffnen` requests the OS explorer for the selected
existing path; missing selection/path sets an error status.

The mode screen uses a Windows-specific opening operation without a local
catch for its folder-opening action. Portable opening is a
[recommended correction](target-behavior.md#TARGET-OPEN), not verified working
on every platform. No special keyboard shortcut is bound on this screen.

<a id="FLOW-SETUP"></a>
## FLOW-SETUP: four players

- Entering setup clears all four name fields, in East/South/West/North order.
- Name fields are single-line. Enter advances to the next name; Enter in the
  fourth field invokes `Runde starten`. Tab is not inserted as text.
- Submission trims each name. Blank fields use the configured default-name
  pool and fallback described in [identity](product-and-domain.md#DOMAIN-IDENTITY).
  There is no rejection of blanks, duplicate entered names or name length.
- Assign the four winds in order, initialize player scores to zero, capture
  session start, and enter score entry for play 1. Initial standings are skipped.
- No setup Back button is declared.

<a id="FLOW-ENTRY"></a>
## FLOW-ENTRY: enter a play

On every entry, reconstruct the four player rows, clear previous inputs and
winner selection, and highlight the active-wind row. Focus the East player's
gross-points field. A player row contains name/wind, a winner checkbox,
gross points and number of doublings. Winner controls belong to one group.

| Action / input | Current behavior |
| --- | --- |
| Empty numeric field | Zero on submission; loses focus to display `0`; focusing `0` clears it |
| Enter in gross points | Move to that player's doubling field |
| Enter in doublings | Move to the next player's gross points; on North's doubling field, submit |
| Select winner | Track selected wind; deselection clears selection; exact grouped callback ordering is not runtime-tested |
| `Zurück` | Disabled for play 1; otherwise return to standings with no score mutation |
| Return to entry after Back | Discard the previous unsent draft and reconstruct blank fields |
| `Punkte berechnen` | Validate a winner and all four numeric inputs, then process and append the play |

Missing winner flashes winner-control backgrounds and shows
`Kein Gewinner ausgewählt.`. Invalid integer/overflow and calculated points
above the [threshold](scoring-rules.md#SCORE-CALCULATED) show error popups and
return without processing. The large-score message is not an actionable
explanation of the limit; improved wording is recommended.

Only after all rows pass does submission apply the
[settlement](scoring-rules.md#SCORE-TRANSFERS), mutate player totals, append
history, capture the play's processing-start timestamp, and enter the summary.
There is no guarded “submission in progress” flag or pending transaction.

<a id="FLOW-SUMMARY"></a>
## FLOW-SUMMARY: review and confirm

Entering the summary displays the most recently submitted play, highlighting
its active-wind player. Each row shows name/wind, calculated points and signed
delta. The heading is `Übersicht Spiel N`; the column `Nettopunkte` means
calculated points, not delta.

`Punkte anwenden`, main Enter and numpad Enter all trigger confirmation.
**The points are already applied.** Confirmation captures the play end time
and then either:

1. Checks the [North terminal condition](scoring-rules.md#SCORE-PROGRESSION),
   captures session end, creates the export table and enters session results; or
2. Repeats/advances the active wind and enters standings.

No summary Back, cancel or edit action is declared. No explicit one-shot guard
prevents a directly repeated confirmation from updating timing/progression
again. Keyboard handlers are released on leaving summary/standings.
The proposed clarification/one-shot behavior is
[TARGET-CONFIRM](target-behavior.md#TARGET-CONFIRM).

<a id="FLOW-STANDINGS"></a>
## FLOW-STANDINGS: continue playing

Standings show `Punktestand nach Spiel N` and columns `Platz`, `Spieler`,
`Punkte`, using descending competition ranks. Names include fixed wind labels.
Totals have German thousands separators, e.g. `1.000`, and retain negative
signs. The current active-wind player's full row is highlighted; it can differ
from the active wind in the preceding play.

`Punkte eingeben`, main Enter or numpad Enter returns to a fresh score-entry
screen for the next play. Standings are read-only. There is no early-finish
or return-to-mode action.

<a id="FLOW-COMPLETE"></a>
## FLOW-COMPLETE: completed session results

Use the last play's saved totals and ranks, sort by rank, and show the final
standings. The headline names the first rank-1 row as the winner, even if
multiple players tie for first. `Rundenauswertung` enters the save screen;
it does not generate the folder dashboard. No completion-screen keyboard
shortcut is registered.

<a id="FLOW-SAVE"></a>
## FLOW-SAVE: explicit save and retry

Entering the save screen resets its saved flag/status and displays a filename
field with `mahjongg_game_YYYYMMDD_HHMM` (local time to the minute). The field
asks for a name **without `.xlsx`**. `Runde speichern`:

1. If already saved, enters final statistics without writing again.
2. If game data is absent, shows `Keine Rundendaten vorhanden`.
3. Uses the entered text exactly; if empty, creates a fresh
   `mahjongg_round_YYYYMMDD_HHMM` default. Whitespace-only is not empty.
4. Appends `.xlsx` unconditionally and resolves against the selected folder
   (or current working directory if none is available).
5. If that path exists, shows an error requesting a different name; the input
   remains editable and no intentional overwrite occurs.
6. Otherwise disables the filename field, shows `Speichere Statistiken...`,
   and schedules the actual export after 0.1 seconds.
7. On success, displays the full saved path, sets the saved flag and changes
   the button to `Weiter`. A second click enters final statistics.
8. On an exception, shows `Fehler beim Speichern: ...`. It does **not** re-enable
   the filename field or restore the status. The save button is not disabled
   during writing, so repeated clicks can schedule overlapping writes.

No filename trimming, separator/absolute-path validation, extension cleanup,
atomic write or overwrite confirmation is implemented. A failed writer may
leave a partial file whose existence then blocks another save. These are
[TARGET-SAVE](target-behavior.md#TARGET-SAVE) recommendations, not working retry
guarantees. Enter in the filename field has no save callback. Session timing
is already finished and does not include the save delay.

<a id="FLOW-FINAL"></a>
## FLOW-FINAL: statistics and restart

Final statistics show sorted final standings and `Gewonnene Spiele`: count
the winning-wind value once per distinct play number, not once per player row.
Only winds with a recorded win are listed. This is play-win count, not session
rank-1 count or placement awards. If data is absent/empty, show
`Keine Statistiken verfügbar`.

`Öffne Rundenordner` requests Windows Explorer, macOS opening or Linux
`xdg-open` for an existing selected folder. Missing selection/path does
nothing, and opening errors are not reported here.

`Neue Runde` clears players, plays, active wind to East, export data and all
session times, **retaining the folder**, then returns to welcome. Continue can
therefore reuse the folder. Subsequent setup clears names again. No final-screen
keyboard shortcut is registered.

<a id="FLOW-ANALYZE"></a>
## FLOW-ANALYZE: evaluate a folder

1. On `Auswertung erstellen`, require a selected folder; otherwise set
   `Fehler: Kein Ordner ausgewählt`.
2. Ignore a second request while loading. Set loading true and the status
   `Dashboard wird erstellt...`; the evaluation button is disabled and changes
   to a loading label.
3. After a 0.1-second UI-update delay, perform folder loading and dashboard
   creation on the same scheduled UI thread. This is not background processing
   and the UI can block during work. Other mode buttons are not disabled.
4. Load direct children matching `*.xls*`; do not recurse.
   [COMP-IMPORT](excel-compatibility.md#COMP-IMPORT) defines read versus
   transformation failures.
5. If no valid session metadata/files were loaded, raise
   `Keine gültigen Excel-Dateien im Ordner`; the screen catches the exception
   and displays `Fehler: ...`. A loading-results popup is not shown in this path.
6. On successful generation, set success status, show the loading-results popup,
   and request opening the resulting HTML with the system default application.
7. Opening uses a Windows-specific operation inside the same catch: generation
   can succeed but opening fail, leaving an error status after the popup.
8. Always clear loading in the final cleanup, allowing another attempt.

The popup lists counts and filenames in `loaded`/`failed`, not actionable
per-file causes. A mixed set of readable/failed-to-read files can generate a
partial dashboard and report both lists. A transformation exception instead
aborts the whole run, even if earlier files loaded.

The output is one overview HTML file. Its
[metrics and interactions](analytics.md) are separate from playing. Re-running
overwrites the same dashboard path. No live scores, winds or players are changed
by analysis. No dedicated analysis keyboard shortcut is registered.

<a id="FLOW-FEEDBACK"></a>
## FLOW-FEEDBACK: shared feedback and presentation

Errors shown through the shared popup have title `Fehler` and dismiss button
`Verstanden`. Loading results have title `Laden der Excel-Dateien` and `OK`.
Their messages wrap and font sizes follow window changes; long file lists are
placed in a fixed-height popup without a dedicated scroll container.

Primary/secondary actions and the active-wind highlight distinguish action
meaning; precise colors, dimensions and fonts are not rebuild requirements.
Text sizes respond to window height with minimum sizes. Preserve readable
labels, feedback and keyboard paths rather than pixel coordinates.

Some failures are only printed, silently ignored or propagate, as stated above.
Do not convert them into success-shaped fallbacks; the
[target recommendations](target-behavior.md) define proposed explicit recovery.
