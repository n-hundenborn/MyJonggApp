# MyJongg Desktop

This directory contains the independent Electron application. Its recording
journey supports folder selection, four-player setup, score submission and
confirmation, standings, completion, explicit Excel saving, and restart. The
legacy Python application remains the default until the packaged replacement
passes the acceptance gates in the [migration plan](../plan.md). Player names
from successfully saved sessions are suggested in setup with keyboard-selectable,
case-insensitive prefix matching, and can be cleared there. The dashboard
imports recordings from the selected folder, reports loaded/rejected files, and
renders eight interactive charts. It can generate and explicitly open an
offline HTML report that embeds its chart runtime.

Use Node.js `22.22.1` (see `.nvmrc`), then run:

```sh
npm --prefix desktop ci
npm --prefix desktop run dev
npm --prefix desktop run typecheck
npm --prefix desktop test
npm --prefix desktop run build
npm --prefix desktop run test:e2e
```

The install hook downloads the Electron runtime binary required by
`electron-vite`; the package manager must be able to reach Electron's release
download host during `npm ci`.

Native release builds must run on their target operating system:

```sh
npm --prefix desktop run package:win
npm --prefix desktop run package:linux
```

`package:win` creates x64 NSIS and portable outputs. `package:linux` creates an
x64 AppImage. These initial targets are packaging scaffolds, not yet validated
release claims.

The main process owns session state and exposes it through a narrow preload
API. IPC inputs are runtime-validated, score integers cross the boundary as
decimal strings, and failures return explicit error results. Selected folders
are persisted atomically in OS app-data; the default recording directory is
`Documents/MyJongg`. Folder discovery, workbook import/export, and analytics
run in Electron utility processes and report progress and failures to the renderer.

The pure analytics core consumes validated imported workbook records and uses
their saved score values. It orders timelines by offset-aware session starts,
blocks that chart when a timestamp is missing or invalid, and checks integer
conversions before returning chart-ready values.

The end-to-end recording journey uses a temporary workbook folder and isolated
application profile. Linux runs require the system libraries needed by
Electron; package/runtime support is not considered verified until native
clean-machine acceptance passes.
