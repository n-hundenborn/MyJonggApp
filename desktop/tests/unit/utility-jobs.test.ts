import { EventEmitter } from 'node:events'
import { describe, expect, it } from 'vitest'
import type { UtilityProcess } from 'electron'
import { UtilityJobs, type UtilityFork } from '../../src/main/utility-jobs'
import { utilityJobRequestSchema } from '../../src/shared/job-protocol'

class FakeUtilityProcess extends EventEmitter {
  killed = false

  constructor(
    private readonly mode: 'success' | 'failure' | 'exit' | 'silent',
  ) {
    super()
  }

  postMessage(message: unknown): void {
    const request = utilityJobRequestSchema.parse(message)
    if (this.mode === 'silent') return
    queueMicrotask(() => {
      if (this.mode === 'exit') {
        this.emit('exit', 2)
      } else if (this.mode === 'failure') {
        this.emit('message', {
          id: request.id,
          type: 'failure',
          message: 'folder is unavailable',
        })
      } else {
        this.emit('message', {
          id: request.id,
          type: 'progress',
          message: 'reading',
        })
        if (request.operation === 'list-workbook-candidates') {
          this.emit('message', {
            id: request.id,
            type: 'success',
            operation: request.operation,
            candidates: ['a.xlsx'],
          })
        } else if (request.operation === 'import-workbooks') {
          this.emit('message', {
            id: request.id,
            type: 'success',
            operation: request.operation,
            report: { loaded: [], rejected: [], unsupported: [] },
          })
        } else if (request.operation === 'export-workbook') {
          this.emit('message', {
            id: request.id,
            type: 'success',
            operation: request.operation,
            result: { path: '/recordings/session.xlsx', warning: null },
          })
        } else {
          this.emit('message', {
            id: request.id,
            type: 'success',
            operation: request.operation,
            result: {
              status: 'blocked',
              message: 'No valid workbooks are available for analysis.',
            },
          })
        }
      }
    })
  }

  kill(): boolean {
    this.killed = true
    return true
  }
}

function createRunner(child: FakeUtilityProcess, timeoutMs = 100): UtilityJobs {
  const fork: UtilityFork = () => child as unknown as UtilityProcess
  return new UtilityJobs('/test/job-worker.cjs', timeoutMs, fork)
}

describe('utility-process jobs', () => {
  it('returns results and terminates the worker after success', async () => {
    const child = new FakeUtilityProcess('success')
    const jobs = createRunner(child)
    const progress: string[] = []
    await expect(
      jobs.listWorkbookCandidates('/recordings', (_jobId, message) =>
        progress.push(message),
      ),
    ).resolves.toEqual(['a.xlsx'])
    expect(progress).toEqual(['reading'])
    expect(child.killed).toBe(true)
  })

  it('surfaces worker failures and unexpected exits', async () => {
    const failedChild = new FakeUtilityProcess('failure')
    await expect(
      createRunner(failedChild).listWorkbookCandidates('/recordings'),
    ).rejects.toThrow(/folder is unavailable/)

    const exitedChild = new FakeUtilityProcess('exit')
    await expect(
      createRunner(exitedChild).listWorkbookCandidates('/recordings'),
    ).rejects.toThrow(/exit code 2/)
  })

  it('returns structured import reports from the worker', async () => {
    const report = await createRunner(
      new FakeUtilityProcess('success'),
    ).importWorkbooks('/recordings')

    expect(report).toEqual({ loaded: [], rejected: [], unsupported: [] })
  })

  it('runs analytics in a utility process and returns explicit blockers', async () => {
    const result = await createRunner(
      new FakeUtilityProcess('success'),
    ).calculateAnalytics([])

    expect(result).toEqual({
      status: 'blocked',
      message: 'No valid workbooks are available for analysis.',
    })
  })

  it('times out and cancels active work during shutdown', async () => {
    const timeoutChild = new FakeUtilityProcess('silent')
    await expect(
      createRunner(timeoutChild, 5).listWorkbookCandidates('/recordings'),
    ).rejects.toThrow(/timeout/)
    expect(timeoutChild.killed).toBe(true)

    const shutdownChild = new FakeUtilityProcess('silent')
    const jobs = createRunner(shutdownChild)
    const pending = jobs.listWorkbookCandidates('/recordings')
    jobs.shutdown()
    await expect(pending).rejects.toThrow(/cancelled/)
    expect(shutdownChild.killed).toBe(true)
  })
})
