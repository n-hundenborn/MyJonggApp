import { z } from 'zod'
import { analyticsJobResultSchema } from './analytics-contract'
import {
  completedSessionExportSchema,
  importedWorkbookSchema,
  workbookExportResultSchema,
  workbookImportReportSchema,
  type CompletedSessionExport,
  type WorkbookImportReport,
} from './workbook-contract'

export const utilityJobRequestSchema = z.discriminatedUnion('operation', [
  z
    .object({
      id: z.string().uuid(),
      operation: z.literal('list-workbook-candidates'),
      folder: z.string(),
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      operation: z.literal('import-workbooks'),
      folder: z.string(),
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      operation: z.literal('export-workbook'),
      folder: z.string(),
      fileName: z.string(),
      session: completedSessionExportSchema,
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      operation: z.literal('calculate-analytics'),
      sessions: z.array(importedWorkbookSchema),
    })
    .strict(),
])

export const utilityJobResponseSchema = z.union([
  z
    .object({
      id: z.string().uuid(),
      type: z.literal('progress'),
      message: z.string(),
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      type: z.literal('success'),
      operation: z.literal('list-workbook-candidates'),
      candidates: z.array(z.string()),
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      type: z.literal('success'),
      operation: z.literal('import-workbooks'),
      report: workbookImportReportSchema,
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      type: z.literal('success'),
      operation: z.literal('export-workbook'),
      result: workbookExportResultSchema,
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      type: z.literal('success'),
      operation: z.literal('calculate-analytics'),
      result: analyticsJobResultSchema,
    })
    .strict(),
  z
    .object({
      id: z.string().uuid(),
      type: z.literal('failure'),
      message: z.string(),
    })
    .strict(),
])

export const utilityJobProgressSchema = z
  .object({
    jobId: z.string().uuid(),
    operation: z.enum([
      'list-workbook-candidates',
      'import-workbooks',
      'export-workbook',
      'calculate-analytics',
    ]),
    message: z.string(),
  })
  .strict()

export type UtilityJobRequest =
  | {
      readonly id: string
      readonly operation: 'list-workbook-candidates'
      readonly folder: string
    }
  | {
      readonly id: string
      readonly operation: 'import-workbooks'
      readonly folder: string
    }
  | {
      readonly id: string
      readonly operation: 'export-workbook'
      readonly folder: string
      readonly fileName: string
      readonly session: CompletedSessionExport
    }
  | {
      readonly id: string
      readonly operation: 'calculate-analytics'
      readonly sessions: WorkbookImportReport['loaded']
    }
export type UtilityJobResponse = z.infer<typeof utilityJobResponseSchema>
export type UtilityJobProgress = z.infer<typeof utilityJobProgressSchema>
