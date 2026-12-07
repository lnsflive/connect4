import assert from 'node:assert/strict'
import test from 'node:test'
import { COLUMNS, ROWS, drop, newMatch } from '../src/game.js'

function play(sequence) {
  return sequence.reduce(drop, newMatch())
}

test('a drop stacks in one column and changes turn without changing the old match', () => {
  const start = newMatch()
  const next = drop(start, 3)
  assert.deepEqual(start.columns[3], [])
  assert.deepEqual(next.columns[3], [1])
  assert.deepEqual(next.outcome, { kind: 'playing', player: 2 })
  assert.deepEqual(drop(next, 3).columns[3], [1, 2])
})

test('invalid columns and a full column leave the match unchanged', () => {
  const match = play(Array(ROWS).fill(0))
  for (const column of [-1, COLUMNS, 1.5, '0', 0]) {
    assert.equal(drop(match, column), match)
  }
})

const wins = {
  horizontal: [0, 6, 1, 6, 2, 5, 3],
  vertical: [0, 1, 0, 1, 0, 2, 0],
  ascending: [0, 1, 1, 2, 4, 2, 2, 3, 4, 3, 5, 3, 3],
  descending: [6, 5, 5, 4, 2, 4, 4, 3, 2, 3, 1, 3, 3],
}

for (const [direction, sequence] of Object.entries(wins)) {
  test(`detects the ${direction} win and ends the match`, () => {
    const match = play(sequence)
    assert.equal(match.outcome.kind, 'win')
    assert.equal(match.outcome.player, 1)
    assert.equal(match.outcome.lines[0].length, 4)
    assert.equal(drop(match, 5), match)
  })
}

test('a full board with no winner is a draw', () => {
  const match = play([
    5, 3, 4, 6, 1, 5, 6, 3, 1, 2, 3, 6, 4, 0, 0, 1, 2, 6, 2, 2, 4,
    2, 3, 4, 6, 6, 0, 5, 3, 0, 5, 3, 0, 4, 0, 1, 5, 2, 4, 5, 1, 1,
  ])
  assert.deepEqual(match.outcome, { kind: 'draw' })
  assert.deepEqual(match.columns.map(column => column.length), Array(COLUMNS).fill(ROWS))
})

test('one move keeps intersecting lines separate and includes the fifth connected chip', () => {
  const match = play([
    1, 4, 2, 2, 6, 4, 5, 0, 1, 2, 2, 5, 4, 6, 1, 4, 5, 4,
    0, 1, 4, 1, 5, 3, 5, 2, 0, 6, 1, 5, 6, 2, 6, 3,
  ])
  assert.deepEqual(match.outcome, {
    kind: 'win',
    player: 2,
    lines: [
      [[2, 1], [3, 1], [4, 1], [5, 1], [6, 1]],
      [[1, 3], [2, 2], [3, 1], [4, 0]],
    ],
  })
})
