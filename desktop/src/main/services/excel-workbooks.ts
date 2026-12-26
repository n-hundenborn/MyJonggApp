import { randomUUID } from 'node:crypto'
import { link, open, readdir, stat, unlink } from 'node:fs/promises'
import { basename, dirname, extname, isAbsolute, resolve } from 'node:path'
import ExcelJS from 'exceljs'
import { WINDS, type Wind } from '../../domain/scoring'
import type {
  CompletedSessionExport,
  WorkbookExportResult,
  WorkbookImportReport,
} from '../../shared/workbook-contract'

const germanWinds: Record<Wind, string> = {
  East: 'Osten',
  South: 'Süden',
  West: 'Westen',
  North: 'Norden',
}

const windsByGermanName = new Map(
  Object.entries(germanWinds).map(([wind, name]) => [name, wind as Wind]),
)

const infoHeaders = [
  'Spielstart',
  'Spielende',
  'Dauer (Sekunden)',
  'Dauer (formatiert)',
] as const

const roundHeaders = [
  'Runde',
  'Wind der Runde',
  'Gewinner',
  'Spieler',
  'Wind',
  'Basispunkte',
  'Verdopplungen',
  'Rundenpunkte',
  'Punkteänderung',
  'Laufende Summe',
  'Rang',
] as const

const playTimeHeaders = ['Spielstart', 'Spielende'] as const
const standingsHeaders = ['Wind', 'Spieler', 'Laufende Summe', 'Rang'] as const
const maxExcelInteger = BigInt(Number.MAX_SAFE_INTEGER)

interface WorkbookIssueDetails {
  readonly sheet: string | null
  readonly row: number | null
  readonly field: string | null
}

class WorkbookValidationError extends Error {
  constructor(
    message: string,
    readonly details: WorkbookIssueDetails,
  ) {
    super(message)
    this.name = 'WorkbookValidationError'
  }
}

function invalid(
  message: string,
  sheet: string | null,
  row: number | null = null,
  field: string | null = null,
): never {
  throw new WorkbookValidationError(message, { sheet, row, field })
}

function rowValue(row: ExcelJS.Row, column: number): unknown {
  return row.getCell(column).value
}

function isBlankRow(row: ExcelJS.Row, columnCount: number): boolean {
  for (let column = 1; column <= columnCount; column += 1) {
    const value = rowValue(row, column)
    if (value !== null && value !== undefined && value !== '') return false
  }
  return true
}

function nonEmptyRows(
  worksheet: ExcelJS.Worksheet,
  columnCount: number,
): ExcelJS.Row[] {
  const rows: ExcelJS.Row[] = []
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber += 1) {
    const row = worksheet.getRow(rowNumber)
    if (row.cellCount > columnCount) {
      invalid(
        'Row contains data beyond the supported workbook columns.',
        worksheet.name,
        row.number,
      )
    }
    if (!isBlankRow(row, columnCount)) rows.push(row)
  }
  return rows
}

function validateHeaders(
  worksheet: ExcelJS.Worksheet,
  headers: readonly string[],
  alternatives: readonly (readonly string[])[] = [],
): number {
  const actual = Array.from({ length: worksheet.getRow(1).cellCount }, (_, i) =>
    rowValue(worksheet.getRow(1), i + 1),
  )
  const expectedOptions = [headers, ...alternatives]
  const match = expectedOptions.find(
    (expected) =>
      actual.length === expected.length &&
      expected.every((header, index) => actual[index] === header),
  )
  if (!match) {
    invalid(
      `Expected exact headers: ${expectedOptions.map((option) => option.join(', ')).join(' OR ')}.`,
      worksheet.name,
      1,
      null,
    )
  }
  return match.length
}

function integerCell(
  value: unknown,
  sheet: string,
  row: number,
  field: string,
  minimum?: bigint,
): bigint {
  if (typeof value !== 'number' || !Number.isSafeInteger(value)) {
    invalid('Expected an exact integer numeric cell.', sheet, row, field)
  }
  const result = BigInt(value)
  if (minimum !== undefined && result < minimum) {
    invalid(`Value must be at least ${minimum.toString()}.`, sheet, row, field)
  }
  return result
}

function textCell(
  value: unknown,
  sheet: string,
  row: number,
  field: string,
  allowBlank = false,
): string | null {
  if (allowBlank && (value === null || value === undefined || value === '')) {
    return null
  }
  if (typeof value !== 'string' || value.length === 0) {
    invalid('Expected a non-empty text cell.', sheet, row, field)
  }
  return value
}

function windCell(
  value: unknown,
  sheet: string,
  row: number,
  field: string,
): Wind {
  if (typeof value !== 'string') {
    invalid('Expected one of Osten, Süden, Westen, Norden.', sheet, row, field)
  }
  const wind = windsByGermanName.get(value)
  if (!wind) {
    invalid(
      `Unsupported wind "${value}"; expected Osten, Süden, Westen or Norden.`,
      sheet,
      row,
      field,
    )
  }
  return wind
}

function validTimestamp(
  value: unknown,
  sheet: string,
  row: number,
  field: string,
  allowBlank = false,
): string | null {
  const text = textCell(value, sheet, row, field, allowBlank)
  if (text === null) return null
  const match =
    /^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(Z|([+-])(\d{2}):(\d{2}))$/.exec(
      text,
    )
  const milliseconds = Date.parse(text)
  if (!match || !Number.isFinite(milliseconds)) {
    invalid(
      'Expected a valid ISO-8601 timestamp with an explicit UTC offset.',
      sheet,
      row,
      field,
    )
  }
  const [, yearText, monthText, dayText, hourText, minuteText, secondText] =
    match
  const year = Number(yearText)
  const month = Number(monthText)
  const day = Number(dayText)
  const hour = Number(hourText)
  const minute = Number(minuteText)
  const second = Number(secondText)
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate()
  if (
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > daysInMonth ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    invalid(
      'Timestamp contains an out-of-range date or time.',
      sheet,
      row,
      field,
    )
  }
  if (match[8] && (Number(match[9]) > 23 || Number(match[10]) > 59)) {
    invalid('Timestamp contains an invalid UTC offset.', sheet, row, field)
  }
  return text
}

function timestampMilliseconds(value: string): number {
  return Date.parse(value)
}

function calculateHistoricalPoints(
  gross: bigint,
  doublings: bigint,
  sheet: string,
  row: number,
): bigint {
  if (gross === 0n) return 0n
  if (doublings > 53n) {
    invalid(
      'The calculated score cannot be represented exactly in an Excel numeric cell.',
      sheet,
      row,
      'Rundenpunkte',
    )
  }
  let result = gross
  for (let count = 0n; count < doublings; count += 1n) {
    if (result > maxExcelInteger / 2n) {
      invalid(
        'The calculated score cannot be represented exactly in an Excel numeric cell.',
        sheet,
        row,
        'Rundenpunkte',
      )
    }
    result *= 2n
  }
  return result
}

function calculateDeltas(
  calculated: ReadonlyMap<Wind, bigint>,
  activeWind: Wind,
  winner: Wind,
): Map<Wind, bigint> {
  const deltas = new Map<Wind, bigint>(WINDS.map((wind) => [wind, 0n]))
  for (let left = 0; left < WINDS.length; left += 1) {
    for (let right = left + 1; right < WINDS.length; right += 1) {
      const leftWind = WINDS[left]
      const rightWind = WINDS[right]
      if (!leftWind || !rightWind) continue
      const leftPoints = calculated.get(leftWind)
      const rightPoints = calculated.get(rightWind)
      if (leftPoints === undefined || rightPoints === undefined) {
        throw new Error('A workbook play is missing a wind score.')
      }
      const factor =
        leftWind === activeWind || rightWind === activeWind ? 2n : 1n
      const amount =
        leftWind === winner
          ? factor * leftPoints
          : rightWind === winner
            ? -factor * rightPoints
            : factor * (leftPoints - rightPoints)
      deltas.set(leftWind, (deltas.get(leftWind) ?? 0n) + amount)
      deltas.set(rightWind, (deltas.get(rightWind) ?? 0n) - amount)
    }
  }
  return deltas
}

function ranksFor(totals: ReadonlyMap<Wind, bigint>): Map<Wind, number> {
  return new Map(
    WINDS.map((wind) => {
      const total = totals.get(wind)
      if (total === undefined) {
        throw new Error('A workbook play is missing a wind total.')
      }
      return [
        wind,
        1 + [...totals.values()].filter((other) => other > total).length,
      ]
    }),
  )
}

function workbookIssue(
  fileName: string,
  error: unknown,
): WorkbookImportReport['rejected'][number] {
  if (error instanceof WorkbookValidationError) {
    return {
      fileName,
      ...error.details,
      message: error.message,
      nextAction:
        'Correct the indicated workbook field or restore the original compatible recording.',
    }
  }
  return {
    fileName,
    sheet: null,
    row: null,
    field: null,
    message:
      error instanceof Error
        ? error.message
        : 'The workbook could not be read.',
    nextAction:
      'Verify that this is a readable, unencrypted .xlsx workbook and try again.',
  }
}

async function parseWorkbook(
  fileName: string,
  path: string,
): Promise<WorkbookImportReport['loaded'][number]> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(path)

  const info = workbook.getWorksheet('Spielinfo')
  const rounds = workbook.getWorksheet('Runden')
  const standings = workbook.getWorksheet('Endstand')
  if (!info || !rounds || !standings) {
    invalid(
      'Workbook must contain the exact named sheets Spielinfo, Runden and Endstand.',
      null,
    )
  }
  if (
    workbook.worksheets.filter((sheet) => sheet.name === 'Spielinfo').length !==
      1 ||
    workbook.worksheets.filter((sheet) => sheet.name === 'Runden').length !==
      1 ||
    workbook.worksheets.filter((sheet) => sheet.name === 'Endstand').length !==
      1
  ) {
    invalid('Required worksheet names must be unique.', null)
  }

  validateHeaders(info, infoHeaders)
  const roundColumnCount = validateHeaders(
    rounds,
    [...roundHeaders, ...playTimeHeaders],
    [roundHeaders],
  )
  validateHeaders(standings, standingsHeaders)

  const metadataRows = nonEmptyRows(info, infoHeaders.length)
  if (metadataRows.length !== 1) {
    invalid('Spielinfo must contain exactly one metadata row.', 'Spielinfo')
  }
  const metadataRow = metadataRows[0]
  if (!metadataRow) throw new Error('Workbook metadata row is missing.')
  const startedAt = validTimestamp(
    rowValue(metadataRow, 1),
    'Spielinfo',
    metadataRow.number,
    infoHeaders[0],
    true,
  )
  const endedAt = validTimestamp(
    rowValue(metadataRow, 2),
    'Spielinfo',
    metadataRow.number,
    infoHeaders[1],
    true,
  )
  const durationValue = rowValue(metadataRow, 3)
  const durationSeconds =
    durationValue === null ||
    durationValue === undefined ||
    durationValue === ''
      ? null
      : Number(
          integerCell(
            durationValue,
            'Spielinfo',
            metadataRow.number,
            infoHeaders[2],
            0n,
          ),
        )
  const durationFormatted = textCell(
    rowValue(metadataRow, 4),
    'Spielinfo',
    metadataRow.number,
    infoHeaders[3],
    true,
  )
  if ((startedAt === null) !== (endedAt === null)) {
    invalid(
      'Session start and end timestamps must either both be present or both be blank.',
      'Spielinfo',
      metadataRow.number,
      infoHeaders[0],
    )
  }
  if (startedAt && endedAt) {
    const elapsed =
      timestampMilliseconds(endedAt) - timestampMilliseconds(startedAt)
    if (elapsed < 0) {
      invalid(
        'Session end precedes session start.',
        'Spielinfo',
        metadataRow.number,
        infoHeaders[1],
      )
    }
    if (
      durationSeconds === null ||
      Math.floor(elapsed / 1000) !== durationSeconds
    ) {
      invalid(
        'Session duration does not match the saved endpoints.',
        'Spielinfo',
        metadataRow.number,
        infoHeaders[2],
      )
    }
  } else if (durationSeconds !== null) {
    invalid(
      'Duration must be blank when session timestamps are unknown.',
      'Spielinfo',
      metadataRow.number,
      infoHeaders[2],
    )
  }

  const rows = nonEmptyRows(rounds, roundColumnCount)
  if (rows.length === 0 || rows.length % WINDS.length !== 0) {
    invalid(
      'Runden must contain exactly four player rows for each play.',
      'Runden',
    )
  }
  const playersByWind = new Map<Wind, string>()
  const previousTotals = new Map<Wind, bigint>(WINDS.map((wind) => [wind, 0n]))
  const plays: WorkbookImportReport['loaded'][number]['plays'] = []
  let expectedActiveWind: Wind = 'East'
  let previousEndedAt = startedAt

  for (let offset = 0; offset < rows.length; offset += WINDS.length) {
    const playRows = rows.slice(offset, offset + WINDS.length)
    const first = playRows[0]
    if (!first) throw new Error('A workbook play has no rows.')
    const index = integerCell(
      rowValue(first, 1),
      'Runden',
      first.number,
      roundHeaders[0],
      1n,
    )
    if (index !== BigInt(plays.length + 1)) {
      invalid(
        'Play numbers must be contiguous, start at 1, and appear in order.',
        'Runden',
        first.number,
        roundHeaders[0],
      )
    }
    const activeWind = windCell(
      rowValue(first, 2),
      'Runden',
      first.number,
      roundHeaders[1],
    )
    const winner = windCell(
      rowValue(first, 3),
      'Runden',
      first.number,
      roundHeaders[2],
    )
    if (activeWind !== expectedActiveWind) {
      invalid(
        `Expected active wind ${germanWinds[expectedActiveWind]} based on prior progression.`,
        'Runden',
        first.number,
        roundHeaders[1],
      )
    }

    const namesInPlay = new Set<string>()
    const calculated = new Map<Wind, bigint>()
    const playRowsByWind = new Map<
      Wind,
      {
        readonly row: ExcelJS.Row
        readonly name: string
        readonly grossPoints: bigint
        readonly doublings: bigint
        readonly calculatedPoints: bigint
        readonly delta: bigint
        readonly total: bigint
        readonly rank: number
        readonly startedAt: string | null
        readonly endedAt: string | null
      }
    >()

    for (const row of playRows) {
      const rowIndex = integerCell(
        rowValue(row, 1),
        'Runden',
        row.number,
        roundHeaders[0],
        1n,
      )
      if (rowIndex !== index) {
        invalid(
          'All four rows for a play must have the same play number.',
          'Runden',
          row.number,
          roundHeaders[0],
        )
      }
      const rowActiveWind = windCell(
        rowValue(row, 2),
        'Runden',
        row.number,
        roundHeaders[1],
      )
      const rowWinner = windCell(
        rowValue(row, 3),
        'Runden',
        row.number,
        roundHeaders[2],
      )
      if (rowActiveWind !== activeWind || rowWinner !== winner) {
        invalid(
          'Active wind and winner must be identical across all four play rows.',
          'Runden',
          row.number,
          rowActiveWind !== activeWind ? roundHeaders[1] : roundHeaders[2],
        )
      }
      const name = textCell(
        rowValue(row, 4),
        'Runden',
        row.number,
        roundHeaders[3],
      )
      if (name === null) throw new Error('Player name unexpectedly blank.')
      const wind = windCell(
        rowValue(row, 5),
        'Runden',
        row.number,
        roundHeaders[4],
      )
      if (playRowsByWind.has(wind)) {
        invalid(
          'Each play must contain exactly one row for every wind.',
          'Runden',
          row.number,
          roundHeaders[4],
        )
      }
      const normalizedName = name.toLocaleLowerCase('de-DE')
      if (namesInPlay.has(normalizedName)) {
        invalid(
          'Player names must be distinct within a session.',
          'Runden',
          row.number,
          roundHeaders[3],
        )
      }
      namesInPlay.add(normalizedName)
      const knownName = playersByWind.get(wind)
      if (knownName !== undefined && knownName !== name) {
        invalid(
          `Player name for ${germanWinds[wind]} must remain "${knownName}" in every play.`,
          'Runden',
          row.number,
          roundHeaders[3],
        )
      }
      playersByWind.set(wind, name)

      const grossPoints = integerCell(
        rowValue(row, 6),
        'Runden',
        row.number,
        roundHeaders[5],
        0n,
      )
      const doublings = integerCell(
        rowValue(row, 7),
        'Runden',
        row.number,
        roundHeaders[6],
        0n,
      )
      const calculatedPoints = integerCell(
        rowValue(row, 8),
        'Runden',
        row.number,
        roundHeaders[7],
        0n,
      )
      const delta = integerCell(
        rowValue(row, 9),
        'Runden',
        row.number,
        roundHeaders[8],
      )
      const total = integerCell(
        rowValue(row, 10),
        'Runden',
        row.number,
        roundHeaders[9],
      )
      const rank = Number(
        integerCell(
          rowValue(row, 11),
          'Runden',
          row.number,
          roundHeaders[10],
          1n,
        ),
      )
      if (rank > WINDS.length) {
        invalid(
          'Rank must be between 1 and 4.',
          'Runden',
          row.number,
          roundHeaders[10],
        )
      }
      const expectedCalculated = calculateHistoricalPoints(
        grossPoints,
        doublings,
        'Runden',
        row.number,
      )
      if (calculatedPoints !== expectedCalculated) {
        invalid(
          'Saved calculated points do not match base points and doublings.',
          'Runden',
          row.number,
          roundHeaders[7],
        )
      }
      calculated.set(wind, calculatedPoints)

      const playStartedAt =
        roundColumnCount === 13
          ? validTimestamp(
              rowValue(row, 12),
              'Runden',
              row.number,
              playTimeHeaders[0],
              true,
            )
          : null
      const playEndedAt =
        roundColumnCount === 13
          ? validTimestamp(
              rowValue(row, 13),
              'Runden',
              row.number,
              playTimeHeaders[1],
              true,
            )
          : null
      if ((playStartedAt === null) !== (playEndedAt === null)) {
        invalid(
          'Play start and end timestamps must either both be present or both be blank.',
          'Runden',
          row.number,
          playTimeHeaders[0],
        )
      }
      if (
        playStartedAt &&
        playEndedAt &&
        timestampMilliseconds(playEndedAt) <
          timestampMilliseconds(playStartedAt)
      ) {
        invalid(
          'Play end precedes play start.',
          'Runden',
          row.number,
          playTimeHeaders[1],
        )
      }
      playRowsByWind.set(wind, {
        row,
        name,
        grossPoints,
        doublings,
        calculatedPoints,
        delta,
        total,
        rank,
        startedAt: playStartedAt,
        endedAt: playEndedAt,
      })
    }

    if (playRowsByWind.size !== WINDS.length) {
      invalid(
        'Each play must contain exactly one row for every wind.',
        'Runden',
        first.number,
      )
    }
    const expectedDeltas = calculateDeltas(calculated, activeWind, winner)
    const nextTotals = new Map<Wind, bigint>()
    for (const wind of WINDS) {
      const saved = playRowsByWind.get(wind)
      if (!saved) throw new Error('A workbook play is missing a player row.')
      const expectedDelta = expectedDeltas.get(wind)
      const previous = previousTotals.get(wind)
      if (expectedDelta === undefined || previous === undefined) {
        throw new Error('A workbook play is missing score data.')
      }
      if (saved.delta !== expectedDelta) {
        invalid(
          'Saved point change does not match the settlement rules.',
          'Runden',
          saved.row.number,
          roundHeaders[8],
        )
      }
      const expectedTotal = previous + expectedDelta
      if (saved.total !== expectedTotal) {
        invalid(
          'Saved running total does not match prior total plus point change.',
          'Runden',
          saved.row.number,
          roundHeaders[9],
        )
      }
      nextTotals.set(wind, expectedTotal)
    }
    const expectedRanks = ranksFor(nextTotals)
    for (const wind of WINDS) {
      const saved = playRowsByWind.get(wind)
      if (!saved) throw new Error('A workbook play is missing a player row.')
      if (saved.rank !== expectedRanks.get(wind)) {
        invalid(
          'Saved rank does not match the saved running totals.',
          'Runden',
          saved.row.number,
          roundHeaders[10],
        )
      }
    }

    const startedTimes = WINDS.map(
      (wind) => playRowsByWind.get(wind)?.startedAt ?? null,
    )
    const endedTimes = WINDS.map(
      (wind) => playRowsByWind.get(wind)?.endedAt ?? null,
    )
    if (
      startedTimes.some((value) => value !== startedTimes[0]) ||
      endedTimes.some((value) => value !== endedTimes[0])
    ) {
      invalid(
        'Play timestamps must be repeated identically across its four rows.',
        'Runden',
        first.number,
        roundTimeHeadersLabel(),
      )
    }
    const playStartedAt = startedTimes[0] ?? null
    const playEndedAt = endedTimes[0] ?? null
    if (playStartedAt && playEndedAt) {
      if (
        previousEndedAt &&
        timestampMilliseconds(playStartedAt) <
          timestampMilliseconds(previousEndedAt)
      ) {
        invalid(
          'Play start precedes the prior confirmed event.',
          'Runden',
          first.number,
          playTimeHeaders[0],
        )
      }
      if (
        startedAt &&
        timestampMilliseconds(playStartedAt) < timestampMilliseconds(startedAt)
      ) {
        invalid(
          'Play start precedes the session start.',
          'Runden',
          first.number,
          playTimeHeaders[0],
        )
      }
      if (
        endedAt &&
        timestampMilliseconds(playEndedAt) > timestampMilliseconds(endedAt)
      ) {
        invalid(
          'Play end follows the session end.',
          'Runden',
          first.number,
          playTimeHeaders[1],
        )
      }
      previousEndedAt = playEndedAt
    }

    const playData = WINDS.map((wind) => {
      const saved = playRowsByWind.get(wind)
      if (!saved) throw new Error('A workbook play is missing a player row.')
      return {
        wind,
        name: saved.name,
        grossPoints: saved.grossPoints.toString(),
        doublings: saved.doublings.toString(),
        calculatedPoints: saved.calculatedPoints.toString(),
        delta: saved.delta.toString(),
        total: saved.total.toString(),
        rank: saved.rank,
        startedAt: saved.startedAt,
        endedAt: saved.endedAt,
      }
    }) as unknown as WorkbookImportReport['loaded'][number]['plays'][number]['rows']

    plays.push({
      index: plays.length + 1,
      activeWind,
      winner,
      rows: playData,
    })
    for (const [wind, total] of nextTotals) previousTotals.set(wind, total)
    const activeWindIndex = WINDS.indexOf(activeWind)
    expectedActiveWind =
      activeWindIndex === WINDS.length - 1
        ? (WINDS[WINDS.length - 1] ?? 'North')
        : winner === activeWind
          ? activeWind
          : (WINDS[activeWindIndex + 1] ?? 'North')
    if (
      activeWindIndex === WINDS.length - 1 &&
      winner === activeWind &&
      offset + 4 < rows.length
    ) {
      invalid(
        'No plays may follow a winning North play.',
        'Runden',
        first.number,
        roundHeaders[2],
      )
    }
  }

  const lastPlay = plays.at(-1)
  if (!lastPlay) throw new Error('Workbook contains no valid plays.')
  if (lastPlay.activeWind !== 'North' || lastPlay.winner === 'North') {
    invalid(
      'A recording must end after a non-winning North play.',
      'Runden',
      rows.at(-4)?.number ?? null,
      roundHeaders[1],
    )
  }

  const standingsRows = nonEmptyRows(standings, standingsHeaders.length)
  if (standingsRows.length !== WINDS.length) {
    invalid('Endstand must contain exactly four player rows.', 'Endstand')
  }
  const savedStandings = new Map<
    Wind,
    { readonly name: string; readonly total: bigint; readonly rank: number }
  >()
  let previousRank = 0
  for (const row of standingsRows) {
    const wind = windCell(
      rowValue(row, 1),
      'Endstand',
      row.number,
      standingsHeaders[0],
    )
    if (savedStandings.has(wind)) {
      invalid(
        'Endstand must contain each wind exactly once.',
        'Endstand',
        row.number,
        standingsHeaders[0],
      )
    }
    const name = textCell(
      rowValue(row, 2),
      'Endstand',
      row.number,
      standingsHeaders[1],
    )
    if (name === null)
      throw new Error('Standings player name unexpectedly blank.')
    const total = integerCell(
      rowValue(row, 3),
      'Endstand',
      row.number,
      standingsHeaders[2],
    )
    const rank = Number(
      integerCell(
        rowValue(row, 4),
        'Endstand',
        row.number,
        standingsHeaders[3],
        1n,
      ),
    )
    if (rank > WINDS.length || rank < previousRank) {
      invalid(
        'Standings must be sorted by rank from 1 through 4.',
        'Endstand',
        row.number,
        standingsHeaders[3],
      )
    }
    previousRank = rank
    const playerName = playersByWind.get(wind)
    const finalRow = lastPlay.rows[WINDS.indexOf(wind)]
    if (
      playerName !== name ||
      finalRow?.total !== total.toString() ||
      finalRow.rank !== rank
    ) {
      invalid(
        'Endstand must agree with the final Runden rows.',
        'Endstand',
        row.number,
        standingsHeaders[2],
      )
    }
    savedStandings.set(wind, { name, total, rank })
  }

  const players = WINDS.map((wind) => {
    const name = playersByWind.get(wind)
    const standing = savedStandings.get(wind)
    if (!name || !standing)
      throw new Error('Workbook player identity is missing.')
    return { wind, name, total: standing.total.toString(), rank: standing.rank }
  }) as unknown as WorkbookImportReport['loaded'][number]['players']
  const finalStandings = standingsRows.map((row) => {
    const wind = windCell(
      rowValue(row, 1),
      'Endstand',
      row.number,
      standingsHeaders[0],
    )
    const standing = savedStandings.get(wind)
    if (!standing) throw new Error('Workbook final standing is missing.')
    return {
      wind,
      name: standing.name,
      total: standing.total.toString(),
      rank: standing.rank,
    }
  }) as unknown as WorkbookImportReport['loaded'][number]['standings']

  return {
    fileName,
    metadata: { startedAt, endedAt, durationSeconds, durationFormatted },
    players,
    plays,
    standings: finalStandings,
  }
}

function roundTimeHeadersLabel(): string {
  return 'Spielstart/Spielende'
}

export async function importWorkbookFolder(
  folder: string,
  onProgress?: (message: string) => void,
): Promise<WorkbookImportReport> {
  const names = (await readdir(folder, { withFileTypes: true }))
    .filter((entry) => entry.isFile() && /\.xls.*$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
  const report: WorkbookImportReport = {
    loaded: [],
    rejected: [],
    unsupported: [],
  }

  for (const [index, fileName] of names.entries()) {
    onProgress?.(`Validating ${fileName} (${index + 1}/${names.length}).`)
    if (/^~\$/i.test(fileName) || extname(fileName).toLowerCase() !== '.xlsx') {
      report.unsupported.push({
        fileName,
        sheet: null,
        row: null,
        field: null,
        message: /^~\$/i.test(fileName)
          ? 'Excel lock files are not recordings.'
          : 'Only OOXML .xlsx recordings are supported.',
        nextAction: 'Close the workbook or convert the recording to .xlsx.',
      })
      continue
    }
    try {
      report.loaded.push(
        await parseWorkbook(fileName, resolve(folder, fileName)),
      )
    } catch (error) {
      report.rejected.push(workbookIssue(fileName, error))
    }
  }
  return report
}

function exactExcelInteger(
  value: string | number | bigint,
  field: string,
): number {
  let integer: bigint
  try {
    integer = BigInt(value)
  } catch {
    throw new Error(`${field} is not an integer.`)
  }
  if (integer > maxExcelInteger || integer < -maxExcelInteger) {
    throw new Error(`${field} exceeds Excel's exact integer range.`)
  }
  return Number(integer)
}

function formatDuration(seconds: number): string {
  const hours = Math.floor(seconds / 3600)
  const minutes = Math.floor((seconds % 3600) / 60)
  const remainder = seconds % 60
  return `${hours}h ${minutes}m ${remainder}s`
}

function timestampDuration(startedAt: string, endedAt: string): number {
  const duration = Math.floor(
    (timestampMilliseconds(endedAt) - timestampMilliseconds(startedAt)) / 1000,
  )
  if (duration < 0) throw new Error('Session end precedes session start.')
  return duration
}

function addHeaderRow(
  worksheet: ExcelJS.Worksheet,
  headers: readonly string[],
): void {
  worksheet.addRow([...headers])
}

function workbookFromSession(
  session: CompletedSessionExport,
): ExcelJS.Workbook {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'MyJongg'

  const info = workbook.addWorksheet('Spielinfo')
  addHeaderRow(info, infoHeaders)
  const duration = timestampDuration(session.startedAt, session.endedAt)
  info.addRow([
    session.startedAt,
    session.endedAt,
    duration,
    formatDuration(duration),
  ])

  const rounds = workbook.addWorksheet('Runden')
  addHeaderRow(rounds, [...roundHeaders, ...playTimeHeaders])
  for (const play of session.plays) {
    if (play.endedAt === undefined) {
      throw new Error(`Play ${play.index} has no confirmation timestamp.`)
    }
    for (const wind of WINDS) {
      const player = session.players.find(
        (candidate) => candidate.wind === wind,
      )
      const score = play.scores.find((candidate) => candidate.wind === wind)
      const windIndex = WINDS.indexOf(wind)
      const total = play.totals[windIndex]
      const rank = play.ranks[windIndex]
      if (!player || !score || total === undefined || rank === undefined) {
        throw new Error(`Play ${play.index} is missing ${wind} score data.`)
      }
      rounds.addRow([
        play.index,
        germanWinds[play.activeWind],
        germanWinds[play.winner],
        player.name,
        germanWinds[wind],
        exactExcelInteger(score.grossPoints, 'Basispunkte'),
        exactExcelInteger(score.doublings, 'Verdopplungen'),
        exactExcelInteger(score.calculatedPoints, 'Rundenpunkte'),
        exactExcelInteger(score.delta, 'Punkteänderung'),
        exactExcelInteger(total, 'Laufende Summe'),
        rank,
        play.startedAt,
        play.endedAt,
      ])
    }
  }

  const standings = workbook.addWorksheet('Endstand')
  addHeaderRow(standings, standingsHeaders)
  const finalPlay = session.plays.at(-1)
  if (!finalPlay) throw new Error('A completed session must contain a play.')
  const finalRows = WINDS.map((wind, index) => {
    const player = session.players.find((candidate) => candidate.wind === wind)
    const total = finalPlay.totals[index]
    const rank = finalPlay.ranks[index]
    if (!player || total === undefined || rank === undefined) {
      throw new Error(`Final standings are missing ${wind}.`)
    }
    return {
      wind,
      player,
      total,
      rank,
    }
  }).sort((left, right) => left.rank - right.rank)
  for (const standing of finalRows) {
    standings.addRow([
      germanWinds[standing.wind],
      standing.player.name,
      exactExcelInteger(standing.total, 'Laufende Summe'),
      standing.rank,
    ])
  }
  return workbook
}

export function normalizeWorkbookFileName(fileName: string): string {
  if (
    fileName.length === 0 ||
    fileName.trim().length === 0 ||
    fileName !== basename(fileName) ||
    fileName.includes('/') ||
    fileName.includes('\\') ||
    isAbsolute(fileName) ||
    fileName === '.' ||
    fileName === '..'
  ) {
    throw new Error('Enter a filename without a folder path.')
  }
  const name = /\.xlsx$/i.test(fileName) ? fileName : `${fileName}.xlsx`
  if (name.length <= '.xlsx'.length) {
    throw new Error('Enter a filename before the .xlsx extension.')
  }
  return name
}

export async function exportCompletedSession(
  folder: string,
  fileName: string,
  session: CompletedSessionExport,
): Promise<WorkbookExportResult> {
  const name = normalizeWorkbookFileName(fileName)
  const destination = resolve(folder, name)
  if (dirname(destination) !== resolve(folder)) {
    throw new Error(
      'The filename must stay inside the selected recording folder.',
    )
  }
  const directory = await stat(folder)
  if (!directory.isDirectory()) {
    throw new Error(`Recording path is not a folder: ${folder}`)
  }
  const workbook = workbookFromSession(session)
  const contents = Buffer.from(await workbook.xlsx.writeBuffer())
  const temporary = resolve(folder, `.${name}.${randomUUID()}.tmp`)
  let temporaryCreated = false
  try {
    const handle = await open(temporary, 'wx')
    temporaryCreated = true
    try {
      await handle.writeFile(contents)
      await handle.sync()
    } finally {
      await handle.close()
    }
    await link(temporary, destination)
    try {
      await unlink(temporary)
      temporaryCreated = false
      return { path: destination, warning: null }
    } catch (error) {
      return {
        path: destination,
        warning: `Workbook was saved, but its owned temporary file could not be removed: ${temporary}. ${error instanceof Error ? error.message : 'Unknown cleanup error.'}`,
      }
    }
  } catch (error) {
    if (temporaryCreated) {
      try {
        await unlink(temporary)
      } catch (cleanupError) {
        throw new Error(
          `${error instanceof Error ? error.message : 'Workbook publication failed.'} Temporary file cleanup also failed: ${cleanupError instanceof Error ? cleanupError.message : 'unknown error'}.`,
          { cause: cleanupError },
        )
      }
    }
    throw error
  }
}
