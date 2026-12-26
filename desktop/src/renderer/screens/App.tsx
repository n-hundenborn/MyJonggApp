import {
  useEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from 'react'
import type { SessionState } from '../../domain/session'
import { WINDS, type ScoreInput, type Wind } from '../../domain/scoring'
import type { ApiResult, DecimalDto } from '../../shared/desktop-api'
import type { FolderAnalysisResult } from '../../shared/desktop-api'
import type { WorkbookExportResult } from '../../shared/workbook-contract'
import type { RecentName } from '../../shared/desktop-api'
import { Dashboard } from './Dashboard'

type SessionDto = DecimalDto<SessionState>
type Screen =
  | 'welcome'
  | 'mode'
  | 'setup'
  | 'entry'
  | 'review'
  | 'standings'
  | 'complete'
  | 'save'
  | 'final'
  | 'dashboard'
type ScoreDraft = { grossPoints: string; doublings: string }
type FourNames = [string, string, string, string]

const WIND_NAMES: Record<Wind, string> = {
  East: 'Ost',
  South: 'Süd',
  West: 'West',
  North: 'Nord',
}

function blankScores(): Record<Wind, ScoreDraft> {
  return {
    East: { grossPoints: '', doublings: '' },
    South: { grossPoints: '', doublings: '' },
    West: { grossPoints: '', doublings: '' },
    North: { grossPoints: '', doublings: '' },
  }
}

function defaultFileName(): string {
  const now = new Date()
  const part = (value: number) => String(value).padStart(2, '0')
  return `mahjongg_game_${now.getFullYear()}${part(now.getMonth() + 1)}${part(now.getDate())}_${part(now.getHours())}${part(now.getMinutes())}`
}

function formatPoints(value: string): string {
  return new Intl.NumberFormat('de-DE').format(BigInt(value))
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : 'Ein unbekannter Fehler ist aufgetreten.'
}

export function App(): React.JSX.Element {
  const [version, setVersion] = useState<string>()
  const [session, setSession] = useState<SessionDto | null>(null)
  const [initialized, setInitialized] = useState(false)
  const [screen, setScreen] = useState<Screen>('welcome')
  const [names, setNames] = useState<FourNames>(['', '', '', ''])
  const [scores, setScores] = useState<Record<Wind, ScoreDraft>>(blankScores)
  const [winner, setWinner] = useState<Wind | ''>('')
  const [fileName, setFileName] = useState(defaultFileName)
  const [savedPath, setSavedPath] = useState<string>()
  const [saveWarning, setSaveWarning] = useState<string>()
  const [recentNames, setRecentNames] = useState<readonly RecentName[]>([])
  const [focusedNameIndex, setFocusedNameIndex] = useState<number | null>(null)
  const [activeNameSuggestion, setActiveNameSuggestion] = useState<
    number | null
  >(null)
  const [analysis, setAnalysis] = useState<FolderAnalysisResult>()
  const [generatedPath, setGeneratedPath] = useState<string>()
  const [openStatus, setOpenStatus] = useState<string>()
  const [jobProgress, setJobProgress] = useState<string>()
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string>()
  const nameRefs = useRef<Array<HTMLInputElement | null>>([])
  const scoreRefs = useRef<Array<HTMLInputElement | null>>([])

  useEffect(() => {
    let active = true
    void window.desktop
      .getAppVersion()
      .then((appVersion) => {
        if (!active) return
        setVersion(appVersion)
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason))
      })
    void window.desktop
      .getSession()
      .then((result) => {
        if (!active) return
        if (result.ok) setSession(result.value)
        else setError(result.error.message)
        setInitialized(true)
      })
      .catch((reason: unknown) => {
        if (active) {
          setError(errorMessage(reason))
          setInitialized(true)
        }
      })
    void window.desktop
      .getRecentNames()
      .then((result) => {
        if (!active) return
        if (result.ok) setRecentNames(result.value)
        else setError(result.error.message)
      })
      .catch((reason: unknown) => {
        if (active) setError(errorMessage(reason))
      })
    return () => {
      active = false
    }
  }, [])

  useEffect(
    () =>
      window.desktop.onJobProgress(({ operation, message }) => {
        if (
          operation === 'import-workbooks' ||
          operation === 'calculate-analytics'
        ) {
          setJobProgress(message)
        }
      }),
    [],
  )

  useEffect(() => {
    if (screen !== 'entry') return
    const frame = window.requestAnimationFrame(() =>
      scoreRefs.current[0]?.focus(),
    )
    return () => window.cancelAnimationFrame(frame)
  }, [screen])

  async function run<T>(
    task: () => Promise<ApiResult<T>>,
    onSuccess: (value: T) => void,
  ): Promise<void> {
    setBusy(true)
    setError(undefined)
    try {
      const result = await task()
      if (!result.ok) {
        setError(result.error.message)
        return
      }
      onSuccess(result.value)
    } catch (reason) {
      setError(errorMessage(reason))
    } finally {
      setBusy(false)
      setJobProgress(undefined)
    }
  }

  function analyzeFolder(): void {
    setAnalysis(undefined)
    setGeneratedPath(undefined)
    setOpenStatus(undefined)
    setJobProgress('Arbeitsmappen werden gesucht und geprüft …')
    void run(window.desktop.analyzeFolder, setAnalysis)
  }

  function generateDashboard(): void {
    setOpenStatus(undefined)
    void run(window.desktop.generateDashboardHtml, ({ path }) =>
      setGeneratedPath(path),
    )
  }

  function openDashboard(): void {
    void run(window.desktop.openDashboardHtml, ({ path }) =>
      setOpenStatus(`HTML-Auswertung geöffnet: ${path}`),
    )
  }

  function chooseFolder(): void {
    void run(window.desktop.chooseFolder, (result) => {
      if (result.cancelled || !result.path) return
      setAnalysis(undefined)
      setGeneratedPath(undefined)
      setSession((current) =>
        current ? { ...current, folder: result.path } : current,
      )
    })
  }

  function useDefaultFolder(): void {
    void run(window.desktop.useDefaultFolder, (result) => {
      setAnalysis(undefined)
      setGeneratedPath(undefined)
      setSession((current) =>
        current ? { ...current, folder: result.path } : current,
      )
    })
  }

  function startSession(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void run(
      () => window.desktop.startSession(names),
      (nextSession) => {
        setSession(nextSession)
        setScores(blankScores())
        setWinner('')
        setError(undefined)
        setScreen('entry')
      },
    )
  }

  function submitPlay(event?: FormEvent<HTMLFormElement>): void {
    event?.preventDefault()
    if (!winner) {
      setError('Bitte wähle einen Gewinner aus.')
      return
    }
    const scoreInputs: ScoreInput[] = WINDS.map((wind) => ({
      wind,
      grossPoints: scores[wind].grossPoints,
      doublings: scores[wind].doublings,
    }))
    void run(
      () => window.desktop.submitPlay(scoreInputs, winner),
      (nextSession) => {
        setSession(nextSession)
        setScreen('review')
      },
    )
  }

  function confirmPlay(): void {
    void run(window.desktop.confirmPlay, (nextSession) => {
      setSession(nextSession)
      setScreen(nextSession.status === 'completed' ? 'complete' : 'standings')
    })
  }

  function saveSession(event: FormEvent<HTMLFormElement>): void {
    event.preventDefault()
    void run(
      () => window.desktop.saveSession(fileName),
      (result: WorkbookExportResult) => {
        setSavedPath(result.path)
        setSaveWarning(result.warning ?? undefined)
        void window.desktop
          .getRecentNames()
          .then((recentResult) => {
            if (recentResult.ok) {
              setRecentNames(recentResult.value)
              return
            }
            setSaveWarning((current) =>
              [current, recentResult.error.message].filter(Boolean).join(' '),
            )
          })
          .catch((reason: unknown) => {
            setSaveWarning((current) =>
              [current, errorMessage(reason)].filter(Boolean).join(' '),
            )
          })
        setScreen('final')
      },
    )
  }

  function clearRecentNames(): void {
    void run(window.desktop.clearRecentNames, () => setRecentNames([]))
  }

  function restart(): void {
    void run(window.desktop.resetSession, (nextSession) => {
      setSession(nextSession)
      setNames(['', '', '', ''])
      setScores(blankScores())
      setWinner('')
      setSavedPath(undefined)
      setSaveWarning(undefined)
      setFileName(defaultFileName())
      setScreen('welcome')
    })
  }

  function selectRecentName(index: number, name: string): void {
    setNames((current) => {
      const next: FourNames = [...current]
      next[index] = name
      return next
    })
    setFocusedNameIndex(null)
    setActiveNameSuggestion(null)
  }

  function onNameKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
    suggestions: readonly RecentName[],
  ): void {
    if (event.key === 'ArrowDown' && suggestions.length > 0) {
      event.preventDefault()
      setFocusedNameIndex(index)
      setActiveNameSuggestion((current) =>
        current === null ? 0 : Math.min(current + 1, suggestions.length - 1),
      )
      return
    }
    if (event.key === 'ArrowUp' && suggestions.length > 0) {
      event.preventDefault()
      setFocusedNameIndex(index)
      setActiveNameSuggestion((current) =>
        current === null ? suggestions.length - 1 : Math.max(current - 1, 0),
      )
      return
    }
    if (event.key === 'Escape') {
      setFocusedNameIndex(null)
      setActiveNameSuggestion(null)
      return
    }
    if (event.key !== 'Enter') return
    const selected = suggestions[activeNameSuggestion ?? -1]
    if (focusedNameIndex === index && selected) {
      event.preventDefault()
      selectRecentName(index, selected.name)
      return
    }
    event.preventDefault()
    if (index === 3) {
      event.currentTarget.form?.requestSubmit()
    } else {
      nameRefs.current[index + 1]?.focus()
    }
  }

  function onScoreKeyDown(
    event: KeyboardEvent<HTMLInputElement>,
    index: number,
  ): void {
    if (event.key !== 'Enter') return
    event.preventDefault()
    if (index === 7) {
      submitPlay()
    } else {
      scoreRefs.current[index + 1]?.focus()
    }
  }

  const players = session && 'players' in session ? session.players : undefined
  const latestPlay =
    session && 'plays' in session ? session.plays.at(-1) : undefined
  const folder = session?.folder
  const standings =
    players && latestPlay
      ? players
          .map((player, index) => ({
            ...player,
            rank: latestPlay.ranks[index] ?? 4,
          }))
          .sort((left, right) => left.rank - right.rank)
      : []
  const leaders = standings.filter((player) => player.rank === 1)

  return (
    <main className="app-shell">
      <header className="topbar">
        <div className="brand">
          <span className="brand-mark" aria-hidden="true">
            M
          </span>
          <span className="brand-name">MyJongg</span>
        </div>
        <span className="version">
          {version ? `Version ${version}` : 'Desktop'}
        </span>
      </header>

      <div className="content">
        {error && (
          <div className="alert" role="alert">
            <span>{error}</span>
            <button
              className="alert-close"
              type="button"
              aria-label="Meldung schließen"
              onClick={() => setError(undefined)}
            >
              ×
            </button>
          </div>
        )}

        {screen === 'welcome' && (
          <section
            className="page welcome-page"
            aria-labelledby="welcome-title"
          >
            <p className="eyebrow">Punkte. Klar. Zusammen.</p>
            <h1 id="welcome-title">Willkommen bei MyJongg</h1>
            <p className="intro">
              Deine Spielrunden, übersichtlich erfasst und sicher lokal
              gespeichert.
            </p>
            <div className="folder-card">
              <div>
                <span className="field-label">Speicherort für Spielrunden</span>
                <p className="folder-path">
                  {folder ?? 'Kein Ordner ausgewählt'}
                </p>
              </div>
              <div className="button-row">
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy || !initialized}
                  onClick={chooseFolder}
                >
                  Ordner auswählen
                </button>
                <button
                  className="button text-button"
                  type="button"
                  disabled={busy || !initialized}
                  onClick={useDefaultFolder}
                >
                  Standardordner verwenden
                </button>
              </div>
            </div>
            <button
              className="button primary wide-button"
              type="button"
              disabled={busy || !initialized || !folder}
              onClick={() => {
                setError(undefined)
                setScreen('mode')
              }}
            >
              Weiter <span aria-hidden="true">→</span>
            </button>
          </section>
        )}

        {screen === 'mode' && (
          <section className="page" aria-labelledby="mode-title">
            <p className="eyebrow">Los geht's</p>
            <h1 id="mode-title">Was möchtest du tun?</h1>
            <p className="intro">
              Starte eine neue Runde. Deine ausgewählten Spieldaten bleiben auf
              diesem Gerät.
            </p>
            <div className="choice-grid">
              <button
                className="choice-card"
                type="button"
                disabled={busy}
                onClick={() => {
                  setNames(['', '', '', ''])
                  setScreen('setup')
                }}
              >
                <span className="choice-icon" aria-hidden="true">
                  ＋
                </span>
                <strong>Neue Runde</strong>
                <span>Vier Spieler eintragen und Punkte erfassen</span>
              </button>
              <button
                className="choice-card"
                type="button"
                disabled={busy}
                onClick={() => setScreen('dashboard')}
              >
                <span className="choice-icon" aria-hidden="true">
                  ↗
                </span>
                <strong>Ordner auswerten</strong>
                <span>Gespeicherte Runden lokal vergleichen</span>
              </button>
              <button
                className="choice-card"
                type="button"
                disabled={busy}
                onClick={() =>
                  void run(window.desktop.openFolder, () => undefined)
                }
              >
                <span className="choice-icon" aria-hidden="true">
                  ↗
                </span>
                <strong>Rundenordner öffnen</strong>
                <span>{folder}</span>
              </button>
            </div>
            <button
              className="button text-button back-button"
              type="button"
              onClick={() => setScreen('welcome')}
            >
              ← Speicherort ändern
            </button>
          </section>
        )}

        {screen === 'dashboard' && (
          <Dashboard
            folder={folder ?? undefined}
            busy={busy}
            progress={jobProgress}
            analysis={analysis}
            generatedPath={generatedPath}
            openStatus={openStatus}
            onAnalyze={analyzeFolder}
            onGenerate={generateDashboard}
            onOpenReport={openDashboard}
            onBack={() => setScreen('mode')}
            onChartError={setError}
          />
        )}

        {screen === 'setup' && (
          <section className="page" aria-labelledby="setup-title">
            <p className="eyebrow">Neue Runde · 1 von 2</p>
            <h1 id="setup-title">Wer spielt mit?</h1>
            <p className="intro">
              Die Sitzplätze werden in fester Wind-Reihenfolge vergeben.
            </p>
            <form className="form-card" onSubmit={startSession}>
              {WINDS.map((wind, index) => {
                const suggestions = recentNames.filter(({ name }) =>
                  name
                    .toLowerCase()
                    .startsWith((names[index] ?? '').toLowerCase()),
                )
                const listId = `recent-names-${index}`
                const listOpen =
                  focusedNameIndex === index && suggestions.length > 0
                return (
                  <div className="name-field" key={wind}>
                    <span className="wind-pill">{WIND_NAMES[wind]}</span>
                    <span className="sr-only">
                      {WIND_NAMES[wind]}-Spielername
                    </span>
                    <input
                      id={`player-name-${index}`}
                      ref={(element) => {
                        nameRefs.current[index] = element
                      }}
                      value={names[index]}
                      role="combobox"
                      aria-label={`${WIND_NAMES[wind]}-Spielername`}
                      aria-autocomplete="list"
                      aria-expanded={listOpen}
                      aria-controls={listId}
                      aria-activedescendant={
                        listOpen && activeNameSuggestion !== null
                          ? `${listId}-${activeNameSuggestion}`
                          : undefined
                      }
                      onFocus={() => {
                        setFocusedNameIndex(index)
                        setActiveNameSuggestion(null)
                      }}
                      onBlur={() => {
                        setFocusedNameIndex((current) =>
                          current === index ? null : current,
                        )
                        setActiveNameSuggestion(null)
                      }}
                      onChange={(event) => {
                        setFocusedNameIndex(index)
                        setActiveNameSuggestion(null)
                        setNames((current) => {
                          const next: FourNames = [...current]
                          next[index] = event.target.value
                          return next
                        })
                      }}
                      onKeyDown={(event) =>
                        onNameKeyDown(event, index, suggestions)
                      }
                      placeholder={`${WIND_NAMES[wind]}-Spieler`}
                      autoComplete="off"
                      maxLength={80}
                    />
                    <ul
                      id={listId}
                      className="name-suggestions"
                      role="listbox"
                      hidden={!listOpen}
                    >
                      {listOpen &&
                        suggestions.map(({ name }, suggestionIndex) => (
                          <li
                            id={`${listId}-${suggestionIndex}`}
                            key={name}
                            role="option"
                            aria-selected={
                              activeNameSuggestion === suggestionIndex
                            }
                            onMouseDown={(event) => event.preventDefault()}
                            onClick={() => selectRecentName(index, name)}
                          >
                            {name}
                          </li>
                        ))}
                    </ul>
                  </div>
                )
              })}
              <p className="helper-text">
                Leere Felder erhalten automatisch einen Spielernamen.
              </p>
              {recentNames.length > 0 && (
                <div className="recent-names-actions">
                  <span className="helper-text">
                    Vorschläge aus gespeicherten Runden
                  </span>
                  <button
                    className="button text-button"
                    type="button"
                    disabled={busy}
                    onClick={clearRecentNames}
                  >
                    Namensverlauf löschen
                  </button>
                </div>
              )}
              <div className="form-actions">
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setScreen('mode')}
                >
                  Zurück
                </button>
                <button
                  className="button primary"
                  type="submit"
                  disabled={busy}
                >
                  Runde starten <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {screen === 'entry' && session?.status === 'playing' && players && (
          <section className="page wide-page" aria-labelledby="entry-title">
            <div className="page-heading-row">
              <div>
                <p className="eyebrow">
                  Runde {session.plays.length + 1} ·{' '}
                  {WIND_NAMES[session.activeWind]}wind ist aktiv
                </p>
                <h1 id="entry-title">Punkte eintragen</h1>
              </div>
              <span className="round-chip">
                Spiel {session.plays.length + 1}
              </span>
            </div>
            <form className="score-form" onSubmit={submitPlay}>
              <div
                className="score-table"
                role="group"
                aria-label="Punkte je Spieler"
              >
                <div className="score-head">
                  <span>Spieler</span>
                  <span>Gewinner</span>
                  <span>Basispunkte</span>
                  <span>Verdopplungen</span>
                </div>
                {players.map((player, playerIndex) => (
                  <div
                    className={`score-row${player.wind === session.activeWind ? ' active-row' : ''}`}
                    key={player.wind}
                  >
                    <div className="player-cell">
                      <span className="wind-pill">
                        {WIND_NAMES[player.wind]}
                      </span>
                      <span className="player-name">{player.name}</span>
                      {player.wind === session.activeWind && (
                        <span className="active-label">Aktiver Wind</span>
                      )}
                    </div>
                    <div className="winner-cell">
                      <input
                        id={`winner-${player.wind}`}
                        type="radio"
                        name="winner"
                        value={player.wind}
                        checked={winner === player.wind}
                        onChange={() => setWinner(player.wind)}
                      />
                      <label htmlFor={`winner-${player.wind}`}>Gewinner</label>
                    </div>
                    <label className="sr-only" htmlFor={`gross-${player.wind}`}>
                      Basispunkte für {player.name}
                    </label>
                    <input
                      ref={(element) => {
                        scoreRefs.current[playerIndex * 2] = element
                      }}
                      id={`gross-${player.wind}`}
                      className="number-input"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={scores[player.wind].grossPoints}
                      onChange={(event) =>
                        setScores((current) => ({
                          ...current,
                          [player.wind]: {
                            ...current[player.wind],
                            grossPoints: event.target.value,
                          },
                        }))
                      }
                      onKeyDown={(event) =>
                        onScoreKeyDown(event, playerIndex * 2)
                      }
                      placeholder="0"
                    />
                    <label
                      className="sr-only"
                      htmlFor={`double-${player.wind}`}
                    >
                      Verdopplungen für {player.name}
                    </label>
                    <input
                      ref={(element) => {
                        scoreRefs.current[playerIndex * 2 + 1] = element
                      }}
                      id={`double-${player.wind}`}
                      className="number-input"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      value={scores[player.wind].doublings}
                      onChange={(event) =>
                        setScores((current) => ({
                          ...current,
                          [player.wind]: {
                            ...current[player.wind],
                            doublings: event.target.value,
                          },
                        }))
                      }
                      onKeyDown={(event) =>
                        onScoreKeyDown(event, playerIndex * 2 + 1)
                      }
                      placeholder="0"
                    />
                  </div>
                ))}
              </div>
              <p className="helper-text">
                Leere Punktfelder zählen als 0. Berechnete Punkte sind auf
                999.999.999 begrenzt.
              </p>
              <div
                className={`form-actions${session.plays.length === 0 ? ' first-entry-actions' : ''}`}
              >
                {session.plays.length > 0 && (
                  <button
                    className="button secondary"
                    type="button"
                    disabled={busy}
                    onClick={() => setScreen('standings')}
                  >
                    Zurück zum Punktestand
                  </button>
                )}
                <button
                  className="button primary"
                  type="submit"
                  disabled={busy}
                >
                  Punkte berechnen <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {screen === 'review' &&
          session?.status === 'awaiting-confirmation' &&
          latestPlay &&
          players && (
            <section className="page wide-page" aria-labelledby="review-title">
              <p className="eyebrow">Runde {latestPlay.index} · Kontrolle</p>
              <h1 id="review-title">Übersicht Spiel {latestPlay.index}</h1>
              <p className="intro">
                Die Punkte wurden bereits verrechnet. Bestätige, um
                fortzufahren.
              </p>
              <div className="review-list">
                {players.map((player, index) => {
                  const score = latestPlay.scores[index]
                  return (
                    <div
                      className={`review-row${player.wind === latestPlay.activeWind ? ' active-row' : ''}`}
                      key={player.wind}
                    >
                      <div className="player-cell">
                        <span className="wind-pill">
                          {WIND_NAMES[player.wind]}
                        </span>
                        <span className="player-name">{player.name}</span>
                      </div>
                      <span className="review-value">
                        <small>Rundenpunkte</small>
                        {formatPoints(score?.calculatedPoints ?? '0')}
                      </span>
                      <span
                        className={`review-value${BigInt(score?.delta ?? '0') < 0n ? ' negative' : ''}`}
                      >
                        <small>Punkteänderung</small>
                        {BigInt(score?.delta ?? '0') > 0n ? '+' : ''}
                        {formatPoints(score?.delta ?? '0')}
                      </span>
                      <span className="review-value">
                        <small>Gesamt</small>
                        {formatPoints(latestPlay.totals[index] ?? '0')}
                      </span>
                    </div>
                  )
                })}
              </div>
              <div className="form-actions">
                <span className="helper-text">
                  Gewinner:{' '}
                  {
                    players.find((player) => player.wind === latestPlay.winner)
                      ?.name
                  }
                </span>
                <button
                  className="button primary"
                  type="button"
                  disabled={busy}
                  onClick={confirmPlay}
                >
                  Bestätigen und weiter <span aria-hidden="true">→</span>
                </button>
              </div>
            </section>
          )}

        {screen === 'standings' &&
          session?.status === 'playing' &&
          players &&
          latestPlay && (
            <section className="page" aria-labelledby="standings-title">
              <p className="eyebrow">
                Zwischenstand · Spiel {latestPlay.index}
              </p>
              <h1 id="standings-title">Punktestand</h1>
              <div className="standings-list">
                {standings.map((player) => (
                  <div
                    className={`standing-row${player.wind === session.activeWind ? ' active-row' : ''}`}
                    key={player.wind}
                  >
                    <span className="standing-rank">{player.rank}.</span>
                    <span className="wind-pill">{WIND_NAMES[player.wind]}</span>
                    <span className="player-name">{player.name}</span>
                    <strong>{formatPoints(player.total)}</strong>
                  </div>
                ))}
              </div>
              <div className="form-actions">
                <span className="helper-text">
                  Als Nächstes: {WIND_NAMES[session.activeWind]}wind
                </span>
                <button
                  className="button primary"
                  type="button"
                  disabled={busy}
                  onClick={() => {
                    setScores(blankScores())
                    setWinner('')
                    setError(undefined)
                    setScreen('entry')
                  }}
                >
                  Punkte eingeben <span aria-hidden="true">→</span>
                </button>
              </div>
            </section>
          )}

        {screen === 'complete' &&
          session?.status === 'completed' &&
          players &&
          latestPlay && (
            <section className="page" aria-labelledby="complete-title">
              <p className="eyebrow">
                Runde abgeschlossen · {session.plays.length} Spiele
              </p>
              <h1 id="complete-title">
                {leaders.length > 1 ? 'Unentschieden!' : 'Gut gespielt!'}
              </h1>
              <p className="intro">
                {leaders.map((player) => player.name).join(' & ')}{' '}
                {leaders.length > 1
                  ? 'teilen sich den ersten Platz.'
                  : 'gewinnt die Runde.'}
              </p>
              <Standings standings={standings} />
              <div className="form-actions">
                <button
                  className="button primary"
                  type="button"
                  onClick={() => {
                    setFileName(defaultFileName())
                    setScreen('save')
                  }}
                >
                  Runde speichern <span aria-hidden="true">→</span>
                </button>
              </div>
            </section>
          )}

        {screen === 'save' && session?.status === 'completed' && (
          <section className="page" aria-labelledby="save-title">
            <p className="eyebrow">Runde abgeschlossen · Speichern</p>
            <h1 id="save-title">Spielrunde sichern</h1>
            <p className="intro">
              Die Excel-Datei wird in deinem Rundenordner gespeichert.
              Vorhandene Dateien werden nicht überschrieben.
            </p>
            <form className="form-card" onSubmit={saveSession}>
              <label className="field-label" htmlFor="file-name">
                Dateiname
              </label>
              <div className="file-name-input">
                <input
                  id="file-name"
                  value={fileName}
                  onChange={(event) => setFileName(event.target.value)}
                  disabled={busy}
                />
                <span>.xlsx</span>
              </div>
              <p className="helper-text">
                Speicherort: {folder}. Die Endung .xlsx wird ergänzt; ein leerer
                Name verwendet einen Zeitstempel.
              </p>
              <div className="form-actions">
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() => setScreen('complete')}
                >
                  Zurück
                </button>
                <button
                  className="button primary"
                  type="submit"
                  disabled={busy}
                >
                  {busy ? 'Speichert …' : 'Runde speichern'}{' '}
                  <span aria-hidden="true">→</span>
                </button>
              </div>
            </form>
          </section>
        )}

        {screen === 'final' &&
          session?.status === 'completed' &&
          players &&
          latestPlay && (
            <section className="page" aria-labelledby="final-title">
              <p className="eyebrow">Gespeichert</p>
              <h1 id="final-title">Rundenauswertung</h1>
              {savedPath && (
                <p className="success-note">
                  Excel-Datei gespeichert: <strong>{savedPath}</strong>
                </p>
              )}
              {saveWarning && (
                <p className="warning-note" role="status">
                  {saveWarning}
                </p>
              )}
              <Standings standings={standings} />
              <h2 className="subheading">Gewonnene Spiele</h2>
              <div className="win-counts">
                {WINDS.map((wind) => {
                  const wins = session.plays.filter(
                    (play) => play.winner === wind,
                  ).length
                  return wins > 0 ? (
                    <span className="win-count" key={wind}>
                      <span className="wind-pill">{WIND_NAMES[wind]}</span>
                      {players.find((player) => player.wind === wind)?.name}
                      <strong>{wins}</strong>
                    </span>
                  ) : null
                })}
              </div>
              <div className="form-actions">
                <button
                  className="button secondary"
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void run(window.desktop.openFolder, () => undefined)
                  }
                >
                  Rundenordner öffnen
                </button>
                <button
                  className="button primary"
                  type="button"
                  disabled={busy}
                  onClick={restart}
                >
                  Neue Runde <span aria-hidden="true">→</span>
                </button>
              </div>
            </section>
          )}
      </div>

      <footer>Alle Spieldaten bleiben lokal auf diesem Gerät.</footer>
    </main>
  )
}

function Standings({
  standings,
}: {
  standings: readonly {
    wind: Wind
    name: string
    total: string
    rank: number
  }[]
}): React.JSX.Element {
  return (
    <div className="standings-list">
      {standings.map((player) => (
        <div className="standing-row" key={player.wind}>
          <span className="standing-rank">{player.rank}.</span>
          <span className="wind-pill">{WIND_NAMES[player.wind]}</span>
          <span className="player-name">{player.name}</span>
          <strong>{formatPoints(player.total)}</strong>
        </div>
      ))}
    </div>
  )
}
