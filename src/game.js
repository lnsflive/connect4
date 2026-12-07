export const COLUMNS = 7
export const ROWS = 6

const directions = [[1, 0], [0, 1], [1, 1], [1, -1]]

export function newMatch() {
  return {
    columns: Array.from({ length: COLUMNS }, () => []),
    outcome: { kind: 'playing', player: 1 },
  }
}

export function canDrop(match, column) {
  return match.outcome.kind === 'playing'
    && Number.isInteger(column)
    && column >= 0 && column < COLUMNS
    && match.columns[column].length < ROWS
}

function lineThrough(columns, column, row, player, dx, dy) {
  const line = [[column, row]]
  for (const direction of [-1, 1]) {
    let x = column + dx * direction
    let y = row + dy * direction
    while (columns[x]?.[y] === player) {
      if (direction < 0) line.unshift([x, y])
      else line.push([x, y])
      x += dx * direction
      y += dy * direction
    }
  }
  return line
}

export function drop(match, column) {
  if (!canDrop(match, column)) return match
  const { player } = match.outcome
  const row = match.columns[column].length
  const columns = match.columns.map((cells, index) => index === column ? [...cells, player] : cells)
  const lines = []
  for (const [dx, dy] of directions) {
    const line = lineThrough(columns, column, row, player, dx, dy)
    if (line.length >= 4) lines.push(line)
  }
  if (lines.length) {
    return { columns, outcome: { kind: 'win', player, lines } }
  }
  if (columns.every(cells => cells.length === ROWS)) {
    return { columns, outcome: { kind: 'draw' } }
  }
  return { columns, outcome: { kind: 'playing', player: player === 1 ? 2 : 1 } }
}
