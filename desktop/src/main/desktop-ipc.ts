import {
  app,
  dialog,
  ipcMain,
  shell,
  type BrowserWindow,
  type IpcMainInvokeEvent,
  type OpenDialogOptions,
} from 'electron'
import { z } from 'zod'
import {
  noPayloadSchema,
  scoreSubmissionSchema,
  sessionStartSchema,
  toDecimalDto,
  workbookFileNameSchema,
  type ApiError,
  type ApiResult,
  type FolderAnalysisResult,
} from '../shared/desktop-api'
import { SessionController } from '../application/session-controller'
import { DesktopServiceError, toApiError } from './services/errors'
import { UtilityJobs } from './utility-jobs'
import {
  ensureDefaultRecordingFolder,
  validateFolderToOpen,
  validateSelectedFolder,
} from './services/folders'
import { access } from 'node:fs/promises'
import { writeOfflineDashboard } from './services/dashboard-report'
import { OperationGate } from './services/operation-gate'
import { PreferencesStore } from './services/preferences'

interface DesktopIpcDependencies {
  readonly window: BrowserWindow
  readonly sessions: SessionController
  readonly preferences: PreferencesStore
  readonly jobs: UtilityJobs
}

function trustedMainFrame(
  event: IpcMainInvokeEvent,
  window: BrowserWindow,
): boolean {
  return (
    event.sender === window.webContents &&
    event.senderFrame === window.webContents.mainFrame
  )
}

function failure<T>(error: ApiError): ApiResult<T> {
  return { ok: false, error }
}

function registerCommand<Schema extends z.ZodType, Output>(
  channel: string,
  operation: string,
  schema: Schema,
  window: BrowserWindow,
  handler: (input: z.infer<Schema>) => Output | Promise<Output>,
): void {
  ipcMain.handle(
    channel,
    async (event, payload: unknown): Promise<ApiResult<Output>> => {
      if (!trustedMainFrame(event, window)) {
        return failure({
          code: 'UNTRUSTED_SENDER',
          message: 'This request did not come from the application window.',
          operation,
          retryable: false,
        })
      }

      const parsed = schema.safeParse(payload)
      if (!parsed.success) {
        return failure({
          code: 'INVALID_INPUT',
          message: `${operation} received invalid data: ${parsed.error.message}`,
          operation,
          retryable: false,
        })
      }

      try {
        return { ok: true, value: await handler(parsed.data) }
      } catch (error) {
        return failure(toApiError(error, operation))
      }
    },
  )
}

export function registerDesktopIpc({
  window,
  sessions,
  preferences,
  jobs,
}: DesktopIpcDependencies): void {
  const sessionGate = new OperationGate()
  const folderGate = new OperationGate()
  let lastAnalysis:
    | {
        readonly folder: string
        readonly result: FolderAnalysisResult
        readonly dashboardPath?: string
      }
    | undefined

  ipcMain.handle('app:get-version', (event) => {
    if (!trustedMainFrame(event, window)) {
      throw new Error('Rejected an IPC request from an untrusted frame.')
    }
    return app.getVersion()
  })

  registerCommand('session:get', 'Read session', noPayloadSchema, window, () =>
    toDecimalDto(sessions.snapshot()),
  )

  registerCommand(
    'folder:choose',
    'Select recording folder',
    noPayloadSchema,
    window,
    async () =>
      folderGate.run('folder operations', () =>
        sessionGate.run('session and folder changes', async () => {
          sessions.assertFolderCanChange()
          const options: OpenDialogOptions = { properties: ['openDirectory'] }
          const currentPath = sessions.snapshot().folder
          if (currentPath) options.defaultPath = currentPath
          const selection = await dialog.showOpenDialog(window, options)
          if (selection.canceled) return { cancelled: true, path: null }
          const selectedPath = selection.filePaths[0]
          if (!selectedPath) {
            throw new DesktopServiceError(
              'IO_ERROR',
              'The folder dialog returned no path.',
            )
          }
          const folder = await validateSelectedFolder(selectedPath)
          await preferences.save({ version: 1, selectedFolder: folder })
          sessions.selectFolder(folder)
          lastAnalysis = undefined
          return { cancelled: false, path: folder }
        }),
      ),
  )

  registerCommand(
    'folder:use-default',
    'Create default recording folder',
    noPayloadSchema,
    window,
    () =>
      folderGate.run('folder operations', () =>
        sessionGate.run('session and folder changes', async () => {
          sessions.assertFolderCanChange()
          const folder = await ensureDefaultRecordingFolder(
            app.getPath('documents'),
          )
          await preferences.save({ version: 1, selectedFolder: folder })
          sessions.selectFolder(folder)
          lastAnalysis = undefined
          return { path: folder }
        }),
      ),
  )

  registerCommand(
    'folder:open',
    'Open recording folder',
    noPayloadSchema,
    window,
    () =>
      folderGate.run('folder operations', async () => {
        const folder = sessions.snapshot().folder
        if (!folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Choose a recording folder before opening it.',
          )
        }
        const validFolder = await validateFolderToOpen(folder)
        const openError = await shell.openPath(validFolder)
        if (openError) {
          throw new DesktopServiceError(
            'IO_ERROR',
            `The operating system could not open "${validFolder}": ${openError}`,
            true,
          )
        }
        return { path: validFolder }
      }),
  )

  registerCommand(
    'folder:list-workbooks',
    'Find workbook candidates',
    noPayloadSchema,
    window,
    () =>
      folderGate.run('folder operations', async () => {
        const folder = sessions.snapshot().folder
        if (!folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Choose a recording folder before finding workbooks.',
          )
        }
        await validateFolderToOpen(folder)
        return {
          candidates: await jobs.listWorkbookCandidates(
            folder,
            (jobId, message) => {
              if (window.isDestroyed() || window.webContents.isDestroyed()) {
                return
              }
              window.webContents.send('jobs:progress', {
                jobId,
                operation: 'list-workbook-candidates',
                message,
              })
            },
          ),
        }
      }),
  )

  registerCommand(
    'folder:import-workbooks',
    'Import workbook recordings',
    noPayloadSchema,
    window,
    () =>
      folderGate.run('folder operations', async () => {
        const folder = sessions.snapshot().folder
        if (!folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Choose a recording folder before importing workbooks.',
          )
        }
        await validateFolderToOpen(folder)
        return jobs.importWorkbooks(folder, (jobId, message) => {
          if (window.isDestroyed() || window.webContents.isDestroyed()) {
            return
          }
          window.webContents.send('jobs:progress', {
            jobId,
            operation: 'import-workbooks',
            message,
          })
        })
      }),
  )

  registerCommand(
    'session:save',
    'Save completed session',
    workbookFileNameSchema,
    window,
    ({ fileName }) =>
      sessionGate.run('session and folder changes', async () => {
        const session = sessions.snapshot()
        if (session.status !== 'completed') {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Only a completed session can be saved.',
          )
        }
        if (!session.folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Choose a recording folder before saving the session.',
          )
        }
        const folder = await validateSelectedFolder(session.folder)
        const result = await jobs.exportWorkbook(
          folder,
          fileName,
          toDecimalDto(session),
          (jobId, message) => {
            if (window.isDestroyed() || window.webContents.isDestroyed()) {
              return
            }
            window.webContents.send('jobs:progress', {
              jobId,
              operation: 'export-workbook',
              message,
            })
          },
        )
        try {
          await preferences.recordRecentNames(
            session.players.map((player) => player.name),
          )
        } catch (error) {
          const warning =
            error instanceof Error
              ? error.message
              : 'Unable to update recent player names.'
          return {
            ...result,
            warning: [
              result.warning,
              `Spielernamen konnten nicht gespeichert werden: ${warning}`,
            ]
              .filter(Boolean)
              .join(' '),
          }
        }
        return result
      }),
  )

  registerCommand(
    'preferences:recent-names',
    'Read recent player names',
    noPayloadSchema,
    window,
    async () => (await preferences.load()).recentNames,
  )

  registerCommand(
    'preferences:clear-recent-names',
    'Clear recent player names',
    noPayloadSchema,
    window,
    async () =>
      sessionGate.run('session and folder changes', () =>
        preferences.clearRecentNames(),
      ),
  )

  registerCommand(
    'folder:analyze',
    'Analyze recording folder',
    noPayloadSchema,
    window,
    () =>
      folderGate.run('folder operations', async () => {
        const folder = sessions.snapshot().folder
        if (!folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Choose a recording folder before analyzing workbooks.',
          )
        }
        await validateFolderToOpen(folder)
        const report = await jobs.importWorkbooks(folder, (jobId, message) => {
          if (window.isDestroyed() || window.webContents.isDestroyed()) return
          window.webContents.send('jobs:progress', {
            jobId,
            operation: 'import-workbooks',
            message,
          })
        })
        let analytics: FolderAnalysisResult['analytics'] = null
        let analysisError: string | null = null
        if (report.loaded.length === 0) {
          analysisError =
            'Keine gültigen Arbeitsmappen gefunden. Prüfe den Dateibericht; es wurde kein leeres Dashboard erzeugt.'
        } else {
          const analysis = await jobs.calculateAnalytics(
            report.loaded,
            (jobId, message) => {
              if (window.isDestroyed() || window.webContents.isDestroyed()) {
                return
              }
              window.webContents.send('jobs:progress', {
                jobId,
                operation: 'calculate-analytics',
                message,
              })
            },
          )
          if (analysis.status === 'ready') analytics = analysis.analytics
          else analysisError = analysis.message
        }
        const result = { report, analytics, analysisError }
        lastAnalysis = { folder, result }
        return result
      }),
  )

  registerCommand(
    'folder:generate-dashboard',
    'Generate offline dashboard',
    noPayloadSchema,
    window,
    () =>
      folderGate.run('folder operations', async () => {
        const folder = sessions.snapshot().folder
        if (!folder || !lastAnalysis || lastAnalysis.folder !== folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Analyze the current recording folder before generating its dashboard.',
          )
        }
        if (!lastAnalysis.result.analytics) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            lastAnalysis.result.analysisError ??
              'No valid workbook data is available for the dashboard.',
          )
        }
        const path = await writeOfflineDashboard(
          app.getAppPath(),
          folder,
          lastAnalysis.result.analytics,
        )
        lastAnalysis = { ...lastAnalysis, dashboardPath: path }
        return { path }
      }),
  )

  registerCommand(
    'folder:open-dashboard',
    'Open offline dashboard',
    noPayloadSchema,
    window,
    () =>
      folderGate.run('folder operations', async () => {
        const folder = sessions.snapshot().folder
        if (!folder || !lastAnalysis || lastAnalysis.folder !== folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Analyze the current recording folder before opening its dashboard.',
          )
        }
        if (!lastAnalysis.result.analytics || !lastAnalysis.dashboardPath) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            lastAnalysis.result.analysisError ??
              'Generate the dashboard before opening it.',
          )
        }
        const path = lastAnalysis.dashboardPath
        try {
          await access(path)
        } catch (error) {
          throw new DesktopServiceError(
            'NOT_FOUND',
            `The generated dashboard no longer exists at "${path}". Generate it again before opening it.`,
            true,
            error instanceof Error ? { cause: error } : undefined,
          )
        }
        const openError = await shell.openPath(path)
        if (openError) {
          throw new DesktopServiceError(
            'IO_ERROR',
            `The dashboard was generated at "${path}", but the operating system could not open it: ${openError}`,
            true,
          )
        }
        return { path }
      }),
  )

  registerCommand(
    'session:start',
    'Start session',
    sessionStartSchema,
    window,
    ({ names }) =>
      sessionGate.run('session and folder changes', async () => {
        const folder = sessions.snapshot().folder
        if (!folder) {
          throw new DesktopServiceError(
            'INVALID_STATE',
            'Choose a recording folder before starting a session.',
          )
        }
        await validateSelectedFolder(folder)
        return toDecimalDto(sessions.start(names))
      }),
  )

  registerCommand(
    'session:submit',
    'Submit play',
    scoreSubmissionSchema,
    window,
    ({ scores, winner }) =>
      sessionGate.run('session and folder changes', () =>
        toDecimalDto(sessions.submit(scores, winner)),
      ),
  )

  registerCommand(
    'session:confirm',
    'Confirm play',
    noPayloadSchema,
    window,
    () =>
      sessionGate.run('session and folder changes', () =>
        toDecimalDto(sessions.confirm()),
      ),
  )

  registerCommand(
    'session:reset',
    'Reset session',
    noPayloadSchema,
    window,
    () =>
      sessionGate.run('session and folder changes', () =>
        toDecimalDto(sessions.reset()),
      ),
  )
}
