import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import ExcelJS from 'exceljs'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  confirmPlay,
  createEmptySession,
  startSession,
  submitPlay,
  type CompletedSession,
  type SessionState,
} from '../../../src/domain/session'
import { WINDS } from '../../../src/domain/scoring'
import { toDecimalDto } from '../../../src/shared/desktop-api'
import {
  exportCompletedSession,
  importWorkbookFolder,
  normalizeWorkbookFileName,
} from '../../../src/main/services/excel-workbooks'
import { syntheticWorkbook } from '../../fixtures/excel-workbooks'

function completedSession(): CompletedSession {
  let state: SessionState = startSession(
    createEmptySession('/recordings'),
    ['Änne', 'Bärbel', 'Cem', 'Dörte'],
    [],
    '2025-01-01T10:00:00.000Z',
  )
  const winners = ['South', 'West', 'North', 'East'] as const
  for (let index = 0; index < winners.length; index += 1) {
    const activeWind = state.activeWind
    const winner = winners[index]
    if (!winner) throw new Error('Missing fixture winner.')
    const startedAt = `2025-01-01T10:00:0${index + 1}.000Z`
    const endedAt = `2025-01-01T10:00:0${index + 1}.500Z`
    state = submitPlay(
      state,
      WINDS.map((wind) => ({
        wind,
        grossPoints: '0',
        doublings: '0',
      })),
      winner,
      startedAt,
    )
    state = confirmPlay(state, endedAt)
    if (state.status === 'completed') break
    if (state.activeWind !== activeWind && state.status !== 'playing') {
      throw new Error('Fixture session did not return to play.')
    }
  }
  if (state.status !== 'completed') {
    throw new Error('Fixture session did not complete.')
  }
  return state
}

describe('Excel workbook compatibility', () => {
  let folder: string

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'myjongg-excel-'))
  })

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true })
  })

  it('imports synthetic historical 11-column files by named sheet with no timing fabrication', async () => {
    const fixture = await syntheticWorkbook(11, true)
    await writeFile(join(folder, 'historical.xlsx'), fixture)

    const report = await importWorkbookFolder(folder)

    expect(report.rejected).toEqual([])
    expect(report.unsupported).toEqual([])
    expect(report.loaded).toHaveLength(1)
    expect(report.loaded[0]?.players.map(({ name }) => name)).toEqual([
      'Änne',
      'Bärbel',
      'Cem',
      'Dörte',
    ])
    expect(report.loaded[0]?.plays).toHaveLength(4)
    expect(report.loaded[0]?.plays[0]?.rows[0]?.startedAt).toBeNull()
    expect(report.loaded[0]?.metadata.startedAt).toBe(
      '2025-01-01T10:00:00.000Z',
    )
  })

  it('imports current 13-column files and preserves per-play timing provenance', async () => {
    await writeFile(join(folder, 'current.xlsx'), await syntheticWorkbook(13))

    const report = await importWorkbookFolder(folder)
    const play = report.loaded[0]?.plays[0]

    expect(report.rejected).toEqual([])
    expect(play?.rows[0]?.startedAt).toBe('2025-01-01T10:00:01.000Z')
    expect(play?.rows[0]?.endedAt).toBe('2025-01-01T10:00:01.500Z')
    expect(play?.rows[3]?.name).toBe('Dörte')
  })

  it('reports malformed files, missing sheets, and invalid timestamps beside valid input', async () => {
    await writeFile(join(folder, 'valid.xlsx'), await syntheticWorkbook(11))
    await writeFile(join(folder, 'malformed.xlsx'), 'not an OOXML workbook')

    const missingSheetSource = join(folder, 'missing-sheet-source.bin')
    await writeFile(missingSheetSource, await syntheticWorkbook(13))
    const missingSheetWorkbook = new ExcelJS.Workbook()
    await missingSheetWorkbook.xlsx.readFile(missingSheetSource)
    const standings = missingSheetWorkbook.getWorksheet('Endstand')
    if (!standings) throw new Error('Fixture Endstand sheet is missing.')
    standings.name = 'Results'
    await writeFile(
      join(folder, 'missing-sheet.xlsx'),
      Buffer.from(await missingSheetWorkbook.xlsx.writeBuffer()),
    )

    const invalidTimeSource = join(folder, 'invalid-time-source.bin')
    await writeFile(invalidTimeSource, await syntheticWorkbook(13))
    const invalidTimeWorkbook = new ExcelJS.Workbook()
    await invalidTimeWorkbook.xlsx.readFile(invalidTimeSource)
    const info = invalidTimeWorkbook.getWorksheet('Spielinfo')
    if (!info) throw new Error('Fixture Spielinfo sheet is missing.')
    info.getRow(2).getCell(1).value = '2025-02-30T10:00:00Z'
    await writeFile(
      join(folder, 'invalid-time.xlsx'),
      Buffer.from(await invalidTimeWorkbook.xlsx.writeBuffer()),
    )

    const report = await importWorkbookFolder(folder)

    expect(report.loaded.map(({ fileName }) => fileName)).toEqual([
      'valid.xlsx',
    ])
    expect(report.rejected.map(({ fileName }) => fileName)).toEqual([
      'invalid-time.xlsx',
      'malformed.xlsx',
      'missing-sheet.xlsx',
    ])
    expect(report.rejected).toEqual(
      expect.arrayContaining([
        expect.objectContaining({
          fileName: 'invalid-time.xlsx',
          sheet: 'Spielinfo',
          row: 2,
          field: 'Spielstart',
          message: expect.stringMatching(/date or time/),
          nextAction: expect.any(String),
        }),
        expect.objectContaining({
          fileName: 'missing-sheet.xlsx',
          message: expect.stringContaining('exact named sheets'),
          nextAction: expect.any(String),
        }),
      ]),
    )
    expect(
      report.rejected.find(({ fileName }) => fileName === 'malformed.xlsx'),
    ).toMatchObject({
      sheet: null,
      row: null,
      field: null,
      nextAction: expect.stringContaining('.xlsx'),
    })
  })

  it('distinguishes an empty folder from a folder containing invalid candidates', async () => {
    await expect(importWorkbookFolder(folder)).resolves.toEqual({
      loaded: [],
      rejected: [],
      unsupported: [],
    })

    await writeFile(join(folder, 'broken.xlsx'), 'not an OOXML workbook')
    await expect(importWorkbookFolder(folder)).resolves.toMatchObject({
      loaded: [],
      rejected: [{ fileName: 'broken.xlsx' }],
      unsupported: [],
    })
  })

  it('rejects a contradictory file as a whole and leaves its bytes unchanged', async () => {
    const fixture = await syntheticWorkbook(13)
    const filePath = join(folder, 'contradictory.xlsx')
    await writeFile(filePath, fixture)
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(filePath)
    const rounds = workbook.getWorksheet('Runden')
    if (!rounds) throw new Error('Fixture Runden sheet is missing.')
    rounds.getRow(2).getCell(9).value = 1
    const invalidFixture = Buffer.from(await workbook.xlsx.writeBuffer())
    await writeFile(filePath, invalidFixture)
    await writeFile(join(folder, 'valid.xlsx'), await syntheticWorkbook(11))
    await writeFile(join(folder, 'legacy.xls'), 'unsupported')
    await writeFile(join(folder, '~$open.xlsx'), 'locked')
    const before = await readFile(filePath)

    const report = await importWorkbookFolder(folder)

    expect(report.loaded.map(({ fileName }) => fileName)).toEqual([
      'valid.xlsx',
    ])
    expect(report.rejected).toHaveLength(1)
    expect(report.rejected[0]).toMatchObject({
      fileName: 'contradictory.xlsx',
      sheet: 'Runden',
      row: 2,
      field: 'Punkteänderung',
    })
    expect(report.unsupported.map(({ fileName }) => fileName)).toEqual([
      'legacy.xls',
      '~$open.xlsx',
    ])
    expect(await readFile(filePath)).toEqual(before)
  })

  it('exports canonical 13-column workbooks, roundtrips exact records, and never overwrites', async () => {
    const session = completedSession()
    const result = await exportCompletedSession(
      folder,
      'session',
      toDecimalDto(session),
    )
    expect(result.warning).toBeNull()
    const path = result.path
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(path)
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      'Spielinfo',
      'Runden',
      'Endstand',
    ])
    expect(workbook.getWorksheet('Runden')?.getRow(1).values).toEqual([
      undefined,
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
      'Spielstart',
      'Spielende',
    ])

    const report = await importWorkbookFolder(folder)
    const imported = report.loaded[0]
    expect(report.rejected).toEqual([])
    expect(imported?.metadata).toEqual({
      startedAt: session.startedAt,
      endedAt: session.endedAt,
      durationSeconds: 4,
      durationFormatted: '0h 0m 4s',
    })
    expect(imported?.players).toEqual(
      session.players.map((player, index) => {
        const finalPlay = session.plays.at(-1)
        const rank = finalPlay?.ranks[index]
        if (rank === undefined) throw new Error('Missing fixture final rank.')
        return {
          wind: player.wind,
          name: player.name,
          total: player.total.toString(),
          rank,
        }
      }),
    )
    expect(imported?.plays).toEqual(
      session.plays.map((play) => ({
        index: play.index,
        activeWind: play.activeWind,
        winner: play.winner,
        rows: WINDS.map((wind, index) => {
          const player = session.players[index]
          const score = play.scores[index]
          const total = play.totals[index]
          const rank = play.ranks[index]
          if (!player || !score || total === undefined || rank === undefined) {
            throw new Error('Incomplete fixture play record.')
          }
          return {
            wind,
            name: player.name,
            grossPoints: score.grossPoints.toString(),
            doublings: score.doublings.toString(),
            calculatedPoints: score.calculatedPoints.toString(),
            delta: score.delta.toString(),
            total: total.toString(),
            rank,
            startedAt: play.startedAt,
            endedAt: play.endedAt ?? null,
          }
        }),
      })),
    )
    expect(imported?.standings).toEqual(
      session.players
        .map((player, index) => {
          const finalPlay = session.plays.at(-1)
          const total = finalPlay?.totals[index]
          const rank = finalPlay?.ranks[index]
          if (total === undefined || rank === undefined) {
            throw new Error('Missing fixture final standing.')
          }
          return {
            wind: player.wind,
            name: player.name,
            total: total.toString(),
            rank,
          }
        })
        .sort((left, right) => left.rank - right.rank),
    )

    const original = await readFile(path)
    await expect(
      exportCompletedSession(folder, 'session.xlsx', toDecimalDto(session)),
    ).rejects.toThrow()
    expect(await readFile(path)).toEqual(original)
  })

  it('exports offset-aware session duration and formatted hours, minutes, and seconds', async () => {
    const session = completedSession()
    const result = await exportCompletedSession(
      folder,
      'long-session',
      toDecimalDto({
        ...session,
        startedAt: '2026-01-01T12:00:00+01:00',
        endedAt: '2026-01-01T13:01:01+01:00',
      }),
    )
    const workbook = new ExcelJS.Workbook()
    await workbook.xlsx.readFile(result.path)
    expect(workbook.getWorksheet('Spielinfo')?.getRow(2).values).toEqual([
      undefined,
      '2026-01-01T12:00:00+01:00',
      '2026-01-01T13:01:01+01:00',
      3661,
      '1h 1m 1s',
    ])
  })

  it('normalizes a single extension and rejects paths outside the selected folder', () => {
    expect(normalizeWorkbookFileName('aufzeichnung')).toBe('aufzeichnung.xlsx')
    expect(normalizeWorkbookFileName('aufzeichnung.XLSX')).toBe(
      'aufzeichnung.XLSX',
    )
    expect(() => normalizeWorkbookFileName('../outside')).toThrow(/folder path/)
    expect(() => normalizeWorkbookFileName('')).toThrow(/filename/)
  })
})
