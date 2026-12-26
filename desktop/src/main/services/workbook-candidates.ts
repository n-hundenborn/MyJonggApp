import { readdir } from 'node:fs/promises'

export async function findWorkbookCandidateNames(
  folder: string,
): Promise<string[]> {
  const entries = await readdir(folder, { withFileTypes: true })
  return entries
    .filter((entry) => entry.isFile() && /\.xls.*$/i.test(entry.name))
    .map((entry) => entry.name)
    .sort((left, right) => (left < right ? -1 : left > right ? 1 : 0))
}
