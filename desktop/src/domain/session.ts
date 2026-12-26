import {
  calculatePlay,
  DomainError,
  placementAwards,
  rankTotals,
  WINDS,
  type CalculatedScore,
  type Four,
  type ScoreInput,
  type Wind,
} from './scoring'

export interface Player {
  readonly name: string
  readonly wind: Wind
  readonly total: bigint
}

export interface PlayRecord {
  readonly index: number
  readonly activeWind: Wind
  readonly winner: Wind
  readonly scores: Four<CalculatedScore>
  readonly totals: Four<bigint>
  readonly ranks: Four<number>
  readonly awards: Four<number>
  readonly startedAt: string
  readonly endedAt?: string
}

interface SessionBase {
  readonly folder: string | null
  readonly players: Four<Player>
  readonly activeWind: Wind
  readonly plays: readonly PlayRecord[]
  readonly startedAt: string
}

export interface ReadySession {
  readonly status: 'ready'
  readonly folder: string | null
}

export interface PlayingSession extends SessionBase {
  readonly status: 'playing'
}

export interface AwaitingConfirmationSession extends SessionBase {
  readonly status: 'awaiting-confirmation'
}

export interface CompletedSession extends SessionBase {
  readonly status: 'completed'
  readonly endedAt: string
}

export type SessionState =
  ReadySession | PlayingSession | AwaitingConfirmationSession | CompletedSession

export const DEFAULT_NAME_POOL = [
  'Dumpfbacke',
  'Lausbube',
  'Schluckspecht',
  'Taugenichts',
  'Dummkopf',
  'Schlafmütze',
  'Pfosten',
  'Blödmann',
  'Dödel',
  'Trottel',
  'Schluri',
  'Schlunz',
  'Schlappohr',
  'Knalltüte',
  'Hohlkopf',
  'Vollpfosten',
  'Pappnase',
  'Nulpe',
  'Trantüte',
  'Hornochse',
  'Tölpel',
  'Schwachmat',
  'Holzkopf',
  'Depp',
  'Korinthenkacker',
  'Quatschkopf',
  'Heini',
  'Kasper',
  'Lackaffe',
  'Flachzange',
  'Pfeife',
  'Schlafhaube',
  'Trampel',
  'Honknase',
] as const

function assertTimestamp(value: string, previous?: string): void {
  const isoWithOffset =
    /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/
  const milliseconds = Date.parse(value)
  if (!isoWithOffset.test(value) || !Number.isFinite(milliseconds)) {
    throw new DomainError(
      'INVALID_TIMESTAMP',
      'Timestamps must be valid ISO-8601 values with an explicit UTC offset.',
    )
  }
  if (previous && milliseconds < Date.parse(previous)) {
    throw new DomainError(
      'INVALID_TIMESTAMP',
      'A timestamp cannot precede the prior event.',
    )
  }
}

function nameKey(name: string): string {
  return name.toLowerCase()
}

function four<T>(values: readonly T[]): Four<T> {
  if (values.length !== 4) {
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

export function createEmptySession(folder: string | null = null): ReadySession {
  return { status: 'ready', folder }
}

export function startSession(
  state: SessionState,
  submittedNames: readonly string[],
  defaultNameCandidates: readonly string[],
  startedAt: string,
): PlayingSession {
  if (state.status !== 'ready') {
    throw new DomainError(
      'INVALID_STATE',
      'A session can only start from the ready state.',
    )
  }
  assertTimestamp(startedAt)
  const names = four(submittedNames.map((name) => name.trim()))
  const reservedNames = new Set<string>()

  for (const name of names) {
    if (name !== '') {
      const key = nameKey(name)
      if (reservedNames.has(key)) {
        throw new DomainError(
          'DUPLICATE_NAME',
          `Player names must be unique: "${name}".`,
        )
      }
      reservedNames.add(key)
    }
  }

  const effectiveNames = names.map((name, index) => {
    if (name !== '') return name

    const candidate = defaultNameCandidates.find(
      (value) =>
        value.trim() !== '' && !reservedNames.has(nameKey(value.trim())),
    )
    const generatedName =
      candidate?.trim() ?? findFallbackName(index + 1, reservedNames)
    reservedNames.add(nameKey(generatedName))
    return generatedName
  })

  const players = four(
    effectiveNames.map((name, index) => {
      const wind = WINDS[index]
      if (!wind) {
        throw new DomainError(
          'INVALID_STATE',
          'A session must have four fixed winds.',
        )
      }
      return { name, wind, total: 0n }
    }),
  )

  return {
    status: 'playing',
    folder: state.folder,
    players,
    activeWind: 'East',
    plays: [],
    startedAt,
  }
}

function findFallbackName(
  startingNumber: number,
  reservedNames: ReadonlySet<string>,
): string {
  let number = startingNumber
  while (reservedNames.has(nameKey(`Spieler ${number}`))) {
    number += 1
  }
  return `Spieler ${number}`
}

export function submitPlay(
  state: SessionState,
  inputs: readonly ScoreInput[],
  winner: Wind,
  startedAt: string,
): AwaitingConfirmationSession {
  if (state.status !== 'playing') {
    throw new DomainError(
      'INVALID_STATE',
      'A play can only be submitted while playing.',
    )
  }
  const lastConfirmedPlay = state.plays.at(-1)
  assertTimestamp(startedAt, lastConfirmedPlay?.endedAt ?? state.startedAt)

  const scores = calculatePlay(inputs, state.activeWind, winner)
  const totals = four(
    state.players.map((player, index) => {
      const score = scores[index]
      if (!score) {
        throw new DomainError(
          'INVALID_STATE',
          'A submitted play must score all four players.',
        )
      }
      return player.total + score.delta
    }),
  )
  const ranks = rankTotals(totals)
  const record: PlayRecord = {
    index: state.plays.length + 1,
    activeWind: state.activeWind,
    winner,
    scores,
    totals,
    ranks,
    awards: placementAwards(ranks),
    startedAt,
  }

  return {
    ...state,
    status: 'awaiting-confirmation',
    players: four(
      state.players.map((player, index) => ({
        ...player,
        total: totals[index] ?? player.total,
      })),
    ),
    plays: [...state.plays, record],
  }
}

export function confirmPlay(
  state: SessionState,
  endedAt: string,
): PlayingSession | CompletedSession {
  if (state.status !== 'awaiting-confirmation') {
    throw new DomainError(
      'INVALID_STATE',
      'Only an unconfirmed submitted play can be confirmed.',
    )
  }
  const pendingPlay = state.plays.at(-1)
  if (!pendingPlay) {
    throw new DomainError(
      'INVALID_STATE',
      'There is no submitted play to confirm.',
    )
  }
  assertTimestamp(endedAt, pendingPlay.startedAt)

  const confirmedPlay: PlayRecord = { ...pendingPlay, endedAt }
  const plays = [...state.plays.slice(0, -1), confirmedPlay]
  const isTerminal =
    state.activeWind === 'North' && state.activeWind !== pendingPlay.winner
  if (isTerminal) {
    return { ...state, status: 'completed', plays, endedAt }
  }

  const activeWind =
    pendingPlay.winner === state.activeWind
      ? state.activeWind
      : WINDS[WINDS.indexOf(state.activeWind) + 1]
  if (!activeWind) {
    throw new DomainError(
      'INVALID_STATE',
      'No next active wind exists after this play.',
    )
  }
  return { ...state, status: 'playing', plays, activeWind }
}

export function resetSession(state: SessionState): ReadySession {
  return createEmptySession(state.folder)
}

export function getFinalLeaders(state: CompletedSession): readonly Player[] {
  const finalPlay = state.plays.at(-1)
  if (!finalPlay) {
    throw new DomainError(
      'INVALID_STATE',
      'A completed session must contain a final play.',
    )
  }
  return state.players.filter((_, index) => finalPlay.ranks[index] === 1)
}
