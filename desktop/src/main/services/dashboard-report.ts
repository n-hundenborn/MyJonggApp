import { randomUUID } from 'node:crypto'
import { open, readFile, rename, rm } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { basename, dirname, join } from 'node:path'
import type { AnalyticsResult } from '../../analytics/metrics'
import { buildDashboardCharts } from '../../analytics/charts'
import { DesktopServiceError, serviceError } from './errors'

function escapeHtml(value: string): string {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function escapeScriptJson(value: unknown): string {
  return JSON.stringify(value)
    .replaceAll('<', '\\u003c')
    .replaceAll('>', '\\u003e')
    .replaceAll('&', '\\u0026')
    .replaceAll('\u2028', '\\u2028')
    .replaceAll('\u2029', '\\u2029')
}

export function dashboardFilePath(folder: string): string {
  const parentName = basename(dirname(folder))
  return join(folder, `Auswertung_${parentName}.html`)
}

export function buildOfflineDashboardHtml(
  analytics: AnalyticsResult,
  plotlySource: string,
): string {
  const charts = buildDashboardCharts(analytics, 'calculated')
  const chartSections = charts
    .map(
      ({ id, title, unit }) => `
        <section aria-labelledby="${id}-title">
          <h2 id="${id}-title">${escapeHtml(title)}</h2>
          <p>${escapeHtml(unit)}</p>
          <div id="${id}" class="chart" role="img" aria-label="${escapeHtml(`${title}, ${unit}`)}"></div>
        </section>`,
    )
    .join('\n')
  const safePlotly = plotlySource.replace(/<\/script/gi, '<\\/script')

  return `<!doctype html>
<html lang="de">
  <head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1">
    <title>MyJongg - Offline-Auswertung</title>
    <style>
      :root { color-scheme: light; font: 16px system-ui, sans-serif; color: #252c28; background: #f5f2eb; }
      body { margin: 0; padding: 2rem; }
      header { max-width: 1400px; margin: 0 auto 1.5rem; }
      main { display: grid; max-width: 1400px; margin: auto; grid-template-columns: repeat(auto-fit, minmax(min(100%, 480px), 1fr)); gap: 1rem; }
      section { min-width: 0; padding: 1rem; border: 1px solid #dce1d8; border-radius: 1rem; background: #fffcf6; }
      h1 { margin: 0 0 .5rem; font-family: Georgia, serif; font-weight: 500; }
      h2 { margin: 0; font-size: 1.1rem; }
      section p { margin: .3rem 0 0; color: #647069; font-size: .85rem; }
      .chart { min-height: 320px; }
      @media (max-width: 600px) { body { padding: 1rem; } }
    </style>
  </head>
  <body>
    <header><h1>MyJongg - Rundenauswertung</h1><p>${analytics.sessionCount} gespeicherte Spielrunden · vollständig offline</p></header>
    <main>${chartSections}
    </main>
    <script>${safePlotly}</script>
    <script>
      const charts = ${escapeScriptJson(charts)};
      for (const chart of charts) {
        Plotly.newPlot(chart.id, chart.data, chart.layout, {
          displaylogo: false, displayModeBar: true, responsive: true, scrollZoom: true,
          toImageButtonOptions: { format: 'png', filename: chart.id }
        });
      }
    </script>
  </body>
</html>`
}

export async function writeOfflineDashboard(
  appPath: string,
  folder: string,
  analytics: AnalyticsResult,
): Promise<string> {
  let plotlyPath: string
  try {
    const appRequire = createRequire(join(appPath, 'package.json'))
    plotlyPath = appRequire.resolve('plotly.js-dist-min')
  } catch (error) {
    throw serviceError('NOT_FOUND', 'Locate the offline chart runtime', error)
  }

  let plotlySource: string
  try {
    plotlySource = await readFile(plotlyPath, 'utf8')
  } catch (error) {
    throw serviceError('IO_ERROR', 'Read the offline chart runtime', error)
  }

  const path = dashboardFilePath(folder)
  const temporaryPath = join(folder, `.${basename(path)}.${randomUUID()}.tmp`)
  let temporaryCreated = false
  try {
    const handle = await open(temporaryPath, 'wx')
    temporaryCreated = true
    try {
      await handle.writeFile(
        buildOfflineDashboardHtml(analytics, plotlySource),
        'utf8',
      )
      await handle.sync()
    } finally {
      await handle.close()
    }
    await rename(temporaryPath, path)
  } catch (error) {
    if (temporaryCreated) {
      try {
        await rm(temporaryPath, { force: true })
      } catch (cleanupError) {
        throw new DesktopServiceError(
          'IO_ERROR',
          `Dashboard generation failed, and its owned temporary file could not be removed: ${temporaryPath}`,
          true,
          new AggregateError([error, cleanupError]),
        )
      }
    }
    throw new DesktopServiceError(
      'IO_ERROR',
      `Unable to generate the offline dashboard "${path}": ${error instanceof Error ? error.message : 'unknown error'}`,
      true,
      error instanceof Error ? { cause: error } : undefined,
    )
  }
  return path
}
