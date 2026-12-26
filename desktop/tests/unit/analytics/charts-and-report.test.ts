import { describe, expect, it } from 'vitest'
import type { AnalyticsResult } from '../../../src/analytics/metrics'
import { buildDashboardCharts } from '../../../src/analytics/charts'
import {
  buildOfflineDashboardHtml,
  dashboardFilePath,
} from '../../../src/main/services/dashboard-report'

const unsafePlayer = '<img src=x onerror=alert(1)>'

const analytics: AnalyticsResult = {
  sessionCount: 1,
  placementTotals: [
    { name: unsafePlayer, exactValue: '2', value: 2 },
    { name: 'B', exactValue: '1', value: 1 },
  ],
  totalPoints: [
    { name: 'B', exactValue: '10', value: 10 },
    { name: unsafePlayer, exactValue: '-10', value: -10 },
  ],
  playerOrder: [unsafePlayer, 'B'],
  timeline: {
    status: 'ready',
    series: [
      {
        name: unsafePlayer,
        points: [{ x: 1, y: 10, fileName: 'round.xlsx', playIndex: 1 }],
      },
      {
        name: 'B',
        points: [{ x: 1, y: -10, fileName: 'round.xlsx', playIndex: 1 }],
      },
    ],
    tickInterval: 1,
  },
  distributions: {
    calculated: [
      {
        name: unsafePlayer,
        values: [10, 20],
        q1: 10,
        median: 15,
        q3: 20,
        lowerWhisker: 10,
        upperWhisker: 20,
        outliers: [],
      },
      {
        name: 'B',
        values: [-10],
        q1: -10,
        median: -10,
        q3: -10,
        lowerWhisker: -10,
        upperWhisker: -10,
        outliers: [],
      },
    ],
    delta: [
      {
        name: unsafePlayer,
        values: [-10],
        q1: -10,
        median: -10,
        q3: -10,
        lowerWhisker: -10,
        upperWhisker: -10,
        outliers: [],
      },
      {
        name: 'B',
        values: [10],
        q1: 10,
        median: 10,
        q3: 10,
        lowerWhisker: 10,
        upperWhisker: 10,
        outliers: [],
      },
    ],
  },
  averages: {
    calculated: [
      { name: unsafePlayer, value: 15, truncatedLabel: '15' },
      { name: 'B', value: -10, truncatedLabel: '-10' },
    ],
    delta: [
      { name: unsafePlayer, value: -10, truncatedLabel: '-10' },
      { name: 'B', value: 10, truncatedLabel: '10' },
    ],
  },
  leaderDistributions: {
    calculated: [
      {
        name: unsafePlayer,
        values: [20],
        q1: 20,
        median: 20,
        q3: 20,
        lowerWhisker: 20,
        upperWhisker: 20,
        outliers: [],
      },
      {
        name: 'B',
        values: [],
        q1: null,
        median: null,
        q3: null,
        lowerWhisker: null,
        upperWhisker: null,
        outliers: [],
      },
    ],
    delta: [
      {
        name: unsafePlayer,
        values: [-10],
        q1: -10,
        median: -10,
        q3: -10,
        lowerWhisker: -10,
        upperWhisker: -10,
        outliers: [],
      },
      {
        name: 'B',
        values: [],
        q1: null,
        median: null,
        q3: null,
        lowerWhisker: null,
        upperWhisker: null,
        outliers: [],
      },
    ],
  },
  leaderAverages: {
    calculated: [{ name: unsafePlayer, value: 20, truncatedLabel: '20' }],
    delta: [{ name: unsafePlayer, value: -10, truncatedLabel: '-10' }],
  },
  meanAxisRanges: {
    calculated: { min: -12.5, max: 17.5 },
    delta: { min: -12, max: 12 },
  },
  windWinRates: [
    { wind: 'East', wins: 1, rate: 100 },
    { wind: 'South', wins: 0, rate: 0 },
    { wind: 'West', wins: 0, rate: 0 },
    { wind: 'North', wins: 0, rate: 0 },
  ],
}

describe('dashboard chart definitions and offline report', () => {
  it('creates eight uniquely identified charts with synchronized measure switching', () => {
    const calculated = buildDashboardCharts(analytics, 'calculated')
    const delta = buildDashboardCharts(analytics, 'delta')
    const calculatedById = new Map(calculated.map((chart) => [chart.id, chart]))
    const deltaById = new Map(delta.map((chart) => [chart.id, chart]))

    expect(calculated).toHaveLength(8)
    expect(new Set(calculated.map(({ id }) => id)).size).toBe(8)
    for (const id of [
      'dashboard-placement',
      'dashboard-total',
      'dashboard-timeline',
      'dashboard-wind',
    ]) {
      expect(deltaById.get(id)?.data).toEqual(calculatedById.get(id)?.data)
    }
    expect(deltaById.get('dashboard-distribution')?.data[0]?.q1).toEqual([-10])
    expect(deltaById.get('dashboard-average')?.layout.xaxis?.range).toEqual([
      -12, 12,
    ])
    expect(deltaById.get('dashboard-leader-average')?.data[0]?.x).toEqual([-10])
    expect(deltaById.get('dashboard-wind')?.data[0]?.x).toEqual([100, 0, 0, 0])
  })

  it('embeds chart data safely and includes no remote runtime dependency', () => {
    const html = buildOfflineDashboardHtml(
      analytics,
      'window.marker = "</script><script>alert(1)</script>";',
    )

    expect(html).toContain('vollständig offline')
    expect(html).toContain('Plotly.newPlot')
    expect(html).not.toContain('<script src=')
    expect(html).not.toContain(unsafePlayer)
    expect(html).toContain('\\u003cimg src=x onerror=alert(1)\\u003e')
    expect(html).toContain('<\\/script>')
    for (const { id } of buildDashboardCharts(analytics, 'calculated')) {
      expect(html.match(new RegExp(`id="${id}"`, 'g'))).toHaveLength(1)
    }
  })

  it('derives the HTML filename from the selected folder parent', () => {
    expect(dashboardFilePath('/recordings/season/day')).toBe(
      '/recordings/season/day/Auswertung_season.html',
    )
  })
})
