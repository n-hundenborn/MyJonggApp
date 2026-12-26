import { describe, expect, it } from 'vitest'
import { SessionController } from '../../src/application/session-controller'

const zeroScores = () => [
  { wind: 'East' as const, grossPoints: '0', doublings: '0' },
  { wind: 'South' as const, grossPoints: '0', doublings: '0' },
  { wind: 'West' as const, grossPoints: '0', doublings: '0' },
  { wind: 'North' as const, grossPoints: '0', doublings: '0' },
]

describe('authoritative session controller', () => {
  it('requires a selected folder before starting a session', () => {
    const sessions = new SessionController()
    expect(() => sessions.start(['A', 'B', 'C', 'D'])).toThrow(
      /Choose a recording folder/,
    )
  })

  it('retains folder on reset and rejects folder changes during a session', () => {
    const sessions = new SessionController('/recordings')
    sessions.start(['A', 'B', 'C', 'D'])
    expect(() => sessions.selectFolder('/another-folder')).toThrow(
      /only be changed while no session is active/,
    )
    expect(sessions.reset()).toEqual({ status: 'ready', folder: '/recordings' })
    expect(sessions.selectFolder('/another-folder').folder).toBe(
      '/another-folder',
    )
  })

  it('guards duplicate submission and confirmation against current state', () => {
    const sessions = new SessionController('/recordings')
    sessions.start(['A', 'B', 'C', 'D'])
    sessions.submit(zeroScores(), 'East')
    expect(() => sessions.submit(zeroScores(), 'East')).toThrow(
      /only be submitted while playing/,
    )
    sessions.confirm()
    expect(() => sessions.confirm()).toThrow(/unconfirmed/)
    expect(sessions.snapshot().status).toBe('playing')
  })
})
