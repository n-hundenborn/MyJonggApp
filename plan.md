# MyJongg Electron + React + TypeScript migration

## Progress snapshot and priorities

Updated: **2026-12-26**. This is the repository copy of the original migration
plan. Status reflects the checked-in implementation, tests, documentation, and
previous validation results, not a claim of packaged-release acceptance.

**The main features exist; the replacement is not release-ready.** Python remains
the default. The desktop implementation and CI workflow are tracked in Git.
The original early packaging gate was not fully closed before feature work;
its outstanding checks remain mandatory before release and cutover.

### Status legend

- **Implemented**: feature code and focused tests exist; final release acceptance
  is still required.
- **Partial**: some planned work exists, but specific requirements remain open.
- **Open**: not completed; prerequisites must pass first.
- Checkboxes below track implementation work separately from acceptance evidence.

| Step | Status | Done | Remaining |
| --- | --- | --- | --- |
| 1. Baseline contracts | Partial | Synthetic fixtures, focused suites, acceptance map includes each AC ID and actual test paths | Close remaining structural, recovery, accessibility, and platform cases |
| 2. Desktop scaffold | Implemented | Electron/React/strict TypeScript, lockfile, scripts, Tailwind, build/package configs, CI | Reconcile planned shadcn/ui usage under step 8 |
| 3. Packaging spike | Partial | Rebuilt x64 Linux AppImage; native Linux/Windows CI jobs configured | Actual native Windows and clean-machine runtime evidence, including Debian 12 |
| 4. Domain core | Implemented | Exact scoring, totals, ties, progression, guarded submit/confirm lifecycle | Full acceptance gate |
| 5. Desktop services | Partial | Authoritative sessions, validated bridge, folders, preferences, operation guards, workbook and analytics utility jobs | Acceptance of failure/retry paths |
| 6. Excel compatibility | Implemented | 11/13-column import, validation, canonical export, roundtrips, immutable-input/no-overwrite tests | Supported-filesystem publication and packaged failure/retry evidence |
| 7. Analytics core | Implemented | Eight metric contracts, chronological ordering, ties, box statistics, safe chart conversion | Full acceptance gate |
| 8. Recording UI | Partial | German recording journey through save/restart, tied winners, keyboard E2E flow, theme tokens | Planned shadcn components absent; complete accessibility, focus, theme and resize acceptance |
| 9. Recent names | Implemented | Save-only persistence, case-insensitive prefix suggestions, recency, clearing, keyboard E2E coverage | Packaged relaunch acceptance |
| 10. Dashboard / HTML | Implemented | Eight charts, synchronized measure switch, file reports, offline HTML, replacement and separate open/retry | Full interaction, error, accessibility and offline packaged acceptance |
| 11. Release acceptance | Partial | CI configuration and local validation evidence | Complete coverage ledger and supported-platform packaged acceptance |
| 12. Cutover | Open | Legacy application remains available | Switch defaults and finish documentation only after step 11 passes |

### What must be done next, in priority order

#### P0 - Release blockers: do first

1. **Close the acceptance ledger (steps 1 and 11).** The map now points to actual
   suites and separates implemented checks from packaged/manual acceptance.
   Confirm every preserved and accepted target case against
   [acceptance-map.md](desktop/tests/acceptance-map.md), then add or link missing
   checks rather than treating the existing happy path as complete.
2. **Verify utility-process recovery (step 5).** Workbook loading/saving and
   analytics now run in utility jobs with validated request/result schemas and
   progress reporting. Unit tests cover analytics result validation and worker
   lifecycle; verify packaged progress, failure, cancellation and conflicting
   operations before release.
3. **Prove native packaging and runtime support (steps 3 and 11).** Verify
   installed and portable Windows 10/11 x64 builds and Linux AppImage on Ubuntu
   22.04/24.04 and Debian 12 x64 in clean environments without developer runtimes.
   Capture launch, sandbox/FUSE requirements, writable Documents/app-data paths,
   offline operation, and the complete recording/save/restart/analysis journey.
   A configured workflow or a local AppImage file is not this evidence.

#### P1 - Complete acceptance before cutover

4. **Finish recording and dashboard UX acceptance (steps 8-10).** Keyboard
   selection of recent names now passes E2E. Verify remaining keyboard-only use,
   focus restoration, accessible errors and controls, light/dark themes,
   resizing, chart hover/legend/zoom/reset/image export, and genuinely offline
   embedded/standalone rendering. Implement the planned shadcn/ui components or
   explicitly approve retaining the custom UI.
5. **Exercise recovery and persistence on packaged builds (steps 6, 9 and 11).**
   Cover save denial/collision/retry, preference-write warning/retry, saved-name
   relaunch/clearing, malformed/unsupported/all-invalid import folders, worker
   failures, duplicate commands and unavailable external viewers. Preserve
   session data and truthful partial-success states.
6. **Run and record the complete validation gate (step 11).** Typecheck, lint,
   formatting, unit tests, E2E, production build and native packaging must pass.
   Confirm actual CI results rather than inferring them from the workflow.

#### P2 - Only after P0/P1 pass

7. **Cut over and finish documentation (step 12).** Make Electron commands and
   downloads the default in [README.md](README.md); update behavioral documents
   with implemented target corrections, accepted deviations, support matrix,
   runtime remedies and unsigned-Windows warnings. Add concise contributor/AI
   guidance and publish/register release artifacts when requested. Keep the
   Python application available; legacy removal is a separate cleanup.

### Existing validation evidence

- Previous local validation on 2026-12-25 reported **47 unit tests**, typecheck,
  lint, formatting and **two Electron E2E tests** passing, plus a successful
  Linux AppImage build.
- Current source includes unit tests for domain, IPC, preferences, workbook
  adapters, utility jobs, metrics and chart/report generation. E2E covers shell
  isolation and a recording/save/restart/analysis/offline-report journey.
- The CI matrix configures Ubuntu 22.04, Ubuntu 24.04 and Windows 2022 checks and
  packaging. Its configuration does not establish successful runs or clean-machine
  Windows 10/11 or Debian acceptance.
- Latest local validation: **51 unit tests**, typecheck, lint, formatting,
  production build, **three Electron E2E tests**, and Linux x64 AppImage
  packaging passed. New checks cover malformed/missing-sheet/timestamp imports,
  empty-folder analysis, offset-aware session duration, and keyboard selection
  of recent names. UI E2E assertions also cover first-entry action alignment,
  larger controls and supporting text, the wider storage-location area, and
  bottom-left dashboard navigation. Clean-machine and Windows packaged
  acceptance still need to pass.

## Problem and approach

Replace the Kivy frontend and Python runtime with an attractive, locally running
Electron application. Preserve the documented scoring and analytical semantics,
historical Excel interoperability, and successful recording journeys. Improve
the documented reliability defects and add recent-player-name suggestions.

Build the replacement in a self-contained `desktop/` directory alongside the
existing Python application. Establish executable behavioral contracts and prove
packaging feasibility before the main implementation. Switch the default
application and release instructions only after parity and packaged-app
acceptance pass. This plan update does not authorize publishing or cutover.

## Confirmed scope

### Included

- Electron, React, and strict TypeScript; no Python runtime in the new release.
- Existing four-player play flow, fixed winds, score calculation, competition
  ranks, progression, completion, explicit Excel saving, and restart.
- Historical 11-column Excel import and compatible 13-column export/import.
- All eight existing analytics charts and their documented interactions.
- Recent-name suggestions persisted locally after successful Excel saves.
- All bounded corrections in `docs/target-behavior.md`, with policies below.
- German UI, shadcn/ui components, shared theme tokens, light/dark themes,
  responsive layouts, accessible controls, and keyboard-friendly entry.
- Offline embedded analytics plus compatible standalone HTML output.
- Windows 10/11 x64 installer and portable executable; Linux x64 AppImage.

### Excluded

- Custom scoring-rule profiles, new scoring configuration, and entry shortcuts.
- Autosave/resume, undo/editing, early completion, and live-session import.
- Cloud services, accounts, synchronization, global player registry, and aliases.
- New metrics, player-detail pages, and session/date/player analysis filters.
- ARM64, macOS releases, and guarantees for every Linux distribution.
- Reworking experimental notebooks or unrelated legacy issues.

The configuration ideas from the initial brainstorming are deferred because
they were not selected for this migration. Keep current default rules exact.

## Behavioral decisions

These are the original confirmed policies, not an assertion that every policy
is already implemented. Outstanding differences are listed under P0/P1 above.

| Area | Confirmed policy |
| --- | --- |
| Commit point | Score submission applies deltas and appends the play. Review confirmation only captures timing and advances/completes, exactly once. |
| Identity | Fixed winds identify participants within a session. Require distinct effective names, including generated defaults. Preserve exact-name cross-session aggregation; no inferred aliases. |
| Analysis session IDs | Use collision-safe per-file internal IDs with source provenance. Renamed files are not silently merged or content-deduplicated. |
| Invalid history | Validate a whole file before admitting any rows. Reject contradictions with actionable file/sheet/row/field feedback; never rewrite saved history. |
| Time | Retain processing-to-confirmation play timing and offset-aware session endpoints. Missing historical play times are unknown, not fabricated session copies. |
| Chronology | Compare offset-aware instants; then filename and local play index. Missing/naive session times require explicit correction before chronological analysis, not a guessed timezone. |
| Ties | Display every rank-1 player. Preserve competition ranks and full placement/wind awards. |
| Input limits | Preserve calculated-score limit 999,999,999, accepting equality. No new doubling, settlement, or cumulative-score business cap. Evaluate safely without huge powers. |
| Storage | Keep folder selection and dated names. Default recordings to writable user Documents/MyJongg, not the installation directory. Preferences use OS app-data, including portable builds by default. |
| Recent names | Record names after successful Excel publication only. Match case-insensitively without modifying stored/displayed names; order by last use; clear history explicitly. Do not scan history or remember abandoned drafts. |
| Dashboard | Embedded offline overview plus standalone offline HTML. Preserve documented HTML filename and replacement behavior. External opening is an explicit, separately recoverable action. |

Malformed/reversed supplied timestamps are rejected. Missing historical play
columns do not invalidate otherwise valid history. Missing/naive session-start
values are reported as blockers for chronology; the initial strict import path
does not silently omit affected sessions from only one metric.

## Evidence and authority

Use these existing documents as the behavioral contract:

- [docs/README.md](docs/README.md): precedence, coverage, and completion gates.
- [Product and domain](docs/product-and-domain.md) and
  [data model](docs/data_structure.md): domain and lifecycle.
- [Scoring rules](docs/scoring-rules.md): formulas, ties, progression, examples.
- [Application flows](docs/application-flows.md): actions, keyboard behavior,
  and commit timing.
- [Excel compatibility](docs/excel-compatibility.md): workbook schemas and timing.
- [Analytics](docs/analytics.md): eight populations, formulas, box statistics.
- [Acceptance scenarios](docs/acceptance-scenarios.md): preserved and target cases.
- [Source map](docs/source-map.md): active evidence and verification limitations.

At initial planning, the worktree was clean and no tracked CI configuration
existed. The desktop package and CI workflow now exist. The existing root Python
test scripts remain manual, environment-specific scripts, not the regression
acceptance gate. Python scoring can supply differential evidence for valid cases,
but documented defects are not expected replacement behavior.

## Structure and tooling

The original proposed structure was:

```text
desktop/
  package.json
  package-lock.json
  electron.vite.config.ts
  electron-builder.yml
  tsconfig*.json
  src/
    main/          Electron lifecycle, IPC, dialogs, storage, jobs
    preload/       Narrow validated desktop bridge
    shared/        DTOs, runtime schemas, error contracts
    domain/        Pure scoring, ranking, session transitions
    application/   Session orchestration and job coordination
    analytics/     Pure metric and box-statistics calculations
    infrastructure/ Excel, preferences, paths, HTML adapters
    renderer/      React screens, components, themes
  tests/
    fixtures/      Synthetic/anonymized workbook and numeric fixtures
    unit/          Domain, metrics, validation, adapters
    integration/   Filesystem, IPC, and worker lifecycle
    e2e/           Electron user journeys and packaged smoke checks
```

Current adapters live in `src/main/services/`; there is no separate
`infrastructure/` or `tests/integration/` directory. Tests may remain in existing
suites if the coverage ledger accurately identifies the checks.

- npm with a committed lockfile; pinned supported Node and Electron releases.
- electron-vite for main/preload/renderer development and bundling.
- Separate strict TypeScript targets for Node-side and renderer code, Node types
  where needed, and an explicit typecheck command.
- React, shadcn/ui, Tailwind CSS, and shared semantic theme tokens.
- ExcelJS behind a small OOXML adapter; validate against both workbook layouts.
- Plotly.js bundled locally; presentation consumes backend-generated metric
  results and explicitly preserved box statistics.
- Zod for runtime validation of IPC/file/preference boundaries.
- Vitest, React Testing Library, Playwright, ESLint, and Prettier.
- electron-builder for installer, portable executable, and AppImage.
- GitHub Actions for typechecking, tests, clean builds, and release artifacts.

React Testing Library and shadcn/ui are not currently included. Do not add tools
merely to match this list: resolve UI requirements and add testing tooling only
when needed for the missing acceptance checks.

Keep one application package; do not add a monorepo framework, HTTP server,
database, global state framework, or generic plugin system.

## Architecture constraints

1. React renders application state and dispatches typed commands; it does not
   implement a second scoring engine or calculate authoritative analytics.
2. Domain calculations are independent of React, Electron, filesystem, and
   spreadsheet libraries. Session transitions are explicit and guarded.
3. Main owns authoritative session state and permitted filesystem operations.
   Use sandboxed isolated renderers, no Node integration, narrow preload APIs,
   validated IPC payloads/senders, and restricted navigation/new windows.
4. Use Electron utility-process jobs for workbook loading and analytics so
   neither the renderer nor the main event loop performs bulk synchronous work.
   Handle progress, errors, process exits, and shutdown explicitly.
5. Preserve exact integer scoring with bigint where necessary, especially
   cumulative totals. Use decimal-string integer DTOs and checked conversions
   at Excel/Plotly boundaries. Never silently round unsafe integers or introduce
   an undocumented score cap. Report format representability limits explicitly.
6. Preferences are a small versioned JSON file, atomically written in app-data.
   Missing files mean first use; corruption and write failures produce explicit
   feedback. A successful workbook save remains successful if preference writing
   later fails; recent-name persistence has its own warning/retry state.
7. Recording writes publish a complete temporary workbook without overwriting
   an existing destination, including race conditions. Use a tested
   platform-supported publication mechanism; do not rely on an existence check
   followed by an overwriting rename. Fail explicitly if safe publication cannot
   be provided on a selected filesystem.
8. All UI/fonts/icons/chart assets ship locally. Generated HTML escapes names
   and other workbook text, uses unique IDs, and makes no CDN requests.

## Implementation checklist

### 1. baseline-contracts - Partial

- [x] Establish synthetic scoring and workbook fixtures and an acceptance map.
- [x] Add domain, lifecycle, workbook, analytics and service contract tests.
- [ ] Complete the acceptance-to-test/evidence map and remaining cases (P0).

Cover four active winds by four winners using ordinary, zero, and equal-loser
cases; exact deltas, zero-sum totals, competition ties, placement awards, repeats,
and North endings. Include safe threshold handling, cumulative values beyond that
threshold, submission versus confirmation timing, and repeated dispatch.

Use exact 11/13-column workbook fixtures and deterministic analytics inputs.
Separate preserved expected outputs from accepted corrected outputs, particularly
chronology and tied-winner presentation. Python calculations are additional
evidence only; ordinary new-app validation must not require Python.

### 2. desktop-scaffold - Implemented

- [x] Create the independent Electron/React/TypeScript desktop package.
- [x] Configure strict checks, lint/format/test/E2E/build/package commands,
  electron-vite, lockfile, ignore entries and native CI jobs.
- [x] Document development and packaging commands in the desktop README.

Leave Python source, packaging, and recordings intact. Use
`npm --prefix desktop ci` and `npm --prefix desktop run dev`. Resolve the
remaining shadcn/UI difference under step 8, rather than claiming it is present.

### 3. packaging-spike - Partial

- [x] Configure x64 NSIS, portable executable and AppImage targets.
- [x] Build a Linux AppImage locally; rebuild it after moving analytics into
  utility jobs.
- [ ] Prove native Windows packaging and clean-machine launches (P0).
- [ ] Validate Ubuntu 22.04/24.04 and Debian 12 runtime baselines (P0).

Verify launch without Python/Node, offline assets, app-data persistence,
Documents discovery and writable selected folders. Confirm mutually compatible
Electron/electron-builder/Playwright versions and selected Windows support.
Check AppImage execution/FUSE and sandbox requirements; document actionable
remedies without disabling Electron security.

### 4. domain-core - Implemented

- [x] Implement the four-wind model, safe scoring, six pairwise settlements,
  cumulative totals, competition ranks, awards and terminal condition.
- [x] Implement guarded explicit states and one-shot submission/confirmation.
- [x] Cover default-name collisions, timing, progression, ties and restart.

Preserve clearing drafts, folder retention and no early finish. Run the baseline
and accepted correction tests against the TypeScript engine.

### 5. desktop-services - Partial

- [x] Implement authoritative session commands and validated preload/IPC APIs.
- [x] Add native folder selection, writable-user defaults, versioned preferences,
  platform opening, explicit errors and operation guards.
- [x] Run workbook discovery/import/export through utility-process jobs.
- [x] Run bulk analytics through utility jobs; validate job payload/results and
  forward progress updates.
- [ ] Complete failure/progress/shutdown and packaged recovery acceptance (P1).

Keep filesystem privileges out of the renderer. Model loading/saving/opening
separately; prevent duplicate/conflicting operations and retain usable paths/state
after errors. Report job failures and corruption without silent fallbacks.

### 6. excel-compat - Implemented

- [x] Implement whole-file validation and historical 11/current 13-field imports.
- [x] Implement canonical 13-field export, roundtrip and immutable-input checks.
- [x] Cover no-overwrite publication, naming and retry behavior in unit tests.
- [ ] Verify publication and failure/retry on supported packaged targets (P1).

Read exact named sheets regardless of order. Preserve Unicode literals, integer
numeric cells, original names, saved rankings/totals and timestamp provenance.
Report loaded/rejected/unsupported candidates, including lock/unsupported files,
without recursive scanning or partial-row admission.

Reject formula/total/rank/identity contradictions rather than invisibly
recalculating saved values. Validate default-rule consistency without applying
the live-entry threshold as a new historical business rule.

Preserve filename defaults, append one extension, reject path escapes, avoid
overwrites, guard repeated saves, restore retry controls and clean only owned
temporary files. Verify exact field roundtrips and unchanged input fingerprints.

### 7. analytics-core - Implemented; policy reconciliation open

- [x] Implement all eight metric contracts and focused numeric tests.
- [x] Cover exact-name grouping, ties, chronological order and box statistics.
- [ ] Resolve strict-analysis versus timeline-only chronology blocking (P0).

Compute placement totals, settlement totals, chronological cumulative timeline,
per-play player distributions and means, per-session leader distributions,
per-play leader means and final-wind win rates.

Preserve no missing-player zero padding, full tied awards, session-count
denominators, calculated-versus-delta distinction, truncating display labels,
shared mean-axis ranges and `n*p - 0.5` box percentiles. Non-chronological hash
ordering is a documented old defect, not a runtime mode.

### 8. play-ui - Partial

- [x] Implement welcome/folder/mode/setup/entry/review/standings/completion,
  explicit saving and restart.
- [x] Implement German wording, tied-winner presentation, theme tokens and a
  keyboard-driven recording E2E journey.
- [ ] Resolve planned shadcn components versus current custom controls (P1).
- [ ] Complete keyboard/focus/accessibility/theme/resize acceptance (P1).

Keep field focus/Enter paths, active-wind highlights, blank-as-zero inputs,
explicit winner choice and read-only standings. Use truthful review wording,
field-level errors, accessible dialogs and responsive sizing.

### 9. recent-names - Implemented

- [x] Persist exact names and last-use timestamps only after successful saves.
- [x] Offer case-insensitive prefix suggestions in recency order and clearing.
- [x] Add preference tests and save-to-suggestion E2E coverage.
- [x] Verify keyboard selection in the Electron E2E journey.
- [ ] Verify persistence after packaged relaunch (P1).

Allow new names. Do not autofill/reuse the last four names, alter analytical
identity, scan history or remember drafts/failed saves. Cover repeated saves,
failed preference writes, duplicates, empty history, matching and clearing.

### 10. dashboard-ui - Implemented

- [x] Render eight charts from typed backend results with synchronized
  calculated/delta switching across the four relevant charts.
- [x] Show import reports, progress and separate HTML generation/open states.
- [x] Generate offline HTML with embedded Plotly, documented filename,
  replacement, escaping and recoverable opening.
- [x] Add chart/report unit tests and integrated Electron E2E coverage.
- [ ] Complete chart interactions, accessibility, error and offline packaged
  acceptance (P1).

Preserve read-only hover, legends, zoom/reset and image export. Keep unrelated
metrics unchanged when switching measures. Show complete accessible file reports,
honest partial success and responsive progress while blocking conflicts.
Separate report-generation success from explicit external-open failures.

### 11. release-acceptance - Partial

- [x] Configure CI typecheck, lint, tests, build, E2E and native packaging.
- [x] Record previous local validation and AppImage build evidence.
- [ ] Complete and verify the full acceptance ledger (P0/P1).
- [ ] Exercise installed/portable Windows and Linux AppImage in clean supported
  environments without developer runtimes (P0/P1).
- [ ] Document runtime requirements, supported environments and warnings (P1).

Exercise full play/save/restart, recent names after relaunch, folder analysis,
HTML opening and offline charts. Use synthetic/anonymized data, not private
recordings in public CI or snapshots.

Check save denial/collision/retry, unsupported/malformed imports, all-invalid
folders, worker failures, duplicate commands and unavailable external viewers.
Document AppImage permissions/runtime requirements and unsigned Windows warnings.
Signing is a release consideration, not a guarantee that warnings disappear;
never commit or fabricate certificates/secrets.

### 12. cutover - Open

- [ ] After release acceptance passes, make Electron commands/releases the
  default in the root README (P2).
- [ ] Update directly related behavioral/support/contributor documentation and
  keep the acceptance ledger accurate (P2).
- [ ] Publish/register requested release artifacts when authorized (P2).

Distinguish preserved rules from implemented target corrections and accepted
UI/storage changes. Add concise repository AI/contributor guidance for architecture
boundaries, validation commands, supported targets and no silent scoring changes.
Preserve the old Python application/release during transition; removal is a
separate reviewed cleanup, not a launch prerequisite.

## Dependencies

- `baseline-contracts` and `desktop-scaffold` can begin independently.
- `packaging-spike` depends on `desktop-scaffold`.
- `domain-core` depends on `baseline-contracts` and `packaging-spike`.
- `desktop-services` depends on `packaging-spike`.
- `excel-compat` depends on `domain-core` and `desktop-services`.
- `analytics-core` depends on `excel-compat`.
- `play-ui` depends on `domain-core` and `desktop-services`.
- `recent-names` depends on `play-ui` and `excel-compat`.
- `dashboard-ui` depends on `analytics-core` and `desktop-services`.
- `release-acceptance` depends on `recent-names` and `dashboard-ui`, plus closure
  of outstanding packaging, architecture, policy and coverage gaps.
- `cutover` depends on `release-acceptance`.

Tests and directly related documentation are updated with each owning feature;
final acceptance integrates them rather than postponing validation.

## Completion gates

- [ ] Every preserved acceptance case and accepted target correction has a
  passing executable check or recorded supported-platform evidence.
- [ ] Scoring/progression and metric fixtures match exact documented outputs
  across the complete acceptance ledger.
- [ ] Both workbook layouts import; exported 13-field records roundtrip without
  changed names, values, timestamps, ranks or source-file contents.
- [ ] Installed and portable releases run without Python/Node or network access
  on the declared support matrix.
- [ ] Recent names survive relaunch and follow the confirmed save-only policy
  on supported packaged builds.
- [ ] Retry and partial-success states are truthful; failures preserve session
  data across the required failure scenarios.
- [ ] UI is keyboard usable and visually checked in both themes and resized
  windows.
- [ ] Packaged artifacts and documentation persist; Python remains available
  until the tested replacement is the default.

These release-gate boxes remain open even where focused local checks already
exist. Close them only with complete, linked evidence.

## Main risks and mitigations

- Packaging/runtime differences: close the native clean-machine gate; CI build
  configuration alone does not prove runtime support.
- Integer/Excel precision: exact domain arithmetic and explicit adapter checks.
- Spreadsheet edge cases: schema fixtures, file-level isolation and roundtrips.
- Chart-library defaults drifting: backend statistics and numeric/browser tests.
- Semantic drift: acceptance IDs, explicit policy reconciliation and CI gates.
- Data loss: read-only imports, no-overwrite publication, retained in-memory
  sessions on failure and no historical mutation/automatic deduplication.
- UI redesign expanding scope: preserve journey/metric contracts; defer scoring
  configuration and larger product features.
