import { useEffect, useRef } from 'react'
import Plotly from 'plotly.js-dist-min'
import type { DashboardChart as DashboardChartSpec } from '../../analytics/charts'

export function DashboardChart({
  chart,
  onError,
}: {
  readonly chart: DashboardChartSpec
  readonly onError: (message: string) => void
}): React.JSX.Element {
  const elementRef = useRef<HTMLDivElement>(null)
  const renderedRef = useRef(false)

  useEffect(() => {
    const element = elementRef.current
    if (!element) return
    const config = {
      displaylogo: false,
      displayModeBar: true,
      responsive: true,
      scrollZoom: true,
      toImageButtonOptions: {
        format: 'png' as const,
        filename: chart.id,
      },
    }
    const layout = {
      ...chart.layout,
      paper_bgcolor: 'transparent',
      plot_bgcolor: 'transparent',
      font: { color: getComputedStyle(element).color, size: 15 },
    }
    const render = renderedRef.current ? Plotly.react : Plotly.newPlot
    void render(element, chart.data, layout, config)
      .then(() => {
        renderedRef.current = true
      })
      .catch((error: unknown) => {
        onError(
          error instanceof Error
            ? error.message
            : 'Das Diagramm konnte nicht dargestellt werden.',
        )
      })
  }, [chart, onError])

  useEffect(
    () => () => {
      const element = elementRef.current
      if (element && renderedRef.current) {
        Plotly.purge(element)
        renderedRef.current = false
      }
    },
    [],
  )

  return (
    <figure className="dashboard-chart" aria-labelledby={`${chart.id}-title`}>
      <figcaption id={`${chart.id}-title`}>
        <h2>{chart.title}</h2>
        <span>{chart.unit}</span>
      </figcaption>
      <div
        id={chart.id}
        ref={elementRef}
        className="plotly-chart"
        aria-label={`${chart.title}, ${chart.unit}`}
      />
    </figure>
  )
}
