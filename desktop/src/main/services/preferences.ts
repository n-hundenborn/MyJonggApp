import { randomUUID } from 'node:crypto'
import { mkdir, open, readFile, rename, rm } from 'node:fs/promises'
import { dirname, join } from 'node:path'
import { z } from 'zod'
import { DesktopServiceError, serviceError } from './errors'

const preferencesSchema = z
  .object({
    version: z.literal(1),
    selectedFolder: z.string().nullable(),
    recentNames: z
      .array(
        z
          .object({
            name: z.string().min(1),
            lastUsed: z.string().datetime({ offset: true }),
          })
          .strict(),
      )
      .default([]),
  })
  .strict()

export type Preferences = z.infer<typeof preferencesSchema>
type PreferencesInput = z.input<typeof preferencesSchema>
export type RecentName = Preferences['recentNames'][number]

export const DEFAULT_PREFERENCES: Preferences = {
  version: 1,
  selectedFolder: null,
  recentNames: [],
}

export class PreferencesStore {
  readonly filePath: string

  constructor(userDataDirectory: string) {
    this.filePath = join(userDataDirectory, 'preferences.json')
  }

  async load(): Promise<Preferences> {
    let contents: string
    try {
      contents = await readFile(this.filePath, 'utf8')
    } catch (error) {
      if (isMissingFile(error)) return { ...DEFAULT_PREFERENCES }
      throw serviceError('IO_ERROR', 'Read preferences', error)
    }

    let parsedJson: unknown
    try {
      parsedJson = JSON.parse(contents)
    } catch (error) {
      throw new DesktopServiceError(
        'CORRUPT_PREFERENCES',
        'Preferences contain invalid JSON. Choose a folder again to replace them.',
        false,
        error instanceof Error ? { cause: error } : undefined,
      )
    }

    const parsed = preferencesSchema.safeParse(parsedJson)
    if (!parsed.success) {
      throw new DesktopServiceError(
        'CORRUPT_PREFERENCES',
        `Preferences have an unsupported or invalid format: ${parsed.error.message}`,
      )
    }
    return parsed.data
  }

  async save(preferences: PreferencesInput): Promise<void> {
    const parsed = preferencesSchema.safeParse(preferences)
    if (!parsed.success) {
      throw new DesktopServiceError(
        'INVALID_INPUT',
        `Refusing to write invalid preferences: ${parsed.error.message}`,
      )
    }

    const directory = dirname(this.filePath)
    const temporaryPath = join(directory, `.preferences-${randomUUID()}.tmp`)
    try {
      await mkdir(directory, { recursive: true })
      const handle = await open(temporaryPath, 'wx', 0o600)
      try {
        await handle.writeFile(
          `${JSON.stringify(parsed.data, null, 2)}\n`,
          'utf8',
        )
        await handle.sync()
      } finally {
        await handle.close()
      }
      await rename(temporaryPath, this.filePath)
    } catch (error) {
      try {
        await rm(temporaryPath, { force: true })
      } catch (cleanupError) {
        throw new DesktopServiceError(
          'IO_ERROR',
          `Writing preferences failed, and its temporary file could not be removed: ${temporaryPath}`,
          true,
          new AggregateError([error, cleanupError]),
        )
      }
      throw serviceError('IO_ERROR', 'Write preferences', error)
    }
  }

  async recordRecentNames(
    names: readonly string[],
    usedAt: Date = new Date(),
  ): Promise<readonly RecentName[]> {
    const preferences = await this.load()
    const updatedAt = usedAt.toISOString()
    const byName = new Map(
      preferences.recentNames.map((recentName) => [
        recentName.name.toLowerCase(),
        recentName,
      ]),
    )

    for (const name of names) {
      if (name === '') continue
      byName.set(name.toLowerCase(), { name, lastUsed: updatedAt })
    }

    const recentNames = [...byName.values()].sort((left, right) =>
      right.lastUsed.localeCompare(left.lastUsed),
    )
    await this.save({ ...preferences, recentNames })
    return recentNames
  }

  async clearRecentNames(): Promise<void> {
    const preferences = await this.load()
    await this.save({ ...preferences, recentNames: [] })
  }
}

function isMissingFile(error: unknown): boolean {
  return error instanceof Error && 'code' in error && error.code === 'ENOENT'
}
