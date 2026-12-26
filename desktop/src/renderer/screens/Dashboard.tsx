import { useEffect, useMemo, useState } from 'react'
import { buildDashboardCharts } from '../../analytics/charts'
import type { AnalyticsMeasure } from '../../analytics/metrics'
import type { FolderAnalysisResult } from '../../shared/desktop-api'
import { DashboardChart } from '../components/DashboardChart'

interface DashboardProps {
  readonly folder: string | undefined
  readonly busy: boolean
  readonly progress: string | undefined
  readonly analysis: FolderAnalysisResult | undefined
  readonly generatedPath: string | undefined
  readonly openStatus: string | undefined
  readonly onAnalyze: () => void
  readonly onGenerate: () => void
  readonly onOpenReport: () => void
  readonly onBack: () => void
  readonly onChartError: (message: string) => void
}

export function Dashboard({
  folder,
  busy,
  progress,
  analysis,
  generatedPath,
  openStatus,
  onAnalyze,
  onGenerate,
  onOpenReport,
  onBack,
  onChartError,
}: DashboardProps): React.JSX.Element {
  const [measure, setMeasure] = useState<AnalyticsMeasure>('calculated')
  const charts = useMemo(
    () =>
      analysis?.analytics
        ? buildDashboardCharts(analysis.analytics, measure)
        : [],
    [analysis, measure],
  )

  useEffect(() => {
    setMeasure('calculated')
  }, [analysis])

  return (
    <section className="page dashboard-page" aria-labelledby="dashboard-title">
      <div className="page-heading-row">
        <div>
          <p className="eyebrow">Gesamtansicht · lokale Dateien</p>
          <h1 id="dashboard-title">Rundenauswertung</h1>
        </div>
      </div>
      <p className="intro">
        Arbeitsmappen im ausgewählten Ordner werden lokal ausgewertet. Die
        erzeugte HTML-Datei enthält alle Diagramme und funktioniert ohne
        Internetverbindung.
      </p>
      <div className="dashboard-toolbar">
        <div>
          <span className="field-label">Ausgewählter Ordner</span>
          <p className="folder-path">{folder ?? 'Kein Ordner ausgewählt'}</p>
        </div>
        <button
          className="button primary"
          type="button"
          disabled={busy || !folder}
          onClick={onAnalyze}
        >
          {busy ? 'Analysiert …' : 'Analyse starten'}
        </button>
      </div>

      {(busy || progress) && (
        <p className="job-progress" role="status" aria-live="polite">
          <span className="progress-spinner" aria-hidden="true" />
          {progress ?? 'Analyse wird vorbereitet …'}
        </p>
      )}

      {analysis?.analysisError && (
        <p className="warning-note" role="alert">
          {analysis.analysisError}
        </p>
      )}

      {analysis && (
        <section className="file-report" aria-labelledby="file-report-title">
          <h2 id="file-report-title">Dateibericht</h2>
          <p className="helper-text">
            {analysis.report.loaded.length} geladen ·{' '}
            {analysis.report.rejected.length} abgelehnt ·{' '}
            {analysis.report.unsupported.length} nicht unterstützt
          </p>
          {analysis.report.loaded.length > 0 && (
            <div className="report-group">
              <h3>Geladen</h3>
              <ul>
                {analysis.report.loaded.map(({ fileName }) => (
                  <li key={fileName}>
                    <span className="report-status report-loaded">Geladen</span>
                    <span>{fileName}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.report.rejected.length > 0 && (
            <div className="report-group">
              <h3>Abgelehnt</h3>
              <ul>
                {analysis.report.rejected.map((issue, index) => (
                  <li key={`rejected-${issue.fileName}-${index}`}>
                    <span className="report-status report-rejected">
                      Abgelehnt
                    </span>
                    <div>
                      <strong>{issue.fileName}</strong>
                      <p>{issue.message}</p>
                      <p className="helper-text">{issue.nextAction}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
          {analysis.report.unsupported.length > 0 && (
            <div className="report-group">
              <h3>Nicht unterstützt</h3>
              <ul>
                {analysis.report.unsupported.map((issue, index) => (
                  <li key={`unsupported-${issue.fileName}-${index}`}>
                    <span className="report-status report-unsupported">
                      Nicht unterstützt
                    </span>
                    <div>
                      <strong>{issue.fileName}</strong>
                      <p>{issue.message}</p>
                      <p className="helper-text">{issue.nextAction}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </section>
      )}

      {analysis?.analytics && (
        <>
          <section className="dashboard-controls" aria-label="Diagrammoptionen">
            <div>
              <h2>Punktwerte</h2>
              <p className="helper-text">
                Die Auswahl gilt für Verteilungen und beide Durchschnittswerte.
              </p>
            </div>
            <div
              className="measure-switch"
              role="group"
              aria-label="Punktwerte"
            >
              <button
                className="button secondary"
                type="button"
                aria-pressed={measure === 'calculated'}
                disabled={busy}
                onClick={() => setMeasure('calculated')}
              >
                Nettopunkte
              </button>
              <button
                className="button secondary"
                type="button"
                aria-pressed={measure === 'delta'}
                disabled={busy}
                onClick={() => setMeasure('delta')}
              >
                Punkte Delta
              </button>
            </div>
          </section>
          {analysis.analytics.timeline.status === 'blocked' && (
            <section
              className="timeline-warning"
              aria-labelledby="timeline-warning-title"
            >
              <h2 id="timeline-warning-title">Zeitverlauf nicht verfügbar</h2>
              <p>
                Für eine chronologische Auswertung benötigen alle geladenen
                Dateien einen gültigen Zeitstempel mit Zeitzone.
              </p>
              <ul>
                {analysis.analytics.timeline.blockers.map((blocker) => (
                  <li key={`${blocker.fileName}-${blocker.reason}`}>
                    <strong>{blocker.fileName}</strong>: {blocker.reason}
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="dashboard-grid">
            {charts.map((chart) => (
              <DashboardChart
                key={chart.id}
                chart={chart}
                onError={onChartError}
              />
            ))}
          </div>
          <div className="dashboard-export">
            <div>
              <h2>Offline-Bericht</h2>
              <p className="helper-text">
                Die HTML-Datei wird im Rundenordner erstellt und kann ohne
                Internet geöffnet werden.
              </p>
              {generatedPath && (
                <p className="success-note" role="status">
                  HTML-Bericht erstellt: <strong>{generatedPath}</strong>
                </p>
              )}
              {openStatus && (
                <p className="success-note" role="status">
                  {openStatus}
                </p>
              )}
            </div>
            <div className="button-row">
              <button
                className="button secondary"
                type="button"
                disabled={busy}
                onClick={onGenerate}
              >
                {generatedPath ? 'Bericht ersetzen' : 'HTML-Bericht erstellen'}
              </button>
              {generatedPath && (
                <button
                  className="button primary"
                  type="button"
                  disabled={busy}
                  onClick={onOpenReport}
                >
                  HTML-Bericht öffnen
                </button>
              )}
            </div>
          </div>
        </>
      )}
      <div className="dashboard-back">
        <button
          className="button secondary"
          type="button"
          disabled={busy}
          onClick={onBack}
        >
          Zurück
        </button>
      </div>
    </section>
  )
}
