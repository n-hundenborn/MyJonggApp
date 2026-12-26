import { contextBridge, ipcRenderer } from 'electron'
import type { DesktopApi } from '../shared/desktop.d'
import { utilityJobProgressSchema } from '../shared/job-protocol'

function invoke<T>(channel: string, ...args: unknown[]): Promise<T> {
  return ipcRenderer.invoke(channel, ...args) as Promise<T>
}

const desktopApi: DesktopApi = {
  getAppVersion: () => invoke('app:get-version'),
  getSession: () => invoke('session:get'),
  chooseFolder: () => invoke('folder:choose'),
  useDefaultFolder: () => invoke('folder:use-default'),
  openFolder: () => invoke('folder:open'),
  listWorkbookCandidates: () => invoke('folder:list-workbooks'),
  analyzeFolder: () => invoke('folder:analyze'),
  generateDashboardHtml: () => invoke('folder:generate-dashboard'),
  openDashboardHtml: () => invoke('folder:open-dashboard'),
  importWorkbooks: () => invoke('folder:import-workbooks'),
  saveSession: (fileName) => invoke('session:save', { fileName }),
  getRecentNames: () => invoke('preferences:recent-names'),
  clearRecentNames: () => invoke('preferences:clear-recent-names'),
  onJobProgress: (listener) => {
    const handler = (_event: Electron.IpcRendererEvent, payload: unknown) => {
      const parsed = utilityJobProgressSchema.safeParse(payload)
      if (!parsed.success) {
        console.error(
          'Rejected invalid utility-job progress data.',
          parsed.error,
        )
        return
      }
      listener(parsed.data)
    }
    ipcRenderer.on('jobs:progress', handler)
    return () => ipcRenderer.removeListener('jobs:progress', handler)
  },
  startSession: (names) => invoke('session:start', { names }),
  submitPlay: (scores, winner) => invoke('session:submit', { scores, winner }),
  confirmPlay: () => invoke('session:confirm'),
  resetSession: () => invoke('session:reset'),
}

contextBridge.exposeInMainWorld('desktop', desktopApi)
