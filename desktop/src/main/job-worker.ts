import { utilityJobRequestSchema } from '../shared/job-protocol'
import { findWorkbookCandidateNames } from './services/workbook-candidates'
import {
  exportCompletedSession,
  importWorkbookFolder,
} from './services/excel-workbooks'

function postFailure(id: string, message: string): void {
  process.parentPort?.postMessage({ id, type: 'failure', message })
}

process.parentPort?.on('message', (event) => {
  const parsed = utilityJobRequestSchema.safeParse(event.data)
  if (!parsed.success) {
    postFailure(
      typeof event.data?.id === 'string'
        ? event.data.id
        : '00000000-0000-4000-8000-000000000000',
      `Invalid utility request: ${parsed.error.message}`,
    )
    return
  }

  const request = parsed.data
  const postProgress = (message: string) =>
    process.parentPort?.postMessage({
      id: request.id,
      type: 'progress',
      message,
    })

  const run = async () => {
    switch (request.operation) {
      case 'list-workbook-candidates': {
        postProgress('Inspecting direct folder entries.')
        const candidates = await findWorkbookCandidateNames(request.folder)
        process.parentPort?.postMessage({
          id: request.id,
          type: 'success',
          operation: request.operation,
          candidates,
        })
        return
      }
      case 'import-workbooks': {
        postProgress('Reading and validating workbook candidates.')
        const report = await importWorkbookFolder(request.folder, postProgress)
        process.parentPort?.postMessage({
          id: request.id,
          type: 'success',
          operation: request.operation,
          report,
        })
        return
      }
      case 'export-workbook': {
        postProgress('Writing and safely publishing the workbook.')
        const result = await exportCompletedSession(
          request.folder,
          request.fileName,
          request.session,
        )
        process.parentPort?.postMessage({
          id: request.id,
          type: 'success',
          operation: request.operation,
          result,
        })
        return
      }
    }
  }

  void run().catch((error: unknown) => {
    postFailure(
      request.id,
      error instanceof Error
        ? error.message
        : 'Unable to complete utility job.',
    )
  })
})
