import { app, BrowserWindow, dialog } from 'electron'
import { join } from 'node:path'
import { SessionController } from '../application/session-controller'
import { registerDesktopIpc } from './desktop-ipc'
import { toApiError } from './services/errors'
import { PreferencesStore } from './services/preferences'
import { defaultUtilityWorkerPath, UtilityJobs } from './utility-jobs'

const currentDirectory = __dirname
let mainWindow: BrowserWindow | undefined
let utilityJobs: UtilityJobs | undefined

function createWindow(): void {
  mainWindow = new BrowserWindow({
    width: 1180,
    height: 800,
    minWidth: 760,
    minHeight: 560,
    show: false,
    backgroundColor: '#f5f2eb',
    webPreferences: {
      preload: join(currentDirectory, '../preload/index.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  })

  mainWindow.once('ready-to-show', () => mainWindow?.show())
  mainWindow.webContents.setWindowOpenHandler(() => ({ action: 'deny' }))

  mainWindow.webContents.on('will-navigate', (event, url) => {
    const currentUrl = mainWindow?.webContents.getURL()
    if (url !== currentUrl) event.preventDefault()
  })

  const rendererUrl = process.env.ELECTRON_RENDERER_URL
  if (rendererUrl) {
    void mainWindow.loadURL(rendererUrl).catch(handleLoadFailure)
  } else {
    void mainWindow
      .loadFile(join(currentDirectory, '../renderer/index.html'))
      .catch(handleLoadFailure)
  }
}

function handleLoadFailure(error: Error): void {
  console.error('Unable to load the MyJongg window.', error)
  app.quit()
}

app
  .whenReady()
  .then(async () => {
    const preferences = new PreferencesStore(app.getPath('userData'))
    let selectedFolder: string | null = null
    try {
      selectedFolder = (await preferences.load()).selectedFolder
    } catch (error) {
      const details = toApiError(error, 'Read preferences')
      dialog.showErrorBox(
        'Einstellungen konnten nicht geladen werden',
        details.message,
      )
    }

    const sessions = new SessionController(selectedFolder)
    utilityJobs = new UtilityJobs(defaultUtilityWorkerPath(currentDirectory))
    createWindow()
    if (mainWindow && utilityJobs) {
      registerDesktopIpc({
        window: mainWindow,
        sessions,
        preferences,
        jobs: utilityJobs,
      })
    }
  })
  .catch((error: unknown) => {
    console.error('Unable to initialize the MyJongg application.', error)
    app.quit()
  })

app.on('window-all-closed', () => {
  mainWindow = undefined
  app.quit()
})

app.on('before-quit', () => utilityJobs?.shutdown())
