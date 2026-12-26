import { describe, expect, it } from 'vitest'
import {
  noPayloadSchema,
  scoreSubmissionSchema,
  sessionStartSchema,
  toDecimalDto,
} from '../../src/shared/desktop-api'
import { SessionController } from '../../src/application/session-controller'

describe('desktop API boundary', () => {
  it('rejects malformed folder, setup, and score payloads', () => {
    expect(sessionStartSchema.safeParse({ names: ['A', 'B'] }).success).toBe(
      false,
    )
    expect(noPayloadSchema.safeParse({ extra: true }).success).toBe(false)
    expect(
      scoreSubmissionSchema.safeParse({
        scores: [
          { wind: 'East', grossPoints: '1', doublings: '0' },
          { wind: 'South', grossPoints: '1', doublings: '0' },
          { wind: 'West', grossPoints: '1', doublings: '0' },
          { wind: 'Invalid', grossPoints: '1', doublings: '0' },
        ],
        winner: 'East',
      }).success,
    ).toBe(false)
  })

  it('serializes every score integer as a decimal string for IPC', () => {
    const sessions = new SessionController('/recordings')
    const state = sessions.start(['A', 'B', 'C', 'D'])
    const dto = toDecimalDto(state)
    if (dto.status !== 'playing') {
      throw new Error('Expected the session to be playing.')
    }
    expect(dto.players.map(({ total }) => total)).toEqual(['0', '0', '0', '0'])
  })
})
