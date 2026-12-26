import { describe, expect, it } from 'vitest'
import { OperationGate } from '../../src/main/services/operation-gate'
import { DesktopServiceError } from '../../src/main/services/errors'

describe('operation gate', () => {
  it('rejects duplicate work while allowing a later retry', async () => {
    const gate = new OperationGate()
    let release!: () => void
    const pending = gate.run(
      'folder operation',
      () =>
        new Promise<void>((resolve) => {
          release = resolve
        }),
    )
    await Promise.resolve()
    await expect(
      gate.run('folder operation', () => undefined),
    ).rejects.toMatchObject<Partial<DesktopServiceError>>({ code: 'BUSY' })
    release()
    await pending
    await expect(gate.run('folder operation', () => 'done')).resolves.toBe(
      'done',
    )
  })
})
