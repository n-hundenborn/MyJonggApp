import ExcelJS from 'exceljs'

const winds = ['Osten', 'Süden', 'Westen', 'Norden'] as const
const headers11 = [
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
const playTimes = ['Spielstart', 'Spielende'] as const

export async function syntheticWorkbook(
  columns: 11 | 13,
  reorderSheets = false,
): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook()
  const sheetOrder = reorderSheets
    ? ['Runden', 'Endstand', 'Spielinfo']
    : ['Spielinfo', 'Runden', 'Endstand']
  const worksheets = new Map(
    sheetOrder.map((name) => [name, workbook.addWorksheet(name)]),
  )
  const info = worksheets.get('Spielinfo')
  const rounds = worksheets.get('Runden')
  const standings = worksheets.get('Endstand')
  if (!info || !rounds || !standings) {
    throw new Error('Could not create synthetic workbook sheets.')
  }
  info.addRow([
    'Spielstart',
    'Spielende',
    'Dauer (Sekunden)',
    'Dauer (formatiert)',
  ])
  info.addRow([
    '2025-01-01T10:00:00.000Z',
    '2025-01-01T10:00:04.500Z',
    4,
    '0h 0m 4s',
  ])

  rounds.addRow(columns === 11 ? [...headers11] : [...headers11, ...playTimes])
  const players = ['Änne', 'Bärbel', 'Cem', 'Dörte']
  const roundWinners = ['Süden', 'Westen', 'Norden', 'Osten']
  for (let round = 0; round < 4; round += 1) {
    const activeWind = winds[round]
    const winner = roundWinners[round]
    if (!activeWind || !winner) throw new Error('Invalid synthetic play setup.')
    for (let windIndex = 0; windIndex < winds.length; windIndex += 1) {
      const wind = winds[windIndex]
      const player = players[windIndex]
      if (!wind || !player) throw new Error('Invalid synthetic player setup.')
      const timestamp = new Date(Date.UTC(2025, 0, 1, 10, 0, round + 1))
      const endTimestamp = new Date(timestamp.getTime() + 500)
      const values: (string | number)[] = [
        round + 1,
        activeWind,
        winner,
        player,
        wind,
        0,
        0,
        0,
        0,
        0,
        1,
      ]
      if (columns === 13) {
        values.push(timestamp.toISOString(), endTimestamp.toISOString())
      }
      rounds.addRow(values)
    }
  }

  standings.addRow(['Wind', 'Spieler', 'Laufende Summe', 'Rang'])
  for (let index = 0; index < winds.length; index += 1) {
    const wind = winds[index]
    const player = players[index]
    if (!wind || !player) throw new Error('Invalid synthetic standings setup.')
    standings.addRow([wind, player, 0, 1])
  }

  const data = await workbook.xlsx.writeBuffer()
  return Buffer.from(data)
}
