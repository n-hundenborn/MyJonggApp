import { z } from 'zod'
import { workbookWindSchema } from './workbook-contract'

const analyticsMeasureSchema = z.enum(['calculated', 'delta'])

const rankedTotalSchema = z
  .object({
    name: z.string(),
    exactValue: z.string().regex(/^-?\d+$/),
    value: z.number().safe(),
  })
  .strict()

const boxPlotSeriesSchema = z
  .object({
    name: z.string(),
    values: z.array(z.number()),
    q1: z.number().nullable(),
    median: z.number().nullable(),
    q3: z.number().nullable(),
    lowerWhisker: z.number().nullable(),
    upperWhisker: z.number().nullable(),
    outliers: z.array(z.number()),
  })
  .strict()

const meanValueSchema = z
  .object({
    name: z.string(),
    value: z.number(),
    truncatedLabel: z.string().regex(/^-?\d+$/),
  })
  .strict()

const meanAxisRangeSchema = z
  .object({ min: z.number(), max: z.number() })
  .strict()

const timelineSchema = z.discriminatedUnion('status', [
  z
    .object({
      status: z.literal('ready'),
      series: z.array(
        z
          .object({
            name: z.string(),
            points: z.array(
              z
                .object({
                  x: z.number().int().positive(),
                  y: z.number().safe(),
                  fileName: z.string(),
                  playIndex: z.number().int().positive(),
                })
                .strict(),
            ),
          })
          .strict(),
      ),
      tickInterval: z.union([z.literal(1), z.literal(2)]),
    })
    .strict(),
  z
    .object({
      status: z.literal('blocked'),
      blockers: z.array(
        z.object({ fileName: z.string(), reason: z.string() }).strict(),
      ),
    })
    .strict(),
])

export const analyticsResultSchema = z
  .object({
    sessionCount: z.number().int().positive(),
    placementTotals: z.array(rankedTotalSchema),
    totalPoints: z.array(rankedTotalSchema),
    playerOrder: z.array(z.string()),
    timeline: timelineSchema,
    distributions: z.record(
      analyticsMeasureSchema,
      z.array(boxPlotSeriesSchema),
    ),
    averages: z.record(analyticsMeasureSchema, z.array(meanValueSchema)),
    leaderDistributions: z.record(
      analyticsMeasureSchema,
      z.array(boxPlotSeriesSchema),
    ),
    leaderAverages: z.record(analyticsMeasureSchema, z.array(meanValueSchema)),
    meanAxisRanges: z.record(analyticsMeasureSchema, meanAxisRangeSchema),
    windWinRates: z.array(
      z
        .object({
          wind: workbookWindSchema,
          wins: z.number().int().safe(),
          rate: z.number().min(0).max(100),
        })
        .strict(),
    ),
  })
  .strict()

export const analyticsJobResultSchema = z.discriminatedUnion('status', [
  z
    .object({
      status: z.literal('ready'),
      analytics: analyticsResultSchema,
    })
    .strict(),
  z.object({ status: z.literal('blocked'), message: z.string() }).strict(),
])

export type AnalyticsResultDto = z.infer<typeof analyticsResultSchema>
export type AnalyticsJobResult = z.infer<typeof analyticsJobResultSchema>
