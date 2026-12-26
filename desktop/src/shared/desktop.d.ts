import type { SessionState } from '../domain/session'
import type { ScoreInput, Wind } from '../domain/scoring'
import type {
  ApiResult,
  DashboardFileResult,
  DecimalDto,
  FolderAnalysisResult,
} from './desktop-api'
import type { RecentName } from './desktop-api'
import type { UtilityJobProgress } from './job-protocol'
import type {
  WorkbookExportResult,
  WorkbookImportReport,
} from './workbook-contract'

export {}

export interface DesktopApi {
  getAppVersion(): Promise<string>
  getSession(): Promise<ApiResult<DecimalDto<SessionState>>>
  chooseFolder(): Promise<
    ApiResult<{ cancelled: boolean; path: string | null }>
  >
  useDefaultFolder(): Promise<ApiResult<{ path: string }>>
  openFolder(): Promise<ApiResult<{ path: string }>>
  listWorkbookCandidates(): Promise<
    ApiResult<{ candidates: readonly string[] }>
  >
  analyzeFolder(): Promise<ApiResult<FolderAnalysisResult>>
  generateDashboardHtml(): Promise<ApiResult<DashboardFileResult>>
  openDashboardHtml(): Promise<ApiResult<DashboardFileResult>>
  importWorkbooks(): Promise<ApiResult<WorkbookImportReport>>
  saveSession(fileName: string): Promise<ApiResult<WorkbookExportResult>>
  getRecentNames(): Promise<ApiResult<readonly RecentName[]>>
  clearRecentNames(): Promise<ApiResult<void>>
  onJobProgress(listener: (progress: UtilityJobProgress) => void): () => void
  startSession(
    names: readonly [string, string, string, string],
  ): Promise<ApiResult<DecimalDto<SessionState>>>
  submitPlay(
    scores: readonly ScoreInput[],
    winner: Wind,
  ): Promise<ApiResult<DecimalDto<SessionState>>>
  confirmPlay(): Promise<ApiResult<DecimalDto<SessionState>>>
  resetSession(): Promise<ApiResult<DecimalDto<SessionState>>>
}

declare global {
  interface Window {
    desktop: DesktopApi
  }
}
