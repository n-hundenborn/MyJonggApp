import { z } from 'zod'

export const workbookWindSchema = z.enum(['East', 'South', 'West', 'North'])

const workbookPlayerSchema = z
  .object({
    wind: workbookWindSchema,
    name: z.string(),
    total: z.string(),
    rank: z.number().int().min(1).max(4),
  })
  .strict()

const workbookRoundRowSchema = z
  .object({
    wind: workbookWindSchema,
    name: z.string(),
    grossPoints: z.string(),
    doublings: z.string(),
    calculatedPoints: z.string(),
    delta: z.string(),
    total: z.string(),
    rank: z.number().int().min(1).max(4),
    startedAt: z.string().nullable(),
    endedAt: z.string().nullable(),
  })
  .strict()

const importedPlaySchema = z
  .object({
    index: z.number().int().positive(),
    activeWind: workbookWindSchema,
    winner: workbookWindSchema,
    rows: z.tuple([
      workbookRoundRowSchema,
      workbookRoundRowSchema,
      workbookRoundRowSchema,
      workbookRoundRowSchema,
    ]),
  })
  .strict()

export const importedWorkbookSchema = z
  .object({
    fileName: z.string(),
    metadata: z
      .object({
        startedAt: z.string().nullable(),
        endedAt: z.string().nullable(),
        durationSeconds: z.number().int().nonnegative().nullable(),
        durationFormatted: z.string().nullable(),
      })
      .strict(),
    players: z.tuple([
      workbookPlayerSchema,
      workbookPlayerSchema,
      workbookPlayerSchema,
      workbookPlayerSchema,
    ]),
    plays: z.array(importedPlaySchema),
    standings: z.tuple([
      workbookPlayerSchema,
      workbookPlayerSchema,
      workbookPlayerSchema,
      workbookPlayerSchema,
    ]),
  })
  .strict()

const workbookIssueSchema = z
  .object({
    fileName: z.string(),
    sheet: z.string().nullable(),
    row: z.number().int().positive().nullable(),
    field: z.string().nullable(),
    message: z.string(),
    nextAction: z.string(),
  })
  .strict()

export const workbookImportReportSchema = z
  .object({
    loaded: z.array(importedWorkbookSchema),
    rejected: z.array(workbookIssueSchema),
    unsupported: z.array(workbookIssueSchema),
  })
  .strict()

export type WorkbookImportReport = z.infer<typeof workbookImportReportSchema>

export const workbookExportResultSchema = z
  .object({
    path: z.string(),
    warning: z.string().nullable(),
  })
  .strict()

export type WorkbookExportResult = z.infer<typeof workbookExportResultSchema>

const decimalIntegerSchema = z.string().regex(/^-?\d+$/)
const domainWindSchema = z.enum(['East', 'South', 'West', 'North'])

const exportScoreSchema = z
  .object({
    wind: domainWindSchema,
    grossPoints: decimalIntegerSchema,
    doublings: decimalIntegerSchema,
    calculatedPoints: decimalIntegerSchema,
    delta: decimalIntegerSchema,
  })
  .strict()

const exportPlayerSchema = z
  .object({
    name: z.string(),
    wind: domainWindSchema,
    total: decimalIntegerSchema,
  })
  .strict()

const exportPlaySchema = z
  .object({
    index: z.number().int().positive(),
    activeWind: domainWindSchema,
    winner: domainWindSchema,
    scores: z.tuple([
      exportScoreSchema,
      exportScoreSchema,
      exportScoreSchema,
      exportScoreSchema,
    ]),
    totals: z.tuple([
      decimalIntegerSchema,
      decimalIntegerSchema,
      decimalIntegerSchema,
      decimalIntegerSchema,
    ]),
    ranks: z.tuple([
      z.number().int().min(1).max(4),
      z.number().int().min(1).max(4),
      z.number().int().min(1).max(4),
      z.number().int().min(1).max(4),
    ]),
    awards: z.tuple([
      z.number().int().nonnegative(),
      z.number().int().nonnegative(),
      z.number().int().nonnegative(),
      z.number().int().nonnegative(),
    ]),
    startedAt: z.string(),
    endedAt: z.string().optional(),
  })
  .strict()

export const completedSessionExportSchema = z
  .object({
    status: z.literal('completed'),
    folder: z.string().nullable(),
    players: z.tuple([
      exportPlayerSchema,
      exportPlayerSchema,
      exportPlayerSchema,
      exportPlayerSchema,
    ]),
    activeWind: domainWindSchema,
    plays: z.array(exportPlaySchema).min(1),
    startedAt: z.string(),
    endedAt: z.string(),
  })
  .strict()

type DeepReadonly<T> = T extends readonly unknown[]
  ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
  : T extends object
    ? { readonly [K in keyof T]: DeepReadonly<T[K]> }
    : T

export type CompletedSessionExport = DeepReadonly<
  z.infer<typeof completedSessionExportSchema>
>
