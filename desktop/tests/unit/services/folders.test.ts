import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import {
  ensureDefaultRecordingFolder,
  validateSelectedFolder,
} from '../../../src/main/services/folders'
import { DesktopServiceError } from '../../../src/main/services/errors'

describe('recording folders', () => {
  let root: string

  beforeEach(async () => {
    root = await mkdtemp(join(tmpdir(), 'myjongg-folders-'))
  })

  afterEach(async () => {
    await rm(root, { recursive: true, force: true })
  })

  it('creates the default under Documents and verifies its write access', async () => {
    const folder = await ensureDefaultRecordingFolder(root)
    expect(folder).toBe(join(root, 'MyJongg'))
    await writeFile(join(folder, 'probe'), 'writable')
  })

  it('rejects a file path instead of accepting it as a recording folder', async () => {
    const file = join(root, 'not-a-folder')
    await writeFile(file, 'x')
    await expect(validateSelectedFolder(file)).rejects.toMatchObject<
      Partial<DesktopServiceError>
    >({ code: 'INVALID_INPUT' })
  })

  it('reports an unavailable selected folder without inventing a replacement', async () => {
    const missing = join(root, 'missing')
    await mkdir(join(root, 'other'))
    await expect(validateSelectedFolder(missing)).rejects.toMatchObject<
      Partial<DesktopServiceError>
    >({ code: 'NOT_FOUND' })
  })
})
