import { describe, expect, it } from 'vitest'
import contract from '../../fixtures/scoring-contract.json'
import {
  calculatePlay,
  placementAwards,
  rankTotals,
  WINDS,
  type ScoreInput,
} from '../../../src/domain/scoring'

function fixtureInputs(): ScoreInput[] {
  return WINDS.map((wind, index) => ({
    wind,
    grossPoints: String(contract.input.grossPoints[index]),
    doublings: String(contract.input.doublings[index]),
  }))
}

describe('domain scoring', () => {
  it('matches every active-wind and winner combination in the contract fixture', () => {
    for (const testCase of contract.transferCases) {
      const active = WINDS.find((wind) => wind === testCase.active)
      const winner = WINDS.find((wind) => wind === testCase.winner)
      if (!active || !winner)
        throw new Error('Fixture contains an unknown wind.')
      const scores = calculatePlay(fixtureInputs(), active, winner)
      expect(scores.map(({ calculatedPoints }) => calculatedPoints)).toEqual(
        contract.input.calculatedPoints.map(BigInt),
      )
      expect(scores.map(({ delta }) => delta)).toEqual(
        testCase.deltas.map(BigInt),
      )
      expect(scores.reduce((sum, { delta }) => sum + delta, 0n)).toBe(0n)
    }
  })

  it('settles zero and equal non-winner values without spurious transfers', () => {
    const zeroScores = calculatePlay(
      WINDS.map((wind) => ({ wind, grossPoints: '', doublings: '0' })),
      'West',
      'North',
    )
    expect(zeroScores.map(({ delta }) => delta)).toEqual([0n, 0n, 0n, 0n])

    const equalLoserCase = contract.equalNonWinners
    const active = WINDS.find((wind) => wind === equalLoserCase.active)
    const winner = WINDS.find((wind) => wind === equalLoserCase.winner)
    if (!active || !winner) throw new Error('Fixture contains an unknown wind.')
    const scores = calculatePlay(
      WINDS.map((wind, index) => ({
        wind,
        grossPoints: String(equalLoserCase.calculatedPoints[index]),
        doublings: '0',
      })),
      active,
      winner,
    )
    expect(scores.map(({ delta }) => delta)).toEqual(
      equalLoserCase.deltas.map(BigInt),
    )
  })

  it('accepts the exact calculated-score limit and rejects excess safely', () => {
    const atLimit = fixtureInputs().map((input) =>
      input.wind === 'East'
        ? { ...input, grossPoints: '999999999', doublings: '0' }
        : { ...input, grossPoints: '0' },
    )
    expect(calculatePlay(atLimit, 'East', 'East')[0]?.calculatedPoints).toBe(
      999_999_999n,
    )

    const overLimit = atLimit.map((input) =>
      input.wind === 'East'
        ? { ...input, grossPoints: '500000000', doublings: '1' }
        : input,
    )
    expect(() => calculatePlay(overLimit, 'East', 'East')).toThrow(
      /East.*999999999/,
    )
  })

  it('allows settlement deltas to exceed the calculated-score limit', () => {
    const inputs = WINDS.map((wind) => ({
      wind,
      grossPoints: wind === 'East' ? '999999999' : '0',
      doublings: '0',
    }))
    const scores = calculatePlay(inputs, 'East', 'East')
    expect(scores.map(({ delta }) => delta)).toEqual(
      contract.beyondLimitTransfers.deltas.map(BigInt),
    )
    expect(scores[0]?.delta).toBeGreaterThan(999_999_999n)
  })

  it('keeps a zero score safe with an arbitrarily large exponent', () => {
    const inputs = fixtureInputs().map((input) =>
      input.wind === 'East'
        ? { ...input, grossPoints: '0', doublings: '100000000000000000000' }
        : { ...input, grossPoints: '0', doublings: '0' },
    )
    expect(
      calculatePlay(inputs, 'East', 'East').map(
        ({ calculatedPoints }) => calculatedPoints,
      ),
    ).toEqual([0n, 0n, 0n, 0n])
  })

  it('validates complete wind coverage and nonnegative integer input', () => {
    expect(() =>
      calculatePlay(fixtureInputs().slice(1), 'East', 'East'),
    ).toThrow(/one score.*each wind/i)
    expect(() =>
      calculatePlay(
        fixtureInputs().map((input) =>
          input.wind === 'East' ? { ...input, grossPoints: '-1' } : input,
        ),
        'East',
        'East',
      ),
    ).toThrow(/East: gross points/)
  })

  it('ranks competition ties and awards every tied place', () => {
    for (const testCase of contract.rankAndAwardCases) {
      const totals = testCase.totals.map(BigInt) as [
        bigint,
        bigint,
        bigint,
        bigint,
      ]
      const ranks = rankTotals(totals)
      expect(ranks).toEqual(testCase.ranks)
      expect(placementAwards(ranks)).toEqual(testCase.awards)
    }
  })
})
