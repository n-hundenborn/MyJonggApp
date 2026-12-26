import { describe, expect, it } from 'vitest'
import { calculateAnalytics } from '../../../src/analytics/metrics'
import { WINDS, type Wind } from '../../../src/domain/scoring'
import type { WorkbookImportReport } from '../../../src/shared/workbook-contract'

type ImportedWorkbook = WorkbookImportReport['loaded'][number]
type ImportedPlay = ImportedWorkbook['plays'][number]

const names = ['Player A', 'Player B', 'Player C', 'Player D'] as const

function tuple<T>(values: readonly T[]): [T, T, T, T] {
  const [first, second, third, fourth] = values
  if (
    first === undefined ||
    second === undefined ||
    third === undefined ||
    fourth === undefined ||
    values.length !== 4
  ) {
    throw new Error('Expected exactly four fixture values.')
  }
  return [first, second, third, fourth]
}

function makePlay(
  index: number,
  activeWind: Wind,
  winner: Wind,
  calculated: readonly number[],
  deltas: readonly number[],
  ranks: readonly number[],
): ImportedPlay {
  const rows = WINDS.map((wind, rowIndex) => {
    const name = names[rowIndex]
    const calculatedPoints = calculated[rowIndex]
    const delta = deltas[rowIndex]
    const rank = ranks[rowIndex]
    if (
      name === undefined ||
      calculatedPoints === undefined ||
      delta === undefined ||
      rank === undefined
    ) {
      throw new Error('Incomplete play fixture.')
    }
    return {
      wind,
      name,
      grossPoints: '0',
      doublings: '0',
      calculatedPoints: String(calculatedPoints),
      delta: String(delta),
      total: '0',
      rank,
      startedAt: null,
      endedAt: null,
    }
  })

  return {
    index,
    activeWind,
    winner,
    rows: tuple(rows),
  }
}

function makeWorkbook(
  fileName: string,
  startedAt: string | null,
  plays: readonly ImportedPlay[],
  finalRanks: readonly number[],
): ImportedWorkbook {
  const players = WINDS.map((wind, index) => {
    const name = names[index]
    const rank = finalRanks[index]
    if (!name || rank === undefined) {
      throw new Error('Incomplete player fixture.')
    }
    return { wind, name, total: '0', rank }
  })
  const standings = WINDS.map((wind, index) => {
    const name = names[index]
    const rank = finalRanks[index]
    if (!name || rank === undefined) {
      throw new Error('Incomplete standing fixture.')
    }
    return { wind, name, total: '0', rank }
  })

  return {
    fileName,
    metadata: {
      startedAt,
      endedAt: null,
      durationSeconds: null,
      durationFormatted: null,
    },
    players: tuple(players),
    plays: [...plays],
    standings: tuple(standings),
  }
}

function documentedFixture(): [ImportedWorkbook, ImportedWorkbook] {
  const earlier = makeWorkbook(
    'z.xlsx',
    '2025-01-01T10:00:00.000Z',
    [
      makePlay(
        1,
        'East',
        'East',
        [80, 40, 20, 10],
        [480, -110, -170, -200],
        [1, 2, 3, 4],
      ),
      makePlay(
        2,
        'East',
        'South',
        [80, 40, 20, 10],
        [180, 160, -150, -190],
        [1, 2, 3, 4],
      ),
    ],
    [1, 2, 3, 4],
  )
  const later = makeWorkbook(
    'a.xlsx',
    '2025-01-02T10:00:00.000Z',
    [
      makePlay(
        1,
        'South',
        'South',
        [20, 80, 10, 0],
        [-130, 480, -160, -190],
        [2, 1, 3, 4],
      ),
    ],
    [2, 1, 3, 4],
  )
  return [earlier, later]
}

describe('analytics metrics', () => {
  it('matches the documented populations and values across all eight metrics', () => {
    const result = calculateAnalytics(documentedFixture())

    expect(result.placementTotals.map(({ exactValue }) => exactValue)).toEqual([
      '3',
      '3',
      '0',
      '0',
    ])
    expect(result.totalPoints.map(({ exactValue }) => exactValue)).toEqual([
      '530',
      '530',
      '-480',
      '-580',
    ])
    expect(result.averages.calculated.map(({ value }) => value)).toEqual([
      60,
      160 / 3,
      50 / 3,
      20 / 3,
    ])
    expect(result.averages.delta.map(({ value }) => value)).toEqual([
      530 / 3,
      530 / 3,
      -160,
      -580 / 3,
    ])
    expect(result.averages.delta[3]?.truncatedLabel).toBe('-193')
    expect(result.distributions.calculated[0]?.values).toEqual([20, 80, 80])
    expect(result.distributions.delta[0]?.values).toEqual([-130, 180, 480])
    expect(
      result.leaderDistributions.calculated.map(({ values }) => values),
    ).toEqual([[160], [80], [], []])
    expect(
      result.leaderDistributions.delta.map(({ values }) => values),
    ).toEqual([[660], [480], [], []])
    expect(result.leaderAverages.calculated.map(({ value }) => value)).toEqual([
      80, 80,
    ])
    expect(result.leaderAverages.delta.map(({ value }) => value)).toEqual([
      330, 480,
    ])
    expect(result.windWinRates.map(({ rate }) => rate)).toEqual([50, 50, 0, 0])
    expect(result.meanAxisRanges.calculated.min).toBeLessThanOrEqual(0)
    expect(result.meanAxisRanges.calculated.max).toBeCloseTo(
      80 + (80 - 20 / 3) * 0.1,
    )
  })

  it('uses the chart renderer percentile convention and reports outliers', () => {
    const fourPlays = [1, 2, 3, 4].map((value, index) =>
      makePlay(
        index + 1,
        'East',
        'East',
        [value, 0, 0, 0],
        [0, 0, 0, 0],
        [1, 1, 1, 1],
      ),
    )
    const quartileBox = calculateAnalytics([
      makeWorkbook(
        'quartiles.xlsx',
        '2025-01-01T00:00:00Z',
        fourPlays,
        [1, 1, 1, 1],
      ),
    ]).distributions.calculated[0]
    expect(quartileBox).toMatchObject({
      values: [1, 2, 3, 4],
      q1: 1.5,
      median: 2.5,
      q3: 3.5,
      lowerWhisker: 1,
      upperWhisker: 4,
    })

    const outlierPlays = Array.from({ length: 11 }, (_, index) =>
      makePlay(
        index + 1,
        'East',
        'East',
        [index === 10 ? 1000 : 0, 0, 0, 0],
        [0, 0, 0, 0],
        [1, 1, 1, 1],
      ),
    )
    const outlierBox = calculateAnalytics([
      makeWorkbook(
        'outliers.xlsx',
        '2025-01-01T00:00:00Z',
        outlierPlays,
        [1, 1, 1, 1],
      ),
    ]).distributions.calculated[0]
    expect(outlierBox?.outliers).toEqual([1000])
  })

  it('orders timeline by instants and filename, then blocks unknown timestamps', () => {
    const [earlier, later] = documentedFixture()
    if (!earlier || !later) throw new Error('Missing timeline fixture.')
    const tiedInstant = makeWorkbook(
      'b.xlsx',
      '2025-01-01T10:00:00+00:00',
      [makePlay(1, 'East', 'East', [0, 0, 0, 0], [1, 0, 0, 0], [1, 2, 3, 4])],
      [1, 2, 3, 4],
    )
    const equalInstant = makeWorkbook(
      'a.xlsx',
      '2025-01-01T10:00:00Z',
      [makePlay(1, 'East', 'East', [0, 0, 0, 0], [2, 0, 0, 0], [1, 2, 3, 4])],
      [1, 2, 3, 4],
    )
    const tied = calculateAnalytics([tiedInstant, equalInstant])
    expect(tied.timeline.status).toBe('ready')
    if (tied.timeline.status !== 'ready') {
      throw new Error('Expected a ready timeline.')
    }
    expect(
      tied.timeline.series[0]?.points.map(({ fileName }) => fileName),
    ).toEqual(['a.xlsx', 'b.xlsx'])
    expect(tied.timeline.series[0]?.points.map(({ y }) => y)).toEqual([2, 3])

    const subMillisecondLater = makeWorkbook(
      'a-later.xlsx',
      '2025-01-01T10:00:00.0009Z',
      [makePlay(1, 'East', 'East', [0, 0, 0, 0], [2, 0, 0, 0], [1, 2, 3, 4])],
      [1, 2, 3, 4],
    )
    const subMillisecondEarlier = makeWorkbook(
      'z-earlier.xlsx',
      '2025-01-01T10:00:00.0001Z',
      [makePlay(1, 'East', 'East', [0, 0, 0, 0], [1, 0, 0, 0], [1, 2, 3, 4])],
      [1, 2, 3, 4],
    )
    const precise = calculateAnalytics([
      subMillisecondLater,
      subMillisecondEarlier,
    ])
    if (precise.timeline.status !== 'ready') {
      throw new Error('Expected a ready high-precision timeline.')
    }
    expect(
      precise.timeline.series[0]?.points.map(({ fileName }) => fileName),
    ).toEqual(['z-earlier.xlsx', 'a-later.xlsx'])

    const missingTime = makeWorkbook(
      'unknown.xlsx',
      null,
      later.plays,
      [2, 1, 3, 4],
    )
    const blocked = calculateAnalytics([earlier, missingTime])
    expect(blocked.timeline).toMatchObject({
      status: 'blocked',
      blockers: [{ fileName: 'unknown.xlsx' }],
    })
    expect(blocked.totalPoints).toHaveLength(4)
  })

  it('counts each tied final rank-one wind fully and uses sessions as denominator', () => {
    const [earlier, later] = documentedFixture()
    if (!earlier || !later) throw new Error('Missing wind-win fixture.')
    const tiedFinals = {
      ...later,
      standings: later.standings.map((standing) => ({
        ...standing,
        rank: 1,
      })) as ImportedWorkbook['standings'],
      plays: later.plays.map((play) => ({
        ...play,
        rows: tuple(play.rows.map((row) => ({ ...row, rank: 1 }))),
      })),
    }
    const rates = calculateAnalytics([earlier, tiedFinals]).windWinRates
    expect(rates.map(({ wins }) => wins)).toEqual([2, 1, 1, 1])
    expect(rates.map(({ rate }) => rate)).toEqual([100, 50, 50, 50])
  })

  it('keeps global timeline ticks at one through 26 plays and two thereafter', () => {
    const plays = Array.from({ length: 27 }, (_, index) =>
      makePlay(
        index + 1,
        'East',
        'East',
        [0, 0, 0, 0],
        [0, 0, 0, 0],
        [1, 1, 1, 1],
      ),
    )
    const result = calculateAnalytics([
      makeWorkbook(
        'many-plays.xlsx',
        '2025-01-01T00:00:00Z',
        plays,
        [1, 1, 1, 1],
      ),
    ])
    expect(result.timeline).toMatchObject({ status: 'ready', tickInterval: 2 })
  })

  it('fails explicitly instead of rounding unsafe aggregate chart integers', () => {
    const maxSafe = Number.MAX_SAFE_INTEGER
    const play = makePlay(
      1,
      'East',
      'East',
      [0, 0, 0, 0],
      [maxSafe, 0, 0, 0],
      [1, 2, 3, 4],
    )
    const anotherPlay = { ...play, index: 2 }
    expect(() =>
      calculateAnalytics([
        makeWorkbook(
          'overflow.xlsx',
          '2025-01-01T00:00:00Z',
          [play, anotherPlay],
          [1, 2, 3, 4],
        ),
      ]),
    ).toThrow(/exact integer range supported by charts/)
  })

  it('rejects empty analysis input', () => {
    expect(() => calculateAnalytics([])).toThrow(/No valid workbooks/)
  })
})
