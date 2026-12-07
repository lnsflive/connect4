import { COLUMNS, ROWS, canDrop, drop } from './game.js'

const center = Math.floor(COLUMNS / 2)
const byCenter = Array.from({ length: COLUMNS }, (_, col) => col)
  .sort((a, b) => Math.abs(a - center) - Math.abs(b - center))
const directions = [[1, 0], [0, 1], [1, 1], [1, -1]]
const weights = [0, 1, 8, 48, 0]
const winScore = 10_000

const windows = []
for (let col = 0; col < COLUMNS; col++) {
  for (let row = 0; row < ROWS; row++) {
    for (const [dx, dy] of directions) {
      const endCol = col + 3 * dx
      const endRow = row + 3 * dy
      if (endCol >= COLUMNS || endRow < 0 || endRow >= ROWS) continue
      windows.push(Array.from({ length: 4 }, (_, step) => [col + dx * step, row + dy * step]))
    }
  }
}

function available(match) {
  return byCenter.filter(col => canDrop(match, col))
}

function evaluate(columns, cpu) {
  let score = 0
  for (const line of windows) {
    let ours = 0
    let theirs = 0
    for (const [col, row] of line) {
      const chip = columns[col][row]
      if (chip === cpu) ours++
      else if (chip) theirs++
    }
    if (!theirs) score += weights[ours]
    if (!ours) score -= weights[theirs]
  }
  for (const chip of columns[center]) score += chip === cpu ? 3 : -3
  return score
}

function scoreMove(match, cpu, depth, alpha, beta) {
  const outcome = match.outcome
  if (outcome.kind === 'win') return outcome.player === cpu ? winScore + depth : -winScore - depth
  if (outcome.kind === 'draw') return 0
  if (!depth) return evaluate(match.columns, cpu)

  const maximize = outcome.player === cpu
  let best = maximize ? -Infinity : Infinity
  for (const col of available(match)) {
    const score = scoreMove(drop(match, col), cpu, depth - 1, alpha, beta)
    if (maximize) {
      best = Math.max(best, score)
      alpha = Math.max(alpha, best)
    } else {
      best = Math.min(best, score)
      beta = Math.min(beta, best)
    }
    if (alpha >= beta) break
  }
  return best
}

export function chooseCpuMove(match, difficulty, random = Math.random) {
  const moves = available(match)
  if (!moves.length) return null
  if (difficulty === 'easy') return moves[Math.floor(random() * moves.length)]

  const cpu = match.outcome.player
  if (difficulty === 'normal') {
    const win = moves.find(col => drop(match, col).outcome.kind === 'win')
    if (win !== undefined) return win
    const opponent = { ...match, outcome: { kind: 'playing', player: cpu === 1 ? 2 : 1 } }
    const block = moves.find(col => drop(opponent, col).outcome.kind === 'win')
    return block ?? moves[0]
  }

  let best = -Infinity
  let selected = moves[0]
  for (const col of moves) {
    const score = scoreMove(drop(match, col), cpu, 4, best, Infinity)
    if (score > best) {
      best = score
      selected = col
    }
  }
  return selected
}
