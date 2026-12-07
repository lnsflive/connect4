import assert from 'node:assert/strict'
import test from 'node:test'
import { chooseCpuMove } from '../src/cpu.js'
import { drop, newMatch } from '../src/game.js'
import { SAVE_KEY, cpuPlayer, playMove, readSave, startSession, writeSave } from '../src/session.js'

function memoryStorage() {
  const data = new Map()
  return {
    getItem: key => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, value),
    removeItem: key => data.delete(key),
  }
}

const solo = { mode: 'solo', difficulty: 'hard', first: 'cpu' }
const local = { mode: 'local' }

test('save replay restores solo settings, the exact board and the next turn', () => {
  const storage = memoryStorage()
  const session = [3, 2, 3].reduce(playMove, startSession(solo))
  assert.equal(writeSave(storage, session), true)
  const resumed = readSave(storage)
  assert.deepEqual(resumed, session)
  assert.equal(cpuPlayer(resumed.settings), 1)
  assert.equal(resumed.match.outcome.player, 2)
  assert.equal(cpuPlayer({ ...solo, first: 'human' }), 2)
  assert.equal(cpuPlayer(local), null)
})

test('a finished match cannot be resumed', () => {
  const storage = memoryStorage()
  const progress = [0, 1, 0, 1, 0, 1].reduce(playMove, startSession(local))
  writeSave(storage, progress)
  assert(readSave(storage))
  writeSave(storage, playMove(progress, 0))
  assert.equal(readSave(storage), null)
})

test('save parsing rejects malformed data, unknown settings and impossible moves', () => {
  const storage = memoryStorage()
  for (const raw of [
    '{',
    JSON.stringify({ version: 2, settings: local, moves: [] }),
    JSON.stringify({ version: 1, settings: { ...solo, difficulty: 'unknown' }, moves: [] }),
    JSON.stringify({ version: 1, settings: local, moves: [0, 7] }),
    JSON.stringify({ version: 1, settings: local, moves: Array(7).fill(0) }),
    JSON.stringify({ version: 1, settings: local, moves: [0, 1, 0, 1, 0, 1, 0, 2] }),
  ]) {
    storage.setItem(SAVE_KEY, raw)
    assert.equal(readSave(storage), null)
  }
})

test('storage errors leave the match playable', () => {
  const denied = () => { throw new Error('Storage denied') }
  const storage = { getItem: denied, setItem: denied }
  assert.equal(readSave(storage), null)
  const match = playMove(startSession(local), 4)
  assert.equal(writeSave(storage, match), false)
  assert.deepEqual(match.moves, [4])
})

test('easy samples legal moves and a finished match produces no CPU move', () => {
  const match = Array(6).fill(3).reduce(drop, newMatch())
  assert.equal(chooseCpuMove(match, 'easy', () => 0), 2)
  assert.equal(chooseCpuMove(match, 'easy', () => 0.99), 6)
  const won = [0, 1, 0, 1, 0, 1, 0].reduce(drop, newMatch())
  assert.equal(chooseCpuMove(won, 'easy'), null)
})

test('normal and hard take an immediate win or block a single immediate threat', () => {
  const win = [0, 1, 0, 1, 0, 2].reduce(drop, newMatch())
  const block = [1, 0, 2, 0, 3, 0].reduce(drop, newMatch())
  // In this position Yellow also wins by playing 4, so use a scattered threat.
  const scattered = [1, 0, 4, 0, 6, 0].reduce(drop, newMatch())
  for (const difficulty of ['normal', 'hard']) {
    assert.equal(chooseCpuMove(win, difficulty), 0)
    assert.equal(chooseCpuMove(block, difficulty), 4)
    assert.equal(chooseCpuMove(scattered, difficulty), 0)
  }
})

test('hard looks ahead and avoids a move that sets up an immediate reply win', () => {
  const moves = [4, 6, 5, 2, 6, 4, 1, 6, 5, 1, 2, 2, 5, 5, 2, 0, 2, 4]
  const match = moves.reduce(drop, newMatch())
  const normal = chooseCpuMove(match, 'normal')
  const hard = chooseCpuMove(match, 'hard')
  function opponentCanWin(col) {
    const next = drop(match, col)
    return next.outcome.kind === 'playing' && next.columns.some((_, reply) => drop(next, reply).outcome.kind === 'win')
  }
  assert.equal(opponentCanWin(normal), true)
  assert.equal(opponentCanWin(hard), false)
})
