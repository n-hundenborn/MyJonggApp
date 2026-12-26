import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { PreferencesStore } from '../../../src/main/services/preferences'
import { DesktopServiceError } from '../../../src/main/services/errors'

describe('versioned preferences', () => {
  let root: string
  let store: PreferencesStore

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'myjongg-preferences-'))
    store = new PreferencesStore(root)
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('uses defaults only when no preference file exists', async () => {
    await expect(store.load()).resolves.toEqual({
      version: 1,
      selectedFolder: null,
      recentNames: [],
    })
  })

  it('writes atomically and reads the selected folder back', async () => {
    await store.save({ version: 1, selectedFolder: '/recordings' })
    await expect(store.load()).resolves.toEqual({
      version: 1,
      selectedFolder: '/recordings',
      recentNames: [],
    })
    expect(await readdir(root)).toEqual(['preferences.json'])
    expect(await readFile(store.filePath, 'utf8')).toContain('"version": 1')
  })

  it('keeps exact names, updates case-insensitive matches, and clears history', async () => {
    await store.save({ version: 1, selectedFolder: '/recordings' })
    await store.recordRecentNames(
      ['Anna', 'Ben'],
      new Date('2026-01-01T10:00:00Z'),
    )
    await store.recordRecentNames(
      ['ANNA', 'Chris'],
      new Date('2026-01-02T10:00:00Z'),
    )

    await expect(store.load()).resolves.toMatchObject({
      selectedFolder: '/recordings',
      recentNames: [
        { name: 'ANNA', lastUsed: '2026-01-02T10:00:00.000Z' },
        { name: 'Chris', lastUsed: '2026-01-02T10:00:00.000Z' },
        { name: 'Ben', lastUsed: '2026-01-01T10:00:00.000Z' },
      ],
    })

    await store.clearRecentNames()
    await expect(store.load()).resolves.toMatchObject({
      selectedFolder: '/recordings',
      recentNames: [],
    })
  })

  it('reports corrupted or unsupported settings instead of defaulting', async () => {
    await writeFile(store.filePath, '{"version":9,"selectedFolder":null}')
    await expect(store.load()).rejects.toMatchObject<
      Partial<DesktopServiceError>
    >({ code: 'CORRUPT_PREFERENCES' })

    await writeFile(store.filePath, '{')
    await expect(store.load()).rejects.toMatchObject<
      Partial<DesktopServiceError>
    >({ code: 'CORRUPT_PREFERENCES' })
  })
})
