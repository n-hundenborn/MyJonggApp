import { WINDS, type Wind } from '../domain/scoring'
import type { WorkbookImportReport } from '../shared/workbook-contract'

export type AnalyticsMeasure = 'calculated' | 'delta'

type ImportedWorkbook = WorkbookImportReport['loaded'][number]

export interface RankedTotal {
  readonly name: string
  readonly exactValue: string
  readonly value: number
}

export interface BoxPlotSeries {
  readonly name: string
  readonly values: readonly number[]
  readonly q1: number | null
  readonly median: number | null
  readonly q3: number | null
  readonly lowerWhisker: number | null
  readonly upperWhisker: number | null
  readonly outliers: readonly number[]
}

export interface MeanValue {
  readonly name: string
  readonly value: number
  readonly truncatedLabel: string
}

export interface MeanAxisRange {
  readonly min: number
  readonly max: number
}

export interface TimelinePoint {
  readonly x: number
  readonly y: number
  readonly fileName: string
  readonly playIndex: number
}

export type TimelineResult =
  | {
      readonly status: 'ready'
      readonly series: readonly {
        readonly name: string
        readonly points: readonly TimelinePoint[]
      }[]
      readonly tickInterval: 1 | 2
    }
  | {
      readonly status: 'blocked'
      readonly blockers: readonly {
        readonly fileName: string
        readonly reason: string
      }[]
    }

export interface WindWinRate {
  readonly wind: Wind
  readonly wins: number
  readonly rate: number
}

export interface AnalyticsResult {
  readonly sessionCount: number
  readonly placementTotals: readonly RankedTotal[]
  readonly totalPoints: readonly RankedTotal[]
  readonly playerOrder: readonly string[]
  readonly timeline: TimelineResult
  readonly distributions: Readonly<
    Record<AnalyticsMeasure, readonly BoxPlotSeries[]>
  >
  readonly averages: Readonly<Record<AnalyticsMeasure, readonly MeanValue[]>>
  readonly leaderDistributions: Readonly<
    Record<AnalyticsMeasure, readonly BoxPlotSeries[]>
  >
  readonly leaderAverages: Readonly<
    Record<AnalyticsMeasure, readonly MeanValue[]>
  >
  readonly meanAxisRanges: Readonly<Record<AnalyticsMeasure, MeanAxisRange>>
  readonly windWinRates: readonly WindWinRate[]
}

export class AnalyticsError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'AnalyticsError'
  }
}

interface ScoreSample {
  readonly calculated: bigint
  readonly delta: bigint
}

interface TimedWorkbook {
  readonly workbook: ImportedWorkbook
  readonly startInstant: {
    readonly seconds: bigint
    readonly fraction: string
  }
}

const measures: readonly AnalyticsMeasure[] = ['calculated', 'delta']
const timestampWithOffset =
  /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.(\d+))?(Z|([+-])(\d{2}):(\d{2}))$/
const maxSafeInteger = BigInt(Number.MAX_SAFE_INTEGER)

function compareText(left: string, right: string): number {
  return left < right ? -1 : left > right ? 1 : 0
}

function parseInteger(value: string, context: string): bigint {
  if (!/^-?\d+$/.test(value)) {
    throw new AnalyticsError(`${context} is not a decimal integer.`)
  }
  return BigInt(value)
}

function toSafeChartInteger(value: bigint, context: string): number {
  if (value > maxSafeInteger || value < -maxSafeInteger) {
    throw new AnalyticsError(
      `${context} exceeds the exact integer range supported by charts.`,
    )
  }
  return Number(value)
}

function parseOffsetTimestamp(value: string | null):
  | {
      readonly seconds: bigint
      readonly fraction: string
    }
  | { readonly reason: string } {
  if (value === null) return { reason: 'Session start time is missing.' }
  const match = timestampWithOffset.exec(value)
  if (!match) {
    return {
      reason: 'Session start time must include a valid explicit UTC offset.',
    }
  }

  const year = Number(match[1])
  const month = Number(match[2])
  const day = Number(match[3])
  const hour = Number(match[4])
  const minute = Number(match[5])
  const second = Number(match[6])
  const offsetSign = match[9] === '-' ? -1 : 1
  const offsetHour = Number(match[10] ?? 0)
  const offsetMinute = Number(match[11] ?? 0)
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0)
  const daysInMonth = [
    31,
    leapYear ? 29 : 28,
    31,
    30,
    31,
    30,
    31,
    31,
    30,
    31,
    30,
    31,
  ]

  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > (daysInMonth[month - 1] ?? 0) ||
    hour > 23 ||
    minute > 59 ||
    second > 59 ||
    offsetHour > 23 ||
    offsetMinute > 59
  ) {
    return { reason: 'Session start time is not a valid calendar instant.' }
  }

  const localDate = new Date(0)
  localDate.setUTCFullYear(year, month - 1, day)
  localDate.setUTCHours(hour, minute, second, 0)
  const localMilliseconds = localDate.getTime()
  if (!Number.isFinite(localMilliseconds)) {
    return { reason: 'Session start time is not a valid calendar instant.' }
  }
  const offsetSeconds = offsetSign * (offsetHour * 60 + offsetMinute) * 60
  return {
    seconds:
      BigInt(Math.trunc(localMilliseconds / 1000)) - BigInt(offsetSeconds),
    fraction: (match[7] ?? '').replace(/0+$/, ''),
  }
}

function compareInstants(
  left: TimedWorkbook['startInstant'],
  right: TimedWorkbook['startInstant'],
): number {
  if (left.seconds !== right.seconds) {
    return left.seconds < right.seconds ? -1 : 1
  }
  const fractionLength = Math.max(left.fraction.length, right.fraction.length)
  return compareText(
    left.fraction.padEnd(fractionLength, '0'),
    right.fraction.padEnd(fractionLength, '0'),
  )
}

function rankAward(rank: number): number {
  return rank === 1 ? 2 : rank === 2 ? 1 : 0
}

function sortedTotals(totals: Map<string, bigint>): RankedTotal[] {
  return [...totals.entries()]
    .sort(([, left], [, right]) => {
      if (left !== right) return left > right ? -1 : 1
      return 0
    })
    .map(([name, exactValue]) => ({
      name,
      exactValue: exactValue.toString(),
      value: toSafeChartInteger(exactValue, `Total for "${name}"`),
    }))
}

function percentile(sortedValues: readonly number[], p: number): number {
  const h = sortedValues.length * p - 0.5
  if (h < 0) return sortedValues[0] ?? 0
  if (h > sortedValues.length - 1) {
    return sortedValues[sortedValues.length - 1] ?? 0
  }
  const lowerIndex = Math.floor(h)
  const upperIndex = Math.ceil(h)
  const lower = sortedValues[lowerIndex]
  const upper = sortedValues[upperIndex]
  if (lower === undefined || upper === undefined) {
    throw new AnalyticsError('Could not calculate a box-plot percentile.')
  }
  return lower + (upper - lower) * (h - lowerIndex)
}

function boxPlotSeries(
  name: string,
  samples: readonly bigint[],
): BoxPlotSeries {
  if (samples.length === 0) {
    return {
      name,
      values: [],
      q1: null,
      median: null,
      q3: null,
      lowerWhisker: null,
      upperWhisker: null,
      outliers: [],
    }
  }

  const smallest = samples.reduce((min, value) => (value < min ? value : min))
  const largest = samples.reduce((max, value) => (value > max ? value : max))
  if (largest - smallest > maxSafeInteger) {
    throw new AnalyticsError(
      `Box-plot range for "${name}" exceeds the exact integer range supported by charts.`,
    )
  }

  const values = samples
    .map((sample) => toSafeChartInteger(sample, `Box-plot value for "${name}"`))
    .sort((left, right) => left - right)
  const q1 = percentile(values, 0.25)
  const median = percentile(values, 0.5)
  const q3 = percentile(values, 0.75)
  const interquartileRange = q3 - q1
  if (!Number.isFinite(interquartileRange)) {
    throw new AnalyticsError(
      `Box-plot range for "${name}" is not representable.`,
    )
  }
  const lowerFence = q1 - 1.5 * interquartileRange
  const upperFence = q3 + 1.5 * interquartileRange
  const inliers = values.filter(
    (value) => value >= lowerFence && value <= upperFence,
  )
  const firstInlier = inliers[0]
  const lastInlier = inliers[inliers.length - 1]

  return {
    name,
    values,
    q1,
    median,
    q3,
    lowerWhisker: Math.min(q1, firstInlier ?? q1),
    upperWhisker: Math.max(q3, lastInlier ?? q3),
    outliers: values.filter(
      (value) => value < lowerFence || value > upperFence,
    ),
  }
}

function meanValue(name: string, values: readonly bigint[]): MeanValue | null {
  if (values.length === 0) return null
  const count = BigInt(values.length)
  const sum = values.reduce((total, value) => total + value, 0n)
  const quotient = sum / count
  const remainder = sum % count
  const whole = toSafeChartInteger(quotient, `Mean for "${name}"`)
  return {
    name,
    value: whole + Number(remainder) / values.length,
    truncatedLabel: quotient.toString(),
  }
}

function meanRange(
  means: readonly MeanValue[],
  leaderMeans: readonly MeanValue[],
): MeanAxisRange {
  const values = [...means, ...leaderMeans].map(({ value }) => value)
  const minimum =
    values.length === 0
      ? 0
      : values.reduce((min, value) => Math.min(min, value))
  const maximum =
    values.length === 0
      ? 0
      : values.reduce((max, value) => Math.max(max, value))
  const spread = maximum - minimum
  if (!Number.isFinite(spread) || spread > Number.MAX_SAFE_INTEGER) {
    throw new AnalyticsError('Mean chart axis range is not representable.')
  }
  const margin = spread === 0 ? 100 : spread * 0.1
  return { min: Math.min(0, minimum - margin), max: maximum + margin }
}

function orderedMeans(
  playerOrder: readonly string[],
  samplesByPlayer: ReadonlyMap<string, readonly bigint[]>,
): MeanValue[] {
  const means: MeanValue[] = []
  for (const name of playerOrder) {
    const mean = meanValue(name, samplesByPlayer.get(name) ?? [])
    if (mean) means.push(mean)
  }
  return means
}

function orderedDistributions(
  playerOrder: readonly string[],
  samplesByPlayer: ReadonlyMap<string, readonly bigint[]>,
): BoxPlotSeries[] {
  return playerOrder.map((name) =>
    boxPlotSeries(name, samplesByPlayer.get(name) ?? []),
  )
}

function createTimeline(sessions: readonly ImportedWorkbook[]): TimelineResult {
  const timedSessions: TimedWorkbook[] = []
  const blockers: { fileName: string; reason: string }[] = []

  for (const workbook of sessions) {
    const parsed = parseOffsetTimestamp(workbook.metadata.startedAt)
    if ('reason' in parsed) {
      blockers.push({ fileName: workbook.fileName, reason: parsed.reason })
    } else {
      timedSessions.push({
        workbook,
        startInstant: {
          seconds: parsed.seconds,
          fraction: parsed.fraction,
        },
      })
    }
  }
  if (blockers.length > 0) return { status: 'blocked', blockers }

  timedSessions.sort(
    (left, right) =>
      compareInstants(left.startInstant, right.startInstant) ||
      compareText(left.workbook.fileName, right.workbook.fileName),
  )

  const pointsByPlayer = new Map<string, TimelinePoint[]>()
  const cumulativeByPlayer = new Map<string, bigint>()
  let x = 0

  for (const { workbook } of timedSessions) {
    const plays = [...workbook.plays].sort(
      (left, right) => left.index - right.index,
    )
    for (const play of plays) {
      x += 1
      for (const row of play.rows) {
        const delta = parseInteger(
          row.delta,
          `${workbook.fileName}, play ${play.index}, ${row.name} delta`,
        )
        const cumulative = (cumulativeByPlayer.get(row.name) ?? 0n) + delta
        cumulativeByPlayer.set(row.name, cumulative)
        const playerPoints = pointsByPlayer.get(row.name) ?? []
        playerPoints.push({
          x,
          y: toSafeChartInteger(cumulative, `Timeline total for "${row.name}"`),
          fileName: workbook.fileName,
          playIndex: play.index,
        })
        pointsByPlayer.set(row.name, playerPoints)
      }
    }
  }

  return {
    status: 'ready',
    series: [...pointsByPlayer.entries()]
      .sort(([left], [right]) => compareText(left, right))
      .map(([name, points]) => ({ name, points })),
    tickInterval: x <= 26 ? 1 : 2,
  }
}

export function calculateAnalytics(
  sessions: readonly ImportedWorkbook[],
): AnalyticsResult {
  if (sessions.length === 0) {
    throw new AnalyticsError('No valid workbooks are available for analysis.')
  }

  const placementByPlayer = new Map<string, bigint>()
  const totalByPlayer = new Map<string, bigint>()
  const samplesByPlayer: Record<AnalyticsMeasure, Map<string, bigint[]>> = {
    calculated: new Map(),
    delta: new Map(),
  }
  const leaderSamplesByPlayer: Record<
    AnalyticsMeasure,
    Map<string, bigint[]>
  > = {
    calculated: new Map(),
    delta: new Map(),
  }
  const leaderSessionTotals = new Map<string, Map<string, ScoreSample>>()
  const leaderPlaySamples: Record<AnalyticsMeasure, Map<string, bigint[]>> = {
    calculated: new Map(),
    delta: new Map(),
  }
  const finalWindWins = new Map<Wind, bigint>(WINDS.map((wind) => [wind, 0n]))

  for (const workbook of sessions) {
    for (const standing of workbook.standings) {
      const current = placementByPlayer.get(standing.name) ?? 0n
      placementByPlayer.set(
        standing.name,
        current + BigInt(rankAward(standing.rank)),
      )
    }

    for (const play of workbook.plays) {
      for (const row of play.rows) {
        const calculated = parseInteger(
          row.calculatedPoints,
          `${workbook.fileName}, play ${play.index}, ${row.name} calculated points`,
        )
        const delta = parseInteger(
          row.delta,
          `${workbook.fileName}, play ${play.index}, ${row.name} delta`,
        )
        const score: ScoreSample = { calculated, delta }

        const currentTotal = totalByPlayer.get(row.name) ?? 0n
        totalByPlayer.set(row.name, currentTotal + delta)
        for (const measure of measures) {
          const sample = score[measure]
          const playerSamples = samplesByPlayer[measure].get(row.name) ?? []
          playerSamples.push(sample)
          samplesByPlayer[measure].set(row.name, playerSamples)
        }

        if (row.wind === play.activeWind) {
          let sessionTotals = leaderSessionTotals.get(workbook.fileName)
          if (!sessionTotals) {
            sessionTotals = new Map()
            leaderSessionTotals.set(workbook.fileName, sessionTotals)
          }
          const previous = sessionTotals.get(row.name) ?? {
            calculated: 0n,
            delta: 0n,
          }
          sessionTotals.set(row.name, {
            calculated: previous.calculated + calculated,
            delta: previous.delta + delta,
          })
          for (const measure of measures) {
            const playerSamples = leaderPlaySamples[measure].get(row.name) ?? []
            playerSamples.push(score[measure])
            leaderPlaySamples[measure].set(row.name, playerSamples)
          }
        }
      }
    }

    const finalPlay = workbook.plays.reduce<
      (typeof workbook.plays)[number] | undefined
    >(
      (latest, play) => (!latest || play.index > latest.index ? play : latest),
      undefined,
    )
    if (finalPlay) {
      for (const row of finalPlay.rows) {
        if (row.rank === 1) {
          finalWindWins.set(row.wind, (finalWindWins.get(row.wind) ?? 0n) + 1n)
        }
      }
    }
  }

  for (const sessionTotals of leaderSessionTotals.values()) {
    for (const [name, totals] of sessionTotals) {
      for (const measure of measures) {
        const playerSamples = leaderSamplesByPlayer[measure].get(name) ?? []
        playerSamples.push(totals[measure])
        leaderSamplesByPlayer[measure].set(name, playerSamples)
      }
    }
  }

  const placementTotals = sortedTotals(placementByPlayer)
  const totalPoints = sortedTotals(totalByPlayer)
  const playerOrder = placementTotals.map(({ name }) => name)
  const distributions = {
    calculated: orderedDistributions(playerOrder, samplesByPlayer.calculated),
    delta: orderedDistributions(playerOrder, samplesByPlayer.delta),
  }
  const averages = {
    calculated: orderedMeans(playerOrder, samplesByPlayer.calculated),
    delta: orderedMeans(playerOrder, samplesByPlayer.delta),
  }
  const leaderDistributions = {
    calculated: orderedDistributions(
      playerOrder,
      leaderSamplesByPlayer.calculated,
    ),
    delta: orderedDistributions(playerOrder, leaderSamplesByPlayer.delta),
  }
  const leaderAverages = {
    calculated: orderedMeans(playerOrder, leaderPlaySamples.calculated),
    delta: orderedMeans(playerOrder, leaderPlaySamples.delta),
  }
  const meanAxisRanges = {
    calculated: meanRange(averages.calculated, leaderAverages.calculated),
    delta: meanRange(averages.delta, leaderAverages.delta),
  }

  return {
    sessionCount: sessions.length,
    placementTotals,
    totalPoints,
    playerOrder,
    timeline: createTimeline(sessions),
    distributions,
    averages,
    leaderDistributions,
    leaderAverages,
    meanAxisRanges,
    windWinRates: WINDS.map((wind) => {
      const wins = finalWindWins.get(wind) ?? 0n
      return {
        wind,
        wins: toSafeChartInteger(wins, `Win count for ${wind}`),
        rate: (Number(wins) / sessions.length) * 100,
      }
    }),
  }
}
