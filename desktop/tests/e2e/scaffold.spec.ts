import { expect, test, _electron as electron } from '@playwright/test'
import { resolve } from 'node:path'

test('launches the desktop shell without exposing Node in the renderer', async () => {
  const app = await electron.launch({
    args: [resolve(import.meta.dirname, '../..')],
  })

  try {
    const page = await app.firstWindow()
    await expect(
      page.getByRole('heading', { name: 'Willkommen bei MyJongg' }),
    ).toBeVisible()
    expect(await page.evaluate(() => typeof window.require)).toBe('undefined')
  } finally {
    await app.close()
  }
})
