export const WINDS = ['East', 'South', 'West', 'North'] as const
export type Wind = (typeof WINDS)[number]
export type Four<T> = readonly [T, T, T, T]

export const CALCULATED_SCORE_LIMIT = 999_999_999n

export interface ScoreInput {
  readonly wind: Wind
  readonly grossPoints: string
  readonly doublings: string
}

export interface CalculatedScore {
  readonly wind: Wind
  readonly grossPoints: bigint
  readonly doublings: bigint
  readonly calculatedPoints: bigint
  readonly delta: bigint
}

export class DomainError extends Error {
  constructor(
    readonly code:
      | 'INVALID_INPUT'
      | 'INVALID_STATE'
      | 'DUPLICATE_NAME'
      | 'INVALID_TIMESTAMP',
    message: string,
  ) {
    super(message)
    this.name = 'DomainError'
  }
}

function isWind(value: string): value is Wind {
  return (WINDS as readonly string[]).includes(value)
}

function four<T>(values: readonly T[]): Four<T> {
  if (values.length !== WINDS.length) {
    throw new DomainError('INVALID_STATE', 'Exactly four values are required.')
  }
  const [first, second, third, fourth] = values
  if (
    first === undefined ||
    second === undefined ||
    third === undefined ||
    fourth === undefined
  ) {
    throw new DomainError('INVALID_STATE', 'Exactly four values are required.')
  }
  return [first, second, third, fourth]
}

function parseNonNegativeInteger(
  value: string,
  field: 'gross points' | 'doublings',
  wind: Wind,
): bigint {
  const text = value.trim()
  if (text === '') return 0n
  if (!/^\d+$/.test(text)) {
    throw new DomainError(
      'INVALID_INPUT',
      `${wind}: ${field} must be a non-negative integer.`,
    )
  }
  return BigInt(text)
}

function calculatePoints(gross: bigint, doublings: bigint, wind: Wind): bigint {
  if (gross === 0n) return 0n

  let calculated = gross
  let remainingDoublings = doublings
  while (remainingDoublings > 0n && calculated <= CALCULATED_SCORE_LIMIT / 2n) {
    calculated *= 2n
    remainingDoublings -= 1n
  }

  if (remainingDoublings > 0n || calculated > CALCULATED_SCORE_LIMIT) {
    throw new DomainError(
      'INVALID_INPUT',
      `${wind}: calculated points exceed ${CALCULATED_SCORE_LIMIT}.`,
    )
  }
  return calculated
}

export function calculatePlay(
  inputs: readonly ScoreInput[],
  activeWind: Wind,
  winner: Wind,
): Four<CalculatedScore> {
  if (!isWind(activeWind) || !isWind(winner)) {
    throw new DomainError(
      'INVALID_INPUT',
      'Active wind and winner must be valid winds.',
    )
  }
  if (inputs.length !== WINDS.length) {
    throw new DomainError(
      'INVALID_INPUT',
      'Exactly one score is required for each wind.',
    )
  }

  const inputsByWind = new Map<Wind, ScoreInput>()
  for (const input of inputs) {
    if (!isWind(input.wind) || inputsByWind.has(input.wind)) {
      throw new DomainError(
        'INVALID_INPUT',
        'Scores must contain each wind exactly once.',
      )
    }
    inputsByWind.set(input.wind, input)
  }
  if (inputsByWind.size !== WINDS.length) {
    throw new DomainError(
      'INVALID_INPUT',
      'Scores must contain each wind exactly once.',
    )
  }

  const parsed = WINDS.map((wind) => {
    const input = inputsByWind.get(wind)
    if (!input) {
      throw new DomainError('INVALID_INPUT', `Missing score for ${wind}.`)
    }
    const grossPoints = parseNonNegativeInteger(
      input.grossPoints,
      'gross points',
      wind,
    )
    const doublings = parseNonNegativeInteger(
      input.doublings,
      'doublings',
      wind,
    )
    return {
      wind,
      grossPoints,
      doublings,
      calculatedPoints: calculatePoints(grossPoints, doublings, wind),
      delta: 0n,
    }
  })

  for (let left = 0; left < WINDS.length; left += 1) {
    for (let right = left + 1; right < WINDS.length; right += 1) {
      const leftScore = parsed[left]
      const rightScore = parsed[right]
      if (!leftScore || !rightScore) {
        throw new DomainError(
          'INVALID_INPUT',
          'Exactly four scores are required.',
        )
      }

      const factor =
        leftScore.wind === activeWind || rightScore.wind === activeWind
          ? 2n
          : 1n
      let amountToLeft: bigint
      if (leftScore.wind === winner) {
        amountToLeft = factor * leftScore.calculatedPoints
      } else if (rightScore.wind === winner) {
        amountToLeft = -factor * rightScore.calculatedPoints
      } else {
        amountToLeft =
          factor * (leftScore.calculatedPoints - rightScore.calculatedPoints)
      }
      leftScore.delta += amountToLeft
      rightScore.delta -= amountToLeft
    }
  }

  if (parsed.reduce((sum, score) => sum + score.delta, 0n) !== 0n) {
    throw new DomainError(
      'INVALID_STATE',
      'Pairwise settlements must balance to zero.',
    )
  }

  return four(parsed)
}

export function rankTotals(totals: Four<bigint>): Four<number> {
  const ranks = totals.map(
    (score) => 1 + totals.filter((otherScore) => otherScore > score).length,
  )
  return four(ranks)
}

export function placementAwards(ranks: Four<number>): Four<number> {
  return four(ranks.map((rank) => (rank === 1 ? 2 : rank === 2 ? 1 : 0)))
}
