import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { findWorkbookCandidateNames } from '../../../src/main/services/workbook-candidates'

describe('workbook candidate discovery', () => {
  let folder: string

  beforeEach(async () => {
    folder = await mkdtemp(join(tmpdir(), 'myjongg-workbooks-'))
  })

  afterEach(async () => {
    await rm(folder, { recursive: true, force: true })
  })

  it('finds direct Excel candidates without recursing and keeps lock files visible', async () => {
    await writeFile(join(folder, 'session.xlsx'), '')
    await writeFile(join(folder, 'legacy.xls'), '')
    await writeFile(join(folder, 'LOCKED.XLSX'), '')
    await writeFile(join(folder, 'notes.txt'), '')
    await writeFile(join(folder, '~$session.xlsx'), '')
    await mkdir(join(folder, 'nested'))
    await writeFile(join(folder, 'nested', 'hidden.xlsx'), '')

    expect(await findWorkbookCandidateNames(folder)).toEqual([
      'LOCKED.XLSX',
      'legacy.xls',
      'session.xlsx',
      '~$session.xlsx',
    ])
  })
})
