import { constants } from 'node:fs'
import { access, mkdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { DesktopServiceError, serviceError } from './errors'

async function inspectDirectory(
  directory: string,
  requireWritable: boolean,
): Promise<void> {
  let details: Awaited<ReturnType<typeof stat>>
  try {
    details = await stat(directory)
  } catch (error) {
    throw serviceError('NOT_FOUND', 'Inspect selected folder', error)
  }
  if (!details.isDirectory()) {
    throw new DesktopServiceError(
      'INVALID_INPUT',
      `Selected path is not a folder: ${directory}`,
    )
  }
  if (requireWritable) {
    try {
      await access(directory, constants.W_OK | constants.X_OK)
    } catch (error) {
      throw serviceError('PERMISSION_DENIED', 'Check folder writability', error)
    }
  }
}

export async function validateSelectedFolder(
  directory: string,
): Promise<string> {
  await inspectDirectory(directory, true)
  return directory
}

export async function ensureDefaultRecordingFolder(
  documentsDirectory: string,
): Promise<string> {
  const directory = join(documentsDirectory, 'MyJongg')
  try {
    await mkdir(directory, { recursive: true })
  } catch (error) {
    throw serviceError('IO_ERROR', 'Create default recording folder', error)
  }
  await inspectDirectory(directory, true)
  return directory
}

export async function validateFolderToOpen(directory: string): Promise<string> {
  await inspectDirectory(directory, false)
  return directory
}
