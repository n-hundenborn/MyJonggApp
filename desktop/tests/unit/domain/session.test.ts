import { describe, expect, it } from 'vitest'
import {
  createEmptySession,
  DEFAULT_NAME_POOL,
  confirmPlay,
  getFinalLeaders,
  resetSession,
  startSession,
  submitPlay,
} from '../../../src/domain/session'
import { WINDS, type Wind } from '../../../src/domain/scoring'

const startTime = '2026-01-01T12:00:00+01:00'

function startedSession(
  names = ['Player A', 'Player B', 'Player C', 'Player D'],
) {
  return startSession(
    createEmptySession('/recordings'),
    names,
    DEFAULT_NAME_POOL,
    startTime,
  )
}

function zeroInputs() {
  return WINDS.map((wind) => ({ wind, grossPoints: '0', doublings: '0' }))
}

function playAndConfirm(
  state: ReturnType<typeof startedSession>,
  winner: Wind,
  index: number,
) {
  const submitted = submitPlay(
    state,
    zeroInputs(),
    winner,
    `2026-01-01T12:0${index}:00+01:00`,
  )
  return confirmPlay(submitted, `2026-01-01T12:0${index}:30+01:00`)
}

function sessionAt(wind: Wind) {
  let state = startedSession()
  const nextWind: Record<Wind, Wind> = {
    East: 'South',
    South: 'West',
    West: 'North',
    North: 'North',
  }
  let index = 1
  while (state.activeWind !== wind) {
    const nextState = playAndConfirm(state, nextWind[state.activeWind], index)
    if (nextState.status !== 'playing')
      throw new Error('Expected the session to continue.')
    state = nextState
    index += 1
  }
  return { state, index }
}

describe('domain session lifecycle', () => {
  it('trims names, assigns fixed winds, and initializes session state', () => {
    const state = startSession(
      createEmptySession(),
      [' Player A ', 'Player B', 'Player C', 'Player D'],
      DEFAULT_NAME_POOL,
      startTime,
    )
    expect(
      state.players.map(({ name, wind, total }) => [name, wind, total]),
    ).toEqual([
      ['Player A', 'East', 0n],
      ['Player B', 'South', 0n],
      ['Player C', 'West', 0n],
      ['Player D', 'North', 0n],
    ])
    expect(state.activeWind).toBe('East')
    expect(state.plays).toEqual([])
  })

  it('avoids entered/generated name collisions and rejects duplicate effective names', () => {
    const state = startSession(
      createEmptySession(),
      ['', 'Spieler 1', '', 'Player D'],
      ['Spieler 1', 'Player D', 'Poolname'],
      startTime,
    )
    expect(state.players.map(({ name }) => name)).toEqual([
      'Poolname',
      'Spieler 1',
      'Spieler 3',
      'Player D',
    ])
    expect(() =>
      startSession(
        createEmptySession(),
        [' Same ', 'Same', '', ''],
        DEFAULT_NAME_POOL,
        startTime,
      ),
    ).toThrow(/unique/)
  })

  it('commits deltas on submit and confirms progression exactly once', () => {
    const state = startedSession()
    const inputs = WINDS.map((wind, index) => ({
      wind,
      grossPoints: String([40, 40, 20, 10][index] ?? 0),
      doublings: index === 0 ? '1' : '0',
    }))
    const submitted = submitPlay(
      state,
      inputs,
      'East',
      '2026-01-01T12:01:00+01:00',
    )
    expect(submitted.status).toBe('awaiting-confirmation')
    expect(submitted.players.map(({ total }) => total)).toEqual([
      480n,
      -110n,
      -170n,
      -200n,
    ])
    expect(submitted.plays).toHaveLength(1)
    expect(submitted.plays[0]?.endedAt).toBeUndefined()
    expect(() =>
      submitPlay(submitted, inputs, 'East', '2026-01-01T12:02:00+01:00'),
    ).toThrow(/only be submitted while playing/)

    const confirmed = confirmPlay(submitted, '2026-01-01T12:01:30+01:00')
    expect(confirmed.status).toBe('playing')
    expect(confirmed.activeWind).toBe('East')
    expect(confirmed.players.map(({ total }) => total)).toEqual([
      480n,
      -110n,
      -170n,
      -200n,
    ])
    expect(confirmed.plays[0]?.endedAt).toBe('2026-01-01T12:01:30+01:00')
    expect(() => confirmPlay(confirmed, '2026-01-01T12:02:00+01:00')).toThrow(
      /unconfirmed/,
    )
  })

  it('builds cumulative totals and competition ranks from the complete play history', () => {
    const firstInput = WINDS.map((wind, index) => ({
      wind,
      grossPoints: String([40, 40, 20, 10][index] ?? 0),
      doublings: index === 0 ? '1' : '0',
    }))
    const first = confirmPlay(
      submitPlay(
        startedSession(),
        firstInput,
        'East',
        '2026-01-01T12:01:00+01:00',
      ),
      '2026-01-01T12:01:30+01:00',
    )
    if (first.status !== 'playing') {
      throw new Error('Expected the session to continue.')
    }

    const second = confirmPlay(
      submitPlay(first, firstInput, 'South', '2026-01-01T12:02:00+01:00'),
      '2026-01-01T12:02:30+01:00',
    )
    expect(second.status).toBe('playing')
    expect(second.players.map(({ total }) => total)).toEqual([
      660n,
      50n,
      -320n,
      -390n,
    ])
    expect(second.plays.at(-1)?.ranks).toEqual([1, 2, 3, 4])
    expect(second.plays).toHaveLength(2)
  })

  it('advances on a different winner, repeats on the active winner, and ends only at North', () => {
    const { state: east } = sessionAt('East')
    expect(playAndConfirm(east, 'South', 1).activeWind).toBe('South')
    expect(playAndConfirm(east, 'East', 1).activeWind).toBe('East')

    const { state: south, index: southIndex } = sessionAt('South')
    expect(playAndConfirm(south, 'South', southIndex).activeWind).toBe('South')
    expect(playAndConfirm(south, 'West', southIndex).activeWind).toBe('West')

    const { state: west, index: westIndex } = sessionAt('West')
    expect(playAndConfirm(west, 'West', westIndex).activeWind).toBe('West')
    expect(playAndConfirm(west, 'North', westIndex).activeWind).toBe('North')

    const { state: north, index: northIndex } = sessionAt('North')
    const repeatedNorth = playAndConfirm(north, 'North', northIndex)
    expect(repeatedNorth.status).toBe('playing')
    expect(repeatedNorth.activeWind).toBe('North')

    const terminal = playAndConfirm(north, 'East', northIndex)
    expect(terminal.status).toBe('completed')
    if (terminal.status !== 'completed')
      throw new Error('Expected a completed session.')
    expect(terminal.plays.at(-1)?.winner).toBe('East')
    expect(terminal.plays.at(-1)?.endedAt).toBe(
      `2026-01-01T12:0${northIndex}:30+01:00`,
    )
  })

  it('retains the folder on reset and returns every tied first-place player', () => {
    const { state: north, index } = sessionAt('North')
    const terminal = playAndConfirm(north, 'East', index)
    if (terminal.status !== 'completed')
      throw new Error('Expected a completed session.')
    expect(getFinalLeaders(terminal).map(({ name }) => name)).toEqual([
      'Player A',
      'Player B',
      'Player C',
      'Player D',
    ])
    expect(resetSession(terminal)).toEqual({
      status: 'ready',
      folder: '/recordings',
    })
  })

  it('rejects naive timestamps and events earlier than the preceding event', () => {
    expect(() =>
      startSession(
        createEmptySession(),
        ['A', 'B', 'C', 'D'],
        [],
        '2026-01-01T12:00:00',
      ),
    ).toThrow(/UTC offset/)
    const state = startedSession()
    expect(() =>
      submitPlay(state, zeroInputs(), 'East', '2026-01-01T11:59:00+01:00'),
    ).toThrow(/precede/)
  })
})
