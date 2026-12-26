import { z } from 'zod'
import type { AnalyticsResult } from '../analytics/metrics'
import type { WorkbookImportReport } from './workbook-contract'

export const windSchema = z.enum(['East', 'South', 'West', 'North'])

export const sessionStartSchema = z
  .object({ names: z.array(z.string()).length(4) })
  .strict()

export const scoreSubmissionSchema = z
  .object({
    scores: z
      .array(
        z
          .object({
            wind: windSchema,
            grossPoints: z.string(),
            doublings: z.string(),
          })
          .strict(),
      )
      .length(4),
    winner: windSchema,
  })
  .strict()

export const noPayloadSchema = z.undefined()
export const workbookFileNameSchema = z
  .object({ fileName: z.string().min(1) })
  .strict()

export type ApiErrorCode =
  | 'INVALID_INPUT'
  | 'INVALID_STATE'
  | 'DUPLICATE_NAME'
  | 'INVALID_TIMESTAMP'
  | 'BUSY'
  | 'CANCELLED'
  | 'NOT_FOUND'
  | 'PERMISSION_DENIED'
  | 'CORRUPT_PREFERENCES'
  | 'IO_ERROR'
  | 'UNTRUSTED_SENDER'
  | 'UNKNOWN'

export interface ApiError {
  readonly code: ApiErrorCode
  readonly message: string
  readonly operation: string
  readonly retryable: boolean
}

export interface RecentName {
  readonly name: string
  readonly lastUsed: string
}

export interface FolderAnalysisResult {
  readonly report: WorkbookImportReport
  readonly analytics: AnalyticsResult | null
  readonly analysisError: string | null
}

export interface DashboardFileResult {
  readonly path: string
}

export type ApiResult<T> =
  | { readonly ok: true; readonly value: T }
  | { readonly ok: false; readonly error: ApiError }

export type DecimalDto<T> = T extends bigint
  ? string
  : T extends readonly unknown[]
    ? { readonly [K in keyof T]: DecimalDto<T[K]> }
    : T extends object
      ? { readonly [K in keyof T]: DecimalDto<T[K]> }
      : T

export function toDecimalDto<T>(value: T): DecimalDto<T> {
  if (typeof value === 'bigint') return value.toString() as DecimalDto<T>
  if (Array.isArray(value)) {
    return value.map((item: unknown) => toDecimalDto(item)) as DecimalDto<T>
  }
  if (value !== null && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([key, item]) => [key, toDecimalDto(item)]),
    ) as DecimalDto<T>
  }
  return value as DecimalDto<T>
}
