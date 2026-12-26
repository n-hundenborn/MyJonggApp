import { mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { basename, join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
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
      await app.evaluate(({ BrowserWindow, dialog, shell }, folder) => {
        dialog.showOpenDialog = async () => ({
          canceled: false,
          filePaths: [folder],
        })
        shell.openPath = async (path) => {
          if (Reflect.get(globalThis, '__myJonggFailOpen') === true) {
            Reflect.set(globalThis, '__myJonggFailOpen', false)
            return 'No external viewer is available.'
          }
          const viewer = new BrowserWindow({
            show: false,
            webPreferences: {
              contextIsolation: true,
              nodeIntegration: false,
              sandbox: true,
            },
          })
          await viewer.loadFile(path)
          return ''
        }
      }, recordingFolder)

      const page = await app.firstWindow()
      await expect(
        page.getByRole('heading', { name: 'Willkommen bei MyJongg' }),
      ).toBeVisible()
      const folderCardBounds = await page
        .locator('.welcome-page .folder-card')
        .boundingBox()
      expect(folderCardBounds?.width).toBeGreaterThan(660)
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
      const scoreActions = page.locator('.score-form .form-actions')
      await expect(scoreActions).toHaveCSS('justify-content', 'flex-end')
      await expect(page.locator('#gross-East')).toHaveCSS('min-height', '52px')
      await expect(
        page.getByRole('button', { name: 'Punkte berechnen' }),
      ).toHaveCSS('min-height', '52px')
      await expect(page.locator('.score-head')).toHaveCSS('font-size', '14px')
      await expect(
        page.getByRole('heading', { name: 'Punkte eintragen' }),
      ).toHaveCSS('font-size', '58px')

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
          if (index === 0) {
            await expect(scoreActions).toHaveCSS(
              'justify-content',
              'space-between',
            )
          }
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
      await page.getByRole('button', { name: 'Ordner auswerten' }).click()
      const dashboardBack = page.getByRole('button', { name: 'Zurück' })
      await expect(dashboardBack).toBeVisible()
      await expect(
        page.locator('.dashboard-page > .page-heading-row button'),
      ).toHaveCount(0)
      await page.getByRole('button', { name: 'Analyse starten' }).click()
      await expect(
        page.getByRole('heading', { name: 'Podium - Siegerpunkte' }),
      ).toBeVisible()
      await expect(
        page.locator('#dashboard-placement .main-svg').first(),
      ).toBeVisible()
      const backBounds = await page.locator('.dashboard-back').boundingBox()
      const reportBounds = await page.locator('.dashboard-export').boundingBox()
      expect(backBounds?.y).toBeGreaterThan(reportBounds?.y ?? Infinity)
      await page.getByRole('button', { name: 'Punkte Delta' }).click()
      await expect(
        page.getByRole('button', { name: 'Punkte Delta' }),
      ).toHaveAttribute('aria-pressed', 'true')
      await page.getByRole('button', { name: 'HTML-Bericht erstellen' }).click()
      const reportPath = join(
        recordingFolder,
        `Auswertung_${basename(testFolder)}.html`,
      )
      await expect(page.getByText(/HTML-Bericht erstellt:/)).toBeVisible()
      const reportHtml = await readFile(reportPath, 'utf8')
      expect(reportHtml).toContain('Plotly.newPlot')
      expect(reportHtml).not.toContain('<script src=')

      await writeFile(reportPath, 'old report', 'utf8')
      await page.getByRole('button', { name: 'Bericht ersetzen' }).click()
      await expect(page.getByText(/HTML-Bericht erstellt:/)).toBeVisible()
      expect(await readFile(reportPath, 'utf8')).toContain('Plotly.newPlot')

      await app.evaluate(() => {
        Reflect.set(globalThis, '__myJonggFailOpen', true)
      })
      await page.getByRole('button', { name: 'HTML-Bericht öffnen' }).click()
      await expect(page.getByRole('alert')).toContainText(
        'No external viewer is available.',
      )
      expect(await readFile(reportPath, 'utf8')).toContain('Plotly.newPlot')
      await expect(
        page.getByRole('button', { name: 'HTML-Bericht öffnen' }),
      ).toBeEnabled()

      await page.getByRole('button', { name: 'HTML-Bericht öffnen' }).click()
      await expect(page.getByText(/HTML-Auswertung geöffnet:/)).toBeVisible()
      const reportPage = app
        .windows()
        .find(
          (browserPage) => browserPage.url() === pathToFileURL(reportPath).href,
        )
      if (!reportPage) {
        throw new Error('The generated offline dashboard was not opened.')
      }
      await expect(
        reportPage.locator('#dashboard-placement .main-svg').first(),
      ).toBeVisible()
      await page.getByRole('button', { name: 'Zurück' }).click()
      await page.getByRole('button', { name: 'Neue Runde' }).click()
      const eastName = page.getByPlaceholder('Ost-Spieler')
      await eastName.fill('An')
      await expect(page.getByRole('option', { name: 'Anna' })).toHaveCount(1)
      await eastName.press('ArrowDown')
      await eastName.press('Enter')
      await expect(eastName).toHaveValue('Anna')
    } finally {
      await app.close()
    }
  } finally {
    await rm(testFolder, { recursive: true, force: true })
  }
})

test('reports an empty analysis folder without showing a successful dashboard', async () => {
  const testFolder = await mkdtemp(join(tmpdir(), 'myjongg-empty-analysis-'))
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
      await page.getByRole('button', { name: 'Ordner auswerten' }).click()
      await page.getByRole('button', { name: 'Analyse starten' }).click()

      await expect(
        page.getByRole('heading', { name: 'Dateibericht' }),
      ).toBeVisible()
      await expect(page.getByRole('alert')).toContainText(
        'Keine gültigen Arbeitsmappen gefunden',
      )
      await expect(
        page.getByRole('button', { name: 'HTML-Bericht erstellen' }),
      ).toHaveCount(0)
    } finally {
      await app.close()
    }
  } finally {
    await rm(testFolder, { recursive: true, force: true })
  }
})
