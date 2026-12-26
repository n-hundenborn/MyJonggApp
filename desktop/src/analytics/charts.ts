import type { AnalyticsMeasure, AnalyticsResult } from './metrics'

export interface DashboardTrace {
  readonly type: 'bar' | 'box' | 'scatter'
  readonly name?: string
  readonly x?: readonly (string | number)[]
  readonly y?: readonly (string | number)[]
  readonly orientation?: 'h' | 'v'
  readonly mode?: string
  readonly marker?: {
    readonly color?: string | readonly string[]
    readonly size?: number
  }
  readonly line?: { readonly color?: string; readonly dash?: string }
  readonly text?: readonly string[]
  readonly textposition?: string
  readonly hovertemplate?: string
  readonly customdata?: readonly (readonly (string | number)[])[]
  readonly q1?: readonly number[]
  readonly median?: readonly number[]
  readonly q3?: readonly number[]
  readonly lowerfence?: readonly number[]
  readonly upperfence?: readonly number[]
  readonly boxpoints?: false
  readonly showlegend?: boolean
}

export interface DashboardLayout {
  readonly height: number
  readonly margin: {
    readonly l: number
    readonly r: number
    readonly t: number
    readonly b: number
  }
  readonly showlegend: boolean
  readonly hovermode: 'closest' | 'x unified'
  readonly uirevision: string
  readonly xaxis?: {
    readonly title?: { readonly text: string }
    readonly range?: readonly [number, number]
    readonly dtick?: number
    readonly categoryorder?: string
    readonly categoryarray?: readonly string[]
    readonly zeroline?: boolean
    readonly automargin?: boolean
  }
  readonly yaxis?: {
    readonly title?: { readonly text: string }
    readonly range?: readonly [number, number]
    readonly dtick?: number
    readonly categoryorder?: string
    readonly categoryarray?: readonly string[]
    readonly zeroline?: boolean
    readonly automargin?: boolean
    readonly autorange?: boolean | 'reversed'
  }
  readonly shapes?: readonly {
    readonly type: 'line'
    readonly x0: number
    readonly x1: number
    readonly y0: number
    readonly y1: number
    readonly xref?: string
    readonly yref?: string
    readonly line: { readonly color: string; readonly dash?: string }
  }[]
}

export interface DashboardChart {
  readonly id: string
  readonly title: string
  readonly unit: string
  readonly data: readonly DashboardTrace[]
  readonly layout: DashboardLayout
}

const palette = ['#245c4a', '#c48631', '#527da1', '#a14f4b'] as const
const extraColor = '#8a948d'
const windNames = {
  East: 'Ost',
  South: 'Süd',
  West: 'West',
  North: 'Nord',
} as const

function playerColors(result: AnalyticsResult): ReadonlyMap<string, string> {
  return new Map(
    result.playerOrder.map((name, index) => [
      name,
      palette[index] ?? extraColor,
    ]),
  )
}

function formatInteger(value: string | number): string {
  return new Intl.NumberFormat('de-DE').format(
    typeof value === 'number' ? value : BigInt(value),
  )
}

function podiumChart(
  id: string,
  title: string,
  unit: string,
  values: AnalyticsResult['placementTotals'],
  colors: ReadonlyMap<string, string>,
): DashboardChart {
  return {
    id,
    title,
    unit,
    data: [
      {
        type: 'bar',
        orientation: 'h',
        x: values.map(({ value }) => value),
        y: values.map(({ name }) => name),
        text: values.map(({ exactValue }) => formatInteger(exactValue)),
        textposition: 'inside',
        marker: {
          color: values.map(({ name }) => colors.get(name) ?? extraColor),
        },
        hovertemplate: '%{y}: %{x:,.0f}<extra></extra>',
      },
    ],
    layout: {
      height: 320,
      margin: { l: 20, r: 24, t: 12, b: 40 },
      showlegend: false,
      hovermode: 'closest',
      uirevision: id,
      xaxis: { title: { text: unit }, zeroline: true, automargin: true },
      yaxis: { automargin: true, autorange: 'reversed' },
    },
  }
}

function distributionChart(
  id: string,
  title: string,
  unit: string,
  series: AnalyticsResult['distributions'][AnalyticsMeasure],
  colors: ReadonlyMap<string, string>,
): DashboardChart {
  const data: DashboardTrace[] = []
  for (const box of series) {
    if (
      box.q1 === null ||
      box.median === null ||
      box.q3 === null ||
      box.lowerWhisker === null ||
      box.upperWhisker === null
    ) {
      continue
    }
    data.push({
      type: 'box',
      name: box.name,
      x: [box.name],
      q1: [box.q1],
      median: [box.median],
      q3: [box.q3],
      lowerfence: [box.lowerWhisker],
      upperfence: [box.upperWhisker],
      boxpoints: false,
      showlegend: false,
      marker: { color: colors.get(box.name) ?? extraColor },
      hovertemplate: `${box.name}<br>Q1: %{q1}<br>Median: %{median}<br>Q3: %{q3}<extra></extra>`,
    })
    if (box.outliers.length > 0) {
      data.push({
        type: 'scatter',
        name: `${box.name} Ausreißer`,
        x: box.outliers.map(() => box.name),
        y: box.outliers,
        mode: 'markers',
        showlegend: false,
        marker: { color: colors.get(box.name) ?? extraColor, size: 7 },
        hovertemplate: `${box.name}: %{y}<extra></extra>`,
      })
    }
  }

  return {
    id,
    title,
    unit,
    data,
    layout: {
      height: 360,
      margin: { l: 48, r: 20, t: 12, b: 70 },
      showlegend: false,
      hovermode: 'closest',
      uirevision: id,
      xaxis: {
        categoryorder: 'array',
        categoryarray: series.map(({ name }) => name),
        automargin: true,
      },
      yaxis: { title: { text: unit }, zeroline: true, automargin: true },
    },
  }
}

function averageChart(
  id: string,
  title: string,
  unit: string,
  values: AnalyticsResult['averages'][AnalyticsMeasure],
  range: AnalyticsResult['meanAxisRanges'][AnalyticsMeasure],
  colors: ReadonlyMap<string, string>,
): DashboardChart {
  return {
    id,
    title,
    unit,
    data: [
      {
        type: 'bar',
        orientation: 'h',
        x: values.map(({ value }) => value),
        y: values.map(({ name }) => name),
        text: values.map(({ truncatedLabel }) => formatInteger(truncatedLabel)),
        textposition: 'outside',
        marker: {
          color: values.map(({ name }) => colors.get(name) ?? extraColor),
        },
        hovertemplate: '%{y}: %{x:,.2f}<extra></extra>',
      },
    ],
    layout: {
      height: 320,
      margin: { l: 20, r: 44, t: 12, b: 42 },
      showlegend: false,
      hovermode: 'closest',
      uirevision: id,
      xaxis: {
        title: { text: unit },
        range: [range.min, range.max],
        zeroline: true,
        automargin: true,
      },
      yaxis: { automargin: true, autorange: 'reversed' },
    },
  }
}

export function buildDashboardCharts(
  result: AnalyticsResult,
  measure: AnalyticsMeasure,
): readonly DashboardChart[] {
  const colors = playerColors(result)
  const timelineData: DashboardTrace[] =
    result.timeline.status === 'ready'
      ? result.timeline.series.map(({ name, points }) => ({
          type: 'scatter',
          name,
          x: points.map(({ x }) => x),
          y: points.map(({ y }) => y),
          customdata: points.map(({ fileName, playIndex }) => [
            fileName,
            playIndex,
          ]),
          mode: 'lines+markers',
          marker: { color: colors.get(name) ?? extraColor },
          line: { color: colors.get(name) ?? extraColor },
          hovertemplate: `${name}<br>Spiel %{x}<br>Punktestand %{y:,.0f}<br>%{customdata[0]} · Runde %{customdata[1]}<extra></extra>`,
        }))
      : []

  return [
    podiumChart(
      'dashboard-placement',
      'Podium - Siegerpunkte',
      'Siegerpunkte',
      result.placementTotals,
      colors,
    ),
    podiumChart(
      'dashboard-total',
      'Podium - Gesamtpunktzahl',
      'Punktänderung',
      result.totalPoints,
      colors,
    ),
    {
      id: 'dashboard-timeline',
      title: 'Punktentwicklung über alle Spiele',
      unit: 'Kumulierte Punktänderung',
      data: timelineData,
      layout: {
        height: 360,
        margin: { l: 64, r: 20, t: 12, b: 48 },
        showlegend: true,
        hovermode: 'closest',
        uirevision: 'dashboard-timeline',
        xaxis: {
          title: { text: 'Spiel' },
          dtick:
            result.timeline.status === 'ready'
              ? result.timeline.tickInterval
              : 1,
          automargin: true,
        },
        yaxis: {
          title: { text: 'Punktänderung' },
          zeroline: true,
          automargin: true,
        },
      },
    },
    distributionChart(
      'dashboard-distribution',
      'Punkteverteilung je Spieler',
      measure === 'calculated' ? 'Nettopunkte' : 'Punkte Delta',
      result.distributions[measure],
      colors,
    ),
    averageChart(
      'dashboard-average',
      'Ø Punkte je Spiel',
      measure === 'calculated'
        ? 'Nettopunkte je Spiel'
        : 'Punkte Delta je Spiel',
      result.averages[measure],
      result.meanAxisRanges[measure],
      colors,
    ),
    distributionChart(
      'dashboard-leader-distribution',
      'Punkte als Spielführer',
      measure === 'calculated' ? 'Nettopunkte' : 'Punkte Delta',
      result.leaderDistributions[measure],
      colors,
    ),
    averageChart(
      'dashboard-leader-average',
      'Ø Punkte als Spielführer',
      measure === 'calculated'
        ? 'Nettopunkte je Spiel'
        : 'Punkte Delta je Spiel',
      result.leaderAverages[measure],
      result.meanAxisRanges[measure],
      colors,
    ),
    {
      id: 'dashboard-wind',
      title: 'Wind-Vorteil Analyse',
      unit: 'Anteil der gewonnenen Runden (%)',
      data: [
        {
          type: 'bar',
          orientation: 'h',
          x: result.windWinRates.map(({ rate }) => rate),
          y: result.windWinRates.map(({ wind }) => windNames[wind]),
          text: result.windWinRates.map(
            ({ rate, wins }) => `${rate.toFixed(1)}% (${wins})`,
          ),
          textposition: 'outside',
          marker: { color: result.windWinRates.map(() => '#527da1') },
          hovertemplate: '%{y}: %{x:.1f}%<extra></extra>',
        },
      ],
      layout: {
        height: 320,
        margin: { l: 20, r: 60, t: 12, b: 42 },
        showlegend: false,
        hovermode: 'closest',
        uirevision: 'dashboard-wind',
        xaxis: {
          title: { text: 'Gewonnene Runden (%)' },
          range: [
            0,
            Math.max(30, ...result.windWinRates.map(({ rate }) => rate * 1.15)),
          ],
          zeroline: true,
          automargin: true,
        },
        yaxis: { automargin: true, autorange: 'reversed' },
        shapes: [
          {
            type: 'line',
            x0: 25,
            x1: 25,
            y0: -0.5,
            y1: 3.5,
            xref: 'x',
            yref: 'y',
            line: { color: '#a14f4b', dash: 'dash' },
          },
        ],
      },
    },
  ]
}
