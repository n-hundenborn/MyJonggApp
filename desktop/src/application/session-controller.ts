import { randomInt } from 'node:crypto'
import {
  createEmptySession,
  DEFAULT_NAME_POOL,
  confirmPlay,
  startSession,
  submitPlay,
  type SessionState,
} from '../domain/session'
import { DomainError, type ScoreInput, type Wind } from '../domain/scoring'

function shuffledNamePool(): string[] {
  const candidates = [...DEFAULT_NAME_POOL]
  for (let index = candidates.length - 1; index > 0; index -= 1) {
    const otherIndex = randomInt(index + 1)
    const current = candidates[index]
    const other = candidates[otherIndex]
    if (current === undefined || other === undefined) {
      throw new Error('Unable to select a default player name.')
    }
    candidates[index] = other
    candidates[otherIndex] = current
  }
  return candidates
}

export class SessionController {
  private state: SessionState

  constructor(folder: string | null = null) {
    this.state = createEmptySession(folder)
  }

  snapshot(): SessionState {
    return this.state
  }

  selectFolder(folder: string): SessionState {
    this.assertFolderCanChange()
    this.state = { ...this.state, folder }
    return this.state
  }

  assertFolderCanChange(): void {
    if (this.state.status !== 'ready') {
      throw new DomainError(
        'INVALID_STATE',
        'A folder can only be changed while no session is active.',
      )
    }
  }

  start(names: readonly string[]): SessionState {
    if (!this.state.folder) {
      throw new DomainError(
        'INVALID_STATE',
        'Choose a recording folder before starting a session.',
      )
    }
    this.state = startSession(
      this.state,
      names,
      shuffledNamePool(),
      new Date().toISOString(),
    )
    return this.state
  }

  submit(scores: readonly ScoreInput[], winner: Wind): SessionState {
    this.state = submitPlay(
      this.state,
      scores,
      winner,
      new Date().toISOString(),
    )
    return this.state
  }

  confirm(): SessionState {
    this.state = confirmPlay(this.state, new Date().toISOString())
    return this.state
  }

  reset(): SessionState {
    this.state = createEmptySession(this.state.folder)
    return this.state
  }
}
