import { randomUUID } from 'node:crypto'
import { join } from 'node:path'
import { utilityProcess, type UtilityProcess } from 'electron'
import {
  utilityJobResponseSchema,
  type UtilityJobRequest,
  type UtilityJobResponse,
} from '../shared/job-protocol'
import type { AnalyticsJobResult } from '../shared/analytics-contract'
import type {
  CompletedSessionExport,
  WorkbookExportResult,
  WorkbookImportReport,
} from '../shared/workbook-contract'
import { DesktopServiceError } from './services/errors'

export type UtilityFork = (
  modulePath: string,
  args: string[],
  options: Electron.ForkOptions,
) => UtilityProcess

export type UtilityJobProgressListener = (
  jobId: string,
  message: string,
) => void

export class UtilityJobs {
  private readonly activeJobs = new Map<string, () => void>()

  constructor(
    private readonly workerPath: string,
    private readonly timeoutMs = 120_000,
    private readonly fork: UtilityFork = (modulePath, args, options) =>
      utilityProcess.fork(modulePath, args, options),
  ) {}

  listWorkbookCandidates(
    folder: string,
    onProgress?: UtilityJobProgressListener,
  ): Promise<string[]> {
    const request: UtilityJobRequest = {
      id: randomUUID(),
      operation: 'list-workbook-candidates',
      folder,
    }
    return this.run(request, onProgress).then((response) => {
      if (response.operation !== 'list-workbook-candidates') {
        throw new Error(
          'Utility job returned a result for the wrong operation.',
        )
      }
      return response.candidates
    })
  }

  importWorkbooks(
    folder: string,
    onProgress?: UtilityJobProgressListener,
  ): Promise<WorkbookImportReport> {
    const request: UtilityJobRequest = {
      id: randomUUID(),
      operation: 'import-workbooks',
      folder,
    }
    return this.run(request, onProgress).then((response) => {
      if (response.operation !== 'import-workbooks') {
        throw new Error(
          'Utility job returned a result for the wrong operation.',
        )
      }
      return response.report
    })
  }

  exportWorkbook(
    folder: string,
    fileName: string,
    session: CompletedSessionExport,
    onProgress?: UtilityJobProgressListener,
  ): Promise<WorkbookExportResult> {
    const request: UtilityJobRequest = {
      id: randomUUID(),
      operation: 'export-workbook',
      folder,
      fileName,
      session,
    }
    return this.run(request, onProgress).then((response) => {
      if (response.operation !== 'export-workbook') {
        throw new Error(
          'Utility job returned a result for the wrong operation.',
        )
      }
      return response.result
    })
  }

  calculateAnalytics(
    sessions: WorkbookImportReport['loaded'],
    onProgress?: UtilityJobProgressListener,
  ): Promise<AnalyticsJobResult> {
    const request: UtilityJobRequest = {
      id: randomUUID(),
      operation: 'calculate-analytics',
      sessions,
    }
    return this.run(request, onProgress).then((response) => {
      if (response.operation !== 'calculate-analytics') {
        throw new Error(
          'Utility job returned a result for the wrong operation.',
        )
      }
      return response.result
    })
  }

  shutdown(): void {
    for (const cancel of this.activeJobs.values()) cancel()
  }

  private run(
    request: UtilityJobRequest,
    onProgress?: UtilityJobProgressListener,
  ): Promise<Extract<UtilityJobResponse, { type: 'success' }>> {
    return new Promise((resolve, reject) => {
      let child: UtilityProcess
      try {
        child = this.fork(this.workerPath, [], {
          serviceName: `MyJongg ${request.operation}`,
          stdio: 'ignore',
        })
      } catch (error) {
        reject(
          new DesktopServiceError(
            'IO_ERROR',
            `Unable to start utility job: ${error instanceof Error ? error.message : 'unknown error'}`,
            true,
            error instanceof Error ? { cause: error } : undefined,
          ),
        )
        return
      }

      let settled = false
      const timeout: { handle?: NodeJS.Timeout } = {}
      const finish = (
        error?: Error,
        result?: Extract<UtilityJobResponse, { type: 'success' }>,
      ) => {
        if (settled) return
        settled = true
        if (timeout.handle) clearTimeout(timeout.handle)
        this.activeJobs.delete(request.id)
        child.removeListener('message', onMessage)
        child.removeListener('exit', onExit)
        child.removeListener('error', onError)
        child.kill()
        if (error) reject(error)
        else if (result) resolve(result)
        else reject(new Error('Utility job completed without a result.'))
      }
      const cancel = () =>
        finish(
          new DesktopServiceError(
            'IO_ERROR',
            'Utility job was cancelled during application shutdown.',
            true,
          ),
        )
      const onMessage = (message: unknown) => {
        const parsed = utilityJobResponseSchema.safeParse(message)
        if (!parsed.success) {
          finish(
            new DesktopServiceError(
              'IO_ERROR',
              `Utility job returned an invalid response: ${parsed.error.message}`,
              false,
            ),
          )
          return
        }
        if (parsed.data.id !== request.id) {
          finish(
            new DesktopServiceError(
              'IO_ERROR',
              'Utility job response ID did not match its request.',
              false,
            ),
          )
          return
        }
        if (parsed.data.type === 'progress') {
          try {
            onProgress?.(request.id, parsed.data.message)
          } catch (error) {
            finish(
              new DesktopServiceError(
                'UNKNOWN',
                `Utility progress could not be reported: ${error instanceof Error ? error.message : 'unknown error'}`,
                false,
              ),
            )
          }
          return
        }
        if (parsed.data.type === 'failure') {
          finish(
            new DesktopServiceError(
              'IO_ERROR',
              `Utility job failed: ${parsed.data.message}`,
              true,
            ),
          )
          return
        }
        if (parsed.data.operation !== request.operation) {
          finish(
            new DesktopServiceError(
              'IO_ERROR',
              'Utility job result operation did not match its request.',
              false,
            ),
          )
          return
        }
        finish(undefined, parsed.data)
      }
      const onExit = (code: number) => {
        finish(
          new DesktopServiceError(
            'IO_ERROR',
            `Utility job exited before returning a result (exit code ${code}).`,
            true,
          ),
        )
      }
      const onError = (type: string, location: string, report: string) => {
        finish(
          new DesktopServiceError(
            'IO_ERROR',
            `Utility process failed (${type} at ${location}): ${report}`,
            true,
          ),
        )
      }

      timeout.handle = setTimeout(
        () =>
          finish(
            new DesktopServiceError(
              'IO_ERROR',
              `Utility job exceeded its ${this.timeoutMs} ms timeout.`,
              true,
            ),
          ),
        this.timeoutMs,
      )
      this.activeJobs.set(request.id, cancel)
      child.on('message', onMessage)
      child.once('exit', onExit)
      child.once('error', onError)
      try {
        child.postMessage(request)
      } catch (error) {
        finish(
          new DesktopServiceError(
            'IO_ERROR',
            `Unable to send utility job: ${error instanceof Error ? error.message : 'unknown error'}`,
            true,
            error instanceof Error ? { cause: error } : undefined,
          ),
        )
      }
    })
  }
}

export function defaultUtilityWorkerPath(mainDirectory: string): string {
  return join(mainDirectory, 'job-worker.cjs')
}
