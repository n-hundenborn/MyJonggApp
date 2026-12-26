import { mkdir, mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { expect, test, _electron as electron } from '@playwright/test'

test('records a complete four-player round and presents tied winners', async () => {
  const testFolder = await mkdtemp(join(tmpdir(), 'myjongg-recording-'))
  const recordingFolder = join(testFolder, 'recordings')
  const profileFolder = join(testFolder, 'profile')

  try {
    await mkdir(recordingFolder)
    await mkdir(profileFolder)
    const app = await electron.launch({
      args: [
        resolve(import.meta.dirname, '../..'),
        `--user-data-dir=${profileFolder}`,
      ],
    })

    try {
      await app.evaluate(({ dialog }, folder) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [folder],
        })
      }, recordingFolder)

      const page = await app.firstWindow()
      await expect(
        page.getByRole('heading', { name: 'Willkommen bei MyJongg' }),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Ordner auswählen' }).click()
      await page.getByRole('button', { name: 'Weiter' }).click()
      await page.getByRole('button', { name: 'Neue Runde' }).click()

      const setupFields = [
        ['Ost-Spieler', 'Anna'],
        ['Süd-Spieler', 'Ben'],
        ['West-Spieler', 'Chris'],
        ['Nord-Spieler', 'Dana'],
      ] as const
      for (const [placeholder, name] of setupFields) {
        const field = page.getByPlaceholder(placeholder)
        await field.fill(name)
        await field.press('Enter')
      }

      const winners = ['South', 'East', 'East', 'East']
      for (const [index, winner] of winners.entries()) {
        await page.locator(`input[name="winner"][value="${winner}"]`).check()
        if (index === 0) {
          const firstScore = page.locator('#gross-East')
          await firstScore.focus()
          for (let field = 0; field < 8; field += 1) {
            await page.keyboard.press('Enter')
          }
        } else {
          await page.getByRole('button', { name: 'Punkte berechnen' }).click()
        }
        await page
          .getByRole('button', { name: 'Bestätigen und weiter' })
          .click()

        if (index < winners.length - 1) {
          await page.getByRole('button', { name: 'Punkte eingeben' }).click()
        }
      }

      await expect(
        page.getByRole('heading', { name: 'Unentschieden!' }),
      ).toBeVisible()
      await expect(page.getByText('Anna', { exact: true })).toBeVisible()
      await expect(page.getByText('Ben', { exact: true })).toBeVisible()
      await expect(page.getByText('Chris', { exact: true })).toBeVisible()
      await expect(page.getByText('Dana', { exact: true })).toBeVisible()

      await page.getByRole('button', { name: 'Runde speichern' }).click()
      await page.getByLabel('Dateiname').fill('recording-test')
      await page.getByRole('button', { name: 'Runde speichern' }).click()
      await expect(page.getByText(/Excel-Datei gespeichert:/)).toBeVisible()

      await page.getByRole('button', { name: 'Neue Runde' }).click()
      await page.getByRole('button', { name: 'Weiter' }).click()
      await page.getByRole('button', { name: 'Neue Runde' }).click()
      await page.getByPlaceholder('Ost-Spieler').fill('An')
      await expect(
        page.locator('#recent-names-0 option[value="Anna"]'),
      ).toHaveCount(1)
    } finally {
      await app.close()
    }
  } finally {
    await rm(testFolder, { recursive: true, force: true })
  }
})
