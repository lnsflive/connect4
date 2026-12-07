import { COLUMNS, ROWS, drop, newMatch } from './game.js'

export const SAVE_KEY = 'connect-four:match'
export const difficultyLevels = ['easy', 'normal', 'hard']
export const difficultyNames = { easy: 'Easy', normal: 'Normal', hard: 'Hard' }

export function startSession(settings) {
  return { settings, moves: [], match: newMatch() }
}

export function playMove(session, column) {
  const match = drop(session.match, column)
  if (match === session.match) return session
  return { ...session, match, moves: [...session.moves, column] }
}

export function cpuPlayer(settings) {
  if (settings.mode === 'solo') return settings.first === 'cpu' ? 1 : 2
  return null
}

function restore(raw) {
  const value = JSON.parse(raw)
  const settings = value?.settings
  if (value?.version !== 1 || !settings || !Array.isArray(value.moves) || value.moves.length > COLUMNS * ROWS) {
    return null
  }
  if (settings.mode !== 'local' && (
    settings.mode !== 'solo'
    || !difficultyLevels.includes(settings.difficulty)
    || !['human', 'cpu'].includes(settings.first)
  )) return null

  let session = startSession(settings)
  for (const column of value.moves) {
    const next = playMove(session, column)
    if (next === session) return null
    session = next
  }
  return session.match.outcome.kind === 'playing' ? session : null
}

export function readSave(storage) {
  try {
    return restore(storage?.getItem(SAVE_KEY) ?? 'null')
  } catch {
    return null
  }
}

export function writeSave(storage, session) {
  if (!storage) return false
  try {
    if (session.match.outcome.kind === 'playing') {
      storage.setItem(SAVE_KEY, JSON.stringify({
        version: 1,
        settings: session.settings,
        moves: session.moves,
      }))
    } else {
      storage.removeItem(SAVE_KEY)
    }
    return true
  } catch {
    return false
  }
}
